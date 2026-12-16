# Arquitectura y diseño — Cuentas de la familia

Documento de diseño de la aplicación web **Cuentas de la familia** (versión
0.1.0). Describe la arquitectura tal como está implementada en este
repositorio: cada afirmación remite al archivo donde se puede verificar.

- El modelo de datos físico (tablas, claves y DER) está en
  [modelo-de-datos.md](./modelo-de-datos.md). Acá solo aparece el modelo de
  dominio **conceptual** (sección 6).
- Las decisiones de arquitectura, con su contexto y sus consecuencias, están
  en [decisiones.md](./decisiones.md) (ADR-01 a ADR-11).
- El contrato con el sistema externo Mis Cargas está en
  [../INTEGRACION_MIS_CARGAS.md](../INTEGRACION_MIS_CARGAS.md) y
  [../mis-cargas/CONTRATO.md](../mis-cargas/CONTRATO.md).

## Índice

1. [Vista general y objetivos de la arquitectura](#1-vista-general-y-objetivos-de-la-arquitectura)
2. [Componentes y capas](#2-componentes-y-capas)
3. [Despliegue](#3-despliegue)
4. [Diagramas de secuencia](#4-diagramas-de-secuencia)
5. [Diagramas de estado](#5-diagramas-de-estado)
6. [Modelo de dominio conceptual](#6-modelo-de-dominio-conceptual)
7. [Manejo del estado y de los errores](#7-manejo-del-estado-y-de-los-errores)
8. [Funciones escondidas (feature flags)](#8-funciones-escondidas-feature-flags)

---

## 1. Vista general y objetivos de la arquitectura

La aplicación registra la plata de una familia separada en tres **áreas**
fijas: la casa, el estudio (la actividad profesional) y los camiones (una
pequeña empresa de transporte). Para cada área muestra lo que entró, lo que
salió y lo que quedó en el mes, y además lleva el saldo de las cuentas
(efectivo, bancos y tarjetas de crédito), los cheques, las cuotas y los
vencimientos. Lo de los camiones no se carga a mano: se importa del sistema
**Mis Cargas**.

Es una **SPA** (React 19 + Vite) que corre en el navegador y habla
directamente con **Supabase** (Postgres expuesto por PostgREST, Auth, Storage
y Edge Functions). No hay un servidor de aplicación propio: las reglas que
tienen que valer siempre (aislamiento entre hogares, integridad referencial,
idempotencia) viven en la base de datos, y la lógica de negocio que hace falta
en la pantalla vive en funciones puras de JavaScript.

### Atributos de calidad priorizados

| Atributo | Qué significa acá | Cómo lo resuelve la arquitectura |
|---|---|---|
| **Usable desde el celular** | La familia carga los gastos en el momento, desde el teléfono. | PWA instalable con service worker (`vite.config.js`, `VitePWA`, `registerType: 'autoUpdate'`), manifiesto `display: 'standalone'`, avisos push (`public/sw-push.js`, `src/lib/avisos.js`) y diseño mobile-first con Tailwind. |
| **Funcionar sin backend (modo demostración)** | Se tiene que poder ver y probar la app sin cuenta ni base. | Adaptador de datos intercambiable: `src/lib/db/index.js` elige `crearSupabase()` o `crearDemo()` según existan `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. La demo guarda todo en `localStorage` con la misma interfaz (ver ADR-08). |
| **Aislar los datos por hogar** | Una familia nunca ve ni toca los datos de otra, aunque el cliente esté manipulado. | RLS en todas las tablas con `es_miembro(household_id)` (`supabase/02_rls.sql`, `08_cuentas.sql`), `household_id DEFAULT mi_hogar()`, y claves foráneas compuestas `(id, household_id)` que impiden referencias cruzadas (ver ADR-09). |
| **Reglas de plata exactas** | Los totales tienen que dar al centavo: cuotas, repartos, saldos. | `numeric(14,2)` en la base (`01_esquema.sql`, línea 7), aritmética en centavos enteros en JS (`aCentavos`/`aPesos` en `src/lib/calculos.js`), y el resto del redondeo asignado a una parte definida (ver ADR-01). |
| **Fechas de calendario correctas** | "Hoy" es el de Argentina, no el del servidor en UTC. | Columnas `date`, ninguna con `DEFAULT current_date` (`01_esquema.sql`, líneas 8-13); `hoy_argentina()` en SQL (`06_mejoras.sql`); aritmética de meses `'aaaa-mm'` sin `Date` en hora local (`src/lib/fechas.js`, Edge Function). |
| **Idempotencia** | Sincronizar dos veces o correr el cron dos veces no duplica nada. | `UNIQUE (household_id, ref_externa)` para lo importado; índice único `movimientos_un_pago_por_periodo` para los gastos fijos (`08_cuentas.sql`); `FOR UPDATE SKIP LOCKED` en `cargar_fijos_vencidos_de()`. |
| **Confidencialidad de la integración** | El token de Mis Cargas no puede llegar al navegador. | `mis_cargas_conexion` tiene RLS sin políticas (`04_mis_cargas.sql`); solo se escribe con `guardar_conexion_mis_cargas()` y solo lo lee la Edge Function con la *service role*. |
| **Mantenibilidad / verificabilidad** | Las reglas de plata se tienen que poder probar solas. | Lógica pura sin React ni base (`src/lib/cuentas.js`, `calculos.js`), con pruebas `node --test` (`src/lib/*.test.js`) y pruebas SQL equivalentes (`supabase/tests/*.sql`). |

### Estilo arquitectónico

- **Cliente rico + BaaS** (*Backend as a Service*): el cliente contiene la
  presentación, el estado y la lógica de cálculo; Supabase aporta
  persistencia, autenticación, autorización por filas y funciones en el
  servidor para lo que no puede correr en el navegador (secretos, tareas
  programadas).
- **Capas con regla de dependencia hacia adentro** (sección 2).
- **Puerto y adaptadores** para el acceso a datos: el store solo conoce la
  interfaz `db` (`listar`, `insertar`, `insertarVarios`, `actualizar`,
  `actualizarDonde`, `borrar`, `borrarDonde`, `rpc`, `funcion`, archivos y
  sesión); hay dos implementaciones.

---

## 2. Componentes y capas

```mermaid
flowchart TB
  subgraph UI["Presentación"]
    direction TB
    subgraph PAGES["Pantallas · src/pages"]
      P1["Resumen · Area · Movimientos"]
      P2["NuevoMovimiento"]
      P3["Cuentas · Cuenta · Cheques"]
      P4["Vencimientos · Sueldos · Categorias"]
      P5["Ajustes · PrimerosPasos"]
      P6["Entrar · ElegirPerfil"]
      P7["Ocultas por flag: Deducibles · Monotributo · Anual · PorCobrar"]
    end
    subgraph COMP["Componentes · src/components"]
      C1["Marco · Encabezado · ui.jsx"]
      C2["Medios: SelectorMedio, Reparto"]
      C3["Cuentas: HojaPagarTarjeta, HojaPase, HojaCorregirSaldo"]
      C4["Pagos: HojaPagar, HojaGastoFijo"]
      C5["PlataCamiones · Listas · Graficos"]
      C6["Comprobantes · CarpetaContador"]
    end
  end

  subgraph ESTADO["Estado · src/store/useStore.js (Zustand)"]
    S1["Estado en memoria: cuentas, saldos, resumenes, cheques, movimientos del mes, gastosFijos, perfiles"]
    S2["Casos de uso: guardarMovimiento, pagarGastoFijo, pagarTarjeta, cobrarCheque, sincronizarMisCargas..."]
  end

  subgraph LOGICA["Lógica pura · src/lib"]
    L1["cuentas.js: resumenDe, planDeCuotas, repartir, calcularSaldos, estadoTarjeta, compromisos"]
    L2["calculos.js: aCentavos, resumenDelMes, siguienteVencimiento"]
    L3["fechas.js · formato.js · areas.js · textos.js · guia.js · funciones.js"]
  end

  subgraph SERV["Servicios del navegador · src/lib"]
    V1["avisos.js: Web Push"]
    V2["inflacion.js: IPC por /api/ipc"]
    V3["archivos.js · ultimos.js · perfiles.js · carpetaContador.js"]
  end

  subgraph DATOS["Adaptador de datos · src/lib/db"]
    D0["index.js: elige según variables de entorno"]
    D1["supabase.js: supabase-js + traducirError"]
    D2["demo.js + semilla.js: localStorage"]
  end

  subgraph SB["Supabase"]
    B1["Auth"]
    B2["PostgREST + Postgres con RLS"]
    B3["Funciones SQL: saldos_cuentas, resumenes_tarjetas, cargar_fijos_vencidos..."]
    B4["Edge Functions Deno: sincronizar-mis-cargas, recordatorios-diarios"]
    B5["Storage: bucket comprobantes"]
    B6["pg_cron + pg_net"]
  end

  MC["Mis Cargas: Edge Function ingreso-mensual"]
  LS[("localStorage del navegador")]

  PAGES --> COMP
  PAGES --> ESTADO
  COMP --> ESTADO
  PAGES -. "formateo y cálculos de vista" .-> LOGICA
  COMP -. "formateo y cálculos de vista" .-> LOGICA
  ESTADO --> LOGICA
  ESTADO --> SERV
  ESTADO --> D0
  SERV --> D0
  D0 --> D1
  D0 --> D2
  D2 --> LOGICA
  D2 --> LS
  D1 --> B1
  D1 --> B2
  D1 --> B3
  D1 --> B4
  D1 --> B5
  B6 --> B3
  B6 --> B4
  B4 --> MC
```

### Responsabilidad de cada capa

| Capa | Ubicación | Responsabilidad | Puede depender de |
|---|---|---|---|
| Pantallas | `src/pages/*.jsx` | Una ruta de React Router cada una (`src/App.jsx`). Formularios, validaciones de entrada, navegación y mensajes. | Componentes, store, lógica pura. |
| Componentes | `src/components/*.jsx` | Piezas reutilizables y "hojas" (diálogos) con su propio formulario, por ejemplo `HojaPagarTarjeta` (`Cuentas.jsx`, línea 400) o `HojaPagar` (`Pagos.jsx`, línea 32). | Store, lógica pura. |
| Estado | `src/store/useStore.js` | Único store de Zustand. Guarda lo que se muestra y expone los **casos de uso** (acciones asíncronas) que coordinan lógica pura y persistencia. Mantiene el estado de la sesión (`estado`: `cargando`, `sin_sesion`, `sin_hogar`, `elegir_perfil`, `listo`, `error`). | Lógica pura, servicios, `db`. |
| Lógica pura | `src/lib/cuentas.js`, `calculos.js`, `fechas.js`, `formato.js`, `areas.js`, `textos.js`, `guia.js`, `funciones.js` | Reglas de dominio sin efectos: en qué resumen cae una compra, cómo se parten las cuotas, cómo se reparte entre áreas, saldos, estado de una tarjeta, totales del mes, vencimientos. | Solo otros módulos puros. **No importan React, Zustand ni `db`.** |
| Servicios del navegador | `src/lib/avisos.js`, `inflacion.js`, `archivos.js`, `ultimos.js`, `perfiles.js`, `carpetaContador.js` | Envoltorios de APIs del navegador (Push, `fetch`, `localStorage`, canvas para comprimir imágenes, generación de XLSX/ZIP). | Lógica pura y, en el caso de `avisos.js`, `db`. |
| Adaptador de datos | `src/lib/db/` | Implementa la interfaz `db`. `supabase.js` traduce a supabase-js, pagina de a 1000 filas y traduce errores; `demo.js` imita la base (defaults, validaciones, `ON DELETE`, RPCs) sobre `localStorage`. | Lógica pura (solo `demo.js`). |
| Backend | `supabase/*.sql`, `supabase/functions/*` | Esquema, RLS, funciones SQL, Edge Functions y cron. | — |

### Regla de dependencias

Las dependencias apuntan **hacia adentro**: presentación → estado → lógica
pura. La lógica pura no conoce React ni la base de datos; lo dice el
encabezado de `src/lib/cuentas.js` ("cuentas puras, sin React ni base de
datos") y el de `src/lib/calculos.js`, y se puede comprobar porque ninguno de
los módulos puros importa `react`, `zustand` ni `./db`. Eso permite:

1. **Probar las reglas de plata sin navegador**: `npm test` corre
   `node --test "src/**/*.test.js"` (`package.json`) sobre
   `src/lib/cuentas.test.js` y `src/lib/calculos.test.js`.
2. **Reusar la misma lógica en el modo demostración**: `demo.js` importa
   `calcularSaldos`, `calcularResumenes`, `repartir`, `resumenDe` y
   `vencimientoDeResumen` para responder las RPC que en producción resuelve
   Postgres (`demo.js`, líneas 289-344).

Hay excepciones puntuales en las que la presentación usa `db` sin pasar por
el store: `App.jsx` (línea 50, `db.alCambiarSesion`), `Ajustes.jsx` (líneas
368 y 371, `db.reiniciar` de la demo) y `CarpetaContador.jsx` (línea 21,
`db.bajarArchivo`). Son operaciones de infraestructura (sesión, reinicio de la
demo, descarga de un archivo) que no modifican el estado de dominio.

### Una sola regla de saldos, en dos lenguajes

El saldo de cada cuenta se calcula **en la base** con
`saldos_cuentas()` (versión vigente en `supabase/10_plata_camiones.sql`,
líneas 39-78, que reemplaza a la de `08_cuentas.sql` sumando los cheques de
los camiones) y **en JavaScript** con `calcularSaldos()`
(`src/lib/cuentas.js`, líneas 193-231). La versión SQL es la que usa la app
con Supabase (`cargarSaldos()` llama a `db.rpc('saldos_cuentas')`); la
versión JS es la que responde esa misma RPC en la demo. Las dos aplican las
mismas reglas:

- **Efectivo y banco**: saldo inicial + ingresos − gastos, solo movimientos
  con `fecha >= fecha_inicial` y `fecha <= hoy`; lo pagado con cheque cuenta
  recién cuando el cheque está `cobrado`; se suman los pases (transferencias)
  de entrada y se restan los de salida, en el mismo rango de fechas; en una
  cuenta en dólares pesa `monto_original`.
- **Tarjeta**: el saldo es la **deuda total** (cuotas futuras incluidas):
  saldo inicial + consumos − devoluciones − pagos, sin filtro de fecha.
- **Cheques de los camiones** (`de_camiones`): mueven el saldo por sí solos
  cuando se cobran o debitan.
- `cheques_pendientes`: suma de cheques emitidos todavía sin debitar.

La equivalencia está respaldada por pruebas con **el mismo caso** en los dos
lenguajes: el test `saldos de cuentas, tarjetas y cheques` de
`src/lib/cuentas.test.js` (línea 75) espera para el banco
`1000000 − 100000 + 500000 − 80000 − 30000 − 150000 = 1.140.000`, y
`supabase/tests/cuentas_test.sql` (líneas 75-79) comprueba que
`saldos_cuentas()` devuelva 1.140.000 para el banco, 60.000 para el
efectivo, 1.000 en dólares y 120.000 de deuda de tarjeta. Lo mismo para la
plata de los camiones: `cuentas.test.js` (línea 158) y
`supabase/tests/plata_camiones_test.sql`. Ocurre algo parecido con
`resumenDe()` ↔ `resumen_de()`, `vencimientoDeResumen()` ↔
`vencimiento_de_resumen()` (`08_cuentas.sql`) y `siguienteVencimiento()` ↔
`siguiente_vencimiento()` + `ajustar_dia()`.

---

## 3. Despliegue

```mermaid
flowchart LR
  subgraph DISP["Celular o computadora"]
    NAV["Navegador o PWA instalada: bundle React"]
    SW["Service worker Workbox + sw-push.js"]
    CACHE[("Precache de la app")]
    ALM[("localStorage / sessionStorage")]
    NAV --- SW
    SW --- CACHE
    NAV --- ALM
  end

  subgraph VERCEL["Vercel"]
    EST["Archivos estáticos de dist/"]
    RW1["Rewrite /api/ipc"]
    RW2["Rewrite de rutas SPA a /index.html"]
  end

  subgraph SUPA["Supabase: proyecto de esta app"]
    AUTH["Auth"]
    REST["PostgREST"]
    PG[("Postgres + RLS")]
    STO["Storage: comprobantes"]
    EF1["Edge Function sincronizar-mis-cargas"]
    EF2["Edge Function recordatorios-diarios"]
    CRON["pg_cron + pg_net"]
    REST --- PG
    CRON --- PG
  end

  subgraph MCS["Mis Cargas: otro proyecto"]
    EFMC["Edge Function ingreso-mensual"]
    PGMC[("Postgres de Mis Cargas")]
    EFMC --- PGMC
  end

  PUSH["Servicio de push del navegador (Web Push)"]
  DGA["API de series de datos.gob.ar (IPC)"]

  NAV -- "HTTPS: HTML, JS, CSS" --> EST
  NAV -- "HTTPS GET /api/ipc" --> RW1
  RW1 -- "proxy" --> DGA
  NAV -- "HTTPS + JWT" --> AUTH
  NAV -- "HTTPS + JWT: REST y RPC" --> REST
  NAV -- "HTTPS + JWT" --> STO
  NAV -- "HTTPS POST + JWT" --> EF1
  EF1 -- "service role" --> PG
  EF1 -- "HTTPS GET + Bearer token" --> EFMC
  CRON -- "09:05 UTC: cargar_fijos_vencidos_todos()" --> PG
  CRON -- "12:00 UTC: POST con x-cron-secret" --> EF2
  EF2 -- "service role" --> PG
  EF2 -- "Web Push con VAPID" --> PUSH
  PUSH -- "notificación" --> SW
```

| Nodo | Qué corre | Configuración relevante |
|---|---|---|
| Navegador / PWA | El bundle de Vite. El service worker lo genera `vite-plugin-pwa` (Workbox) e importa `public/sw-push.js`, que muestra las notificaciones y, al tocarlas, abre la URL que trae el aviso. | `vite.config.js`: `registerType: 'autoUpdate'`, `navigateFallbackDenylist: [/^\/api\//]`, `importScripts: ['sw-push.js']`. |
| Vercel | Solo hosting estático; no hay funciones serverless. | `vercel.json`: `/api/ipc` se reescribe a la API de series de tiempo de datos.gob.ar (IPC del INDEC) y toda ruta que no sea `assets/`, `icons/` ni `api/` va a `/index.html` para que funcione React Router. Variables de build: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, opcionalmente `VITE_PERFILES` (`README.md`, `docs/PUESTA_EN_MARCHA.md`). En desarrollo, el mismo proxy lo hace Vite (`vite.config.js`, `server.proxy`). |
| Supabase (app) | Postgres con los scripts `supabase/01_*.sql` a `11_*.sql`, en orden; Auth con email y contraseña; Storage privado `comprobantes`; dos Edge Functions en Deno; `pg_cron` y `pg_net`. | `sincronizar-mis-cargas` se despliega con verificación de JWT; `recordatorios-diarios` con `--no-verify-jwt` y la protege `CRON_SECRET`. Secrets VAPID para push. |
| Mis Cargas | Sistema externo de gestión de camiones (otro proyecto de Supabase). Expone `ingreso-mensual`, que valida un token propio (`tokens_integracion`). | Lo que hay que instalar del lado de Mis Cargas está en `docs/mis-cargas/` (SQL y función). |
| Servicio de push | El del navegador del usuario (el `endpoint` de la suscripción). | Las suscripciones se guardan en `push_suscripciones`; las que responden 404/410 se borran. |

Tareas programadas (`supabase/07_cron.sql`):

| Job | Horario (UTC) | Hora Argentina | Qué hace |
|---|---|---|---|
| `cargar-fijos-vencidos` | `5 9 * * *` | 06:05 | `SELECT public.cargar_fijos_vencidos_todos()`: carga los gastos fijos automáticos vencidos de todos los hogares. No depende de nada externo. |
| `recordatorios-diarios` | `0 12 * * *` | 09:00 | `net.http_post` a la Edge Function, que vuelve a llamar a `cargar_fijos_vencidos_de()` por hogar (por si el job anterior falló) y manda los avisos de gastos fijos, resúmenes de tarjeta y cheques que vencen dentro de `configuracion.aviso_dias`. |

La misma carga de gastos fijos se dispara también **al abrir la app**
(`cargarTodo()` llama a `db.rpc('cargar_fijos_vencidos')` antes de leer,
`useStore.js`, línea 127) y **al guardar** un gasto fijo automático que ya
venció (`guardarGastoFijo()`). Como es idempotente, que corra tres veces no
cambia el resultado.

---

## 4. Diagramas de secuencia

Los pasos salen del código. Los nombres de los mensajes son las funciones
reales; entre paréntesis, los argumentos que importan.

### 4.a Cargar un gasto con tarjeta en cuotas

Caso: un gasto de la casa de $ 90.000 en 3 cuotas con una tarjeta que cierra
el 25 y vence el 8. Pantalla `src/pages/NuevoMovimiento.jsx`, acción
`guardarMovimiento()` (`src/store/useStore.js`, línea 242).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant NM as NuevoMovimiento.jsx
  participant CU as lib/cuentas.js
  participant ST as useStore
  participant DB as db (supabase.js)
  participant PG as Supabase (PostgREST + Postgres)

  U->>NM: elige tarjeta, 3 cuotas, monto, categoría y fecha
  NM->>CU: resumenDe(fecha, tarjeta)
  CU-->>NM: primer resumen 'aaaa-mm' (mes en que vence)
  NM->>CU: planDeCuotas(monto, cuotas, pagadas, primerResumen, tarjeta)
  CU-->>NM: plan para la vista previa ("Quedan cargadas 3 cuotas de...")
  U->>NM: Guardar
  NM->>NM: valida monto, categoría, fecha y reparto
  NM->>ST: guardarMovimiento(datos)
  ST->>CU: repartoValido(reparto) y repartir(monto, partes)
  CU-->>ST: montos por área en centavos exactos
  ST->>ST: compra_id = randomUUID() porque cuotas > 1
  loop por cada parte del reparto (una si no se reparte)
    ST->>CU: planDeCuotas(montoParte, cuotas, pagadas, primerResumen, tarjeta)
    CU-->>ST: cuotas con numero, monto, resumen y fecha = vencimientoDeResumen()
    ST->>ST: una fila por cuota (fecha, fecha_compra, resumen, compra_id, cuota_numero, cuotas_total)
  end
  ST->>ST: conPerfil(fila) agrega perfil_id si hay uno elegido
  ST->>DB: insertarVarios('movimientos', filas)
  DB->>PG: INSERT de todas las filas en una sola sentencia
  PG->>PG: RLS (es_miembro y creado_por = auth.uid()), FK compuestas, CHECK de cuotas
  alt la base rechaza
    PG-->>DB: error
    DB-->>ST: throw traducirError(error)
    ST-->>NM: excepción (no quedó ninguna cuota)
    NM->>U: muestra el error en el formulario
  else se guardan las 3 cuotas
    PG-->>DB: filas guardadas
    DB-->>ST: guardadas
    ST->>ST: despuesDeCambiarMovimientos(null), no cambia de mes
    par
      ST->>DB: cargarMovimientos() del mes elegido y del anterior
    and
      ST->>DB: cargarSaldos(): rpc saldos_cuentas y resumenes_tarjetas
    end
    ST-->>NM: primera fila y filas
    NM->>U: avisar("Guardado en 3 cuotas: enero, febrero y marzo")
  end
```

Detalles que fija el código:

- La **fecha** de cada cuota es el vencimiento de su resumen, y
  `fecha_compra` conserva el día real (`useStore.js`, líneas 351-368). Así el
  gasto cuenta en el mes en que se paga (ADR-02).
- El resto del redondeo va en la **primera** cuota
  (`planDeCuotas`, `cuentas.js`, líneas 83-100). Si la compra es anterior al
  uso de la app (`cuotas_pagadas`), solo se generan las cuotas que faltan.
- Una compra con tarjeta no puede ser con cheque ni quedar como "repetir
  todos los meses" (`NuevoMovimiento.jsx`, `tarjeta = !medio.cheque && ...`;
  `repetir` exige `cuotas === 1`), por eso en este caso no hay cheque ni gasto
  fijo que compensar.

### 4.b Sincronizar con Mis Cargas

Dos disparadores llegan a la misma acción `sincronizarMisCargas()`
(`useStore.js`, línea 1065): el botón "Actualizar últimos 6 meses" de
`Ajustes.jsx` (también "Actualizar" en `Area.jsx`, con 3 meses) y la apertura
de la app, que solo sincroniza si la última vez fue hace más de 3 horas
(`SYNC_AUTOMATICA_MS`, línea 14).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant AJ as Ajustes.jsx
  participant ST as useStore
  participant DB as db (supabase.js)
  participant EF as Edge Function sincronizar-mis-cargas
  participant PG as Postgres (service role)
  participant MC as Mis Cargas (ingreso-mensual)

  alt al abrir la app
    ST->>DB: rpc('estado_mis_cargas')
    DB-->>ST: conectado, url, ultima_sync
    ST->>ST: sincronizarSiHaceFalta(): conectado y más de 3 h
    ST->>ST: sincronizarMisCargas(meses 6, silencioso)
  else botón en Ajustes
    U->>AJ: Actualizar últimos 6 meses
    AJ->>ST: sincronizarMisCargas(meses 6)
  end
  ST->>ST: si ya está sincronizando, sale. Si no, sincronizando = true
  ST->>DB: funcion('sincronizar-mis-cargas', desde, hasta)
  DB->>EF: POST /functions/v1/sincronizar-mis-cargas con el JWT del usuario
  opt la función responde 401
    DB->>DB: auth.refreshSession() y reintenta una vez
  end
  EF->>PG: auth.getUser(jwt)
  EF->>PG: household_members del usuario
  PG-->>EF: hogar
  EF->>EF: valida el rango (aaaa-mm, desde <= hasta, menos de 24 meses)
  EF->>PG: mis_cargas_conexion del hogar
  PG-->>EF: url y token (nunca salen al navegador)
  EF->>MC: GET url?desde&hasta con Authorization Bearer token (timeout 20 s)
  alt Mis Cargas rechaza el token o falla
    EF->>PG: insert mis_cargas_sync (ok = false)
    EF-->>DB: 502 con el motivo
  else responde los meses
    MC-->>EF: meses con patentes y/o movimientos, y por_cobrar
    EF->>PG: categorías de Camiones (crea las que falten con el nombre de Mis Cargas)
    EF->>EF: arma filas con origen mis_cargas y ref_externa estable
    Note over EF: con detalle: mis_cargas:mov:id y una fila de ajuste por patente si el detalle no da el saldo del dueño. Sin detalle: mis_cargas:mes:patente
    EF->>PG: upsert movimientos onConflict household_id,ref_externa (lotes de 500)
    EF->>PG: borra los mis_cargas del rango cuya ref_externa ya no vino
    EF->>PG: upsert por_cobrar de los dadores y borra los que ya no vienen
    EF->>PG: insert mis_cargas_sync (ok = true, detalle)
    EF-->>DB: ok, actualizados, borrados, dadores, detalle
  end
  alt error
    DB-->>ST: throw traducirError(detalle del cuerpo)
    ST->>U: avisar(error), salvo si es silencioso
  else ok
    DB-->>ST: resultado
    par
      ST->>DB: cargarMovimientos()
    and
      ST->>DB: cargarSaldos()
    end
    ST->>U: avisar("Listo: se actualizó lo de Mis Cargas"), salvo si es silencioso
  end
  ST->>ST: finally: sincronizando = false
  ST->>DB: cargarEstadoMisCargas()
```

Propiedades del diseño:

- **Idempotente**: la clave `UNIQUE (household_id, ref_externa)`
  (`01_esquema.sql`, línea 185) convierte cada sincronización en un *upsert*;
  repetirla no duplica.
- **Sincroniza también las bajas**: lo que estaba en el rango pedido y ya no
  vino se borra (`index.ts`, líneas 296-310), así un viaje eliminado en Mis
  Cargas desaparece también acá.
- **Dos formatos del contrato**: si un mes trae `movimientos`, entra el
  detalle; si solo trae `patentes`, entra un número por camión y por mes
  (`index.ts`, líneas 186-285; contrato en `docs/mis-cargas/CONTRATO.md`).
- En la demo, `demo.js` (líneas 355-389) imita la función con datos de
  `semilla.js` y la misma lógica de `ref_externa`.

### 4.c Cobrar un cheque recibido

Pantalla `src/pages/Cheques.jsx` (hoja del cheque, paso `cobrar`), acción
`cobrarCheque()` (`useStore.js`, líneas 980-998).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant CH as Cheques.jsx
  participant ST as useStore
  participant DB as db (supabase.js)
  participant PG as Supabase

  U->>CH: abre un cheque en cartera y toca "Ya lo cobramos o depositamos"
  CH->>U: pide fecha (máximo hoy) y "Dónde entró la plata"
  U->>CH: fecha y cuenta destino (banco o efectivo, o sin anotar)
  CH->>ST: cobrarCheque(cheque, fecha, cuenta_id)
  alt fecha posterior a hoy
    ST-->>CH: Error("Todavía no llegó esa fecha...")
    CH->>U: muestra el error
  else fecha válida
    ST->>DB: actualizar('cheques', id, estado cobrado, fecha_estado, cuenta_id)
    DB->>PG: UPDATE cheques
    PG-->>DB: cheque actualizado
    ST->>DB: actualizarDonde('movimientos', cheque_id, fecha, cuenta_id)
    DB->>PG: UPDATE del ingreso atado al cheque
    Note over ST,PG: el ingreso pasa al día en que entró la plata y a la cuenta donde entró
    ST->>ST: reemplaza el cheque en el estado
    ST->>ST: despuesDeCambiarMovimientos()
    par
      ST->>DB: cargarMovimientos()
    and
      ST->>DB: cargarSaldos(): rpc saldos_cuentas
      DB->>PG: saldos_cuentas()
      Note over PG: el movimiento con cheque_id ahora suma porque q.estado = cobrado
      PG-->>DB: saldos por cuenta
    end
    ST-->>CH: listo
    CH->>U: avisar("Cheque cobrado") y cierra la hoja
  end
```

Para un cheque **emitido** el mismo flujo marca "debitado": no se cambia la
cuenta (la del cheque es la del banco de donde sale), solo la fecha del
gasto. En los dos casos, mientras el cheque está pendiente su movimiento ya
cuenta en el **balance** del mes de `fecha_pago`, pero no en el **saldo** de
ninguna cuenta (ADR-03).

### 4.d Pagar el resumen de una tarjeta

Se llega desde `Vencimientos.jsx` (compromiso "Resumen Visa") o desde
`Cuenta.jsx`; las dos abren `HojaPagarTarjeta` (`src/components/Cuentas.jsx`,
línea 400), que llama a `pagarTarjeta()` (`useStore.js`, líneas 913-936).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant H as HojaPagarTarjeta (components/Cuentas.jsx)
  participant CU as lib/cuentas.js
  participant ST as useStore
  participant DB as db (supabase.js)
  participant PG as Supabase

  H->>ST: lee saldos[tarjeta] y resumenes
  H->>CU: estadoTarjeta(tarjeta, deuda, resumenes, hoy)
  CU-->>H: resumen vigente, vence, total, aPagar, arrastre
  H->>U: muestra "Para quedar al día" y lo que quedó de antes
  U->>H: elige Todo / Otro monto / Nada, cuenta de origen, fecha y cargos opcionales
  H->>H: valida (monto, cuenta de origen, categoría de cargos)
  H->>ST: pagarTarjeta(tarjeta, resumen, fecha, monto, origen_id, cargos)
  opt el resumen trajo intereses o cargos
    ST->>DB: insertar('movimientos', gasto en la tarjeta)
    Note over ST,DB: categoría cargos_tarjeta del área elegida, resumen pagado y fecha = vencimientoDeResumen()
    DB->>PG: INSERT movimientos
  end
  opt monto mayor a cero
    ST->>DB: insertar('transferencias', tipo pago_tarjeta)
    Note over ST,DB: origen_id = banco o efectivo, destino_id = tarjeta, resumen pagado
    DB->>PG: INSERT transferencias
  end
  par
    ST->>DB: cargarMovimientos()
  and
    ST->>DB: cargarSaldos()
    DB->>PG: saldos_cuentas(): baja la deuda de la tarjeta y el saldo de la cuenta de origen
  end
  ST-->>H: listo
  H->>U: avisar("Resumen pagado" o "Quedan $ X para el próximo resumen")
```

El pago **no es un gasto**: los gastos ya se cargaron compra por compra (o
cuota por cuota). Es un pase de plata de una cuenta a la tarjeta. Lo que no
se paga sigue siendo deuda y aparece como arrastre en el resumen siguiente
(`estadoTarjeta`, `cuentas.js`, líneas 111-135).

---

## 5. Diagramas de estado

### 5.a Cheque

El estado está en `cheques.estado` (`CHECK` en `08_cuentas.sql`) y lo
cambian las acciones del store `cobrarCheque`, `reabrirCheque`,
`cerrarCheque`, `guardarCheque` y `borrarCheque` (`useStore.js`, líneas
951-1029). Los textos visibles dependen del tipo (`ESTADOS_CHEQUE` en
`cuentas.js`): un emitido "cobrado" se muestra como "Debitado".

```mermaid
stateDiagram-v2
  direction LR
  state "Pendiente (sin debitar / en cartera)" as Pendiente
  state "Cobrado (debitado / cobrado)" as Cobrado
  state "Endosado (solo recibidos)" as Endosado

  [*] --> Pendiente : guardarMovimiento con cheque o anotarPlataCamiones
  Pendiente --> Pendiente : guardarCheque cambia fecha_pago
  Pendiente --> Cobrado : cobrarCheque con fecha menor o igual a hoy
  Cobrado --> Pendiente : reabrirCheque
  Pendiente --> Endosado : cerrarCheque endosado
  Pendiente --> Rechazado : cerrarCheque rechazado
  Pendiente --> Anulado : cerrarCheque anulado
  Pendiente --> [*] : borrarCheque
  Cobrado --> [*] : borrarCheque
  Endosado --> [*] : borrarCheque
  Rechazado --> [*] : borrarCheque
  Anulado --> [*] : borrarCheque
```

Qué le pasa al **movimiento** atado (`movimientos.cheque_id`) en cada
transición. Los cheques de los camiones (`de_camiones = true`) no tienen
movimiento; solo cambian el saldo (ADR-05).

| Transición | Cheque | Movimiento atado |
|---|---|---|
| Alta (`guardarMovimiento`, línea 326) | Se crea **primero** el cheque `pendiente` (`emitido` si es gasto, `recibido` si es ingreso). | Se crea con `fecha = fecha_pago` y `fecha_compra =` día de entrega; si es recibido, `cuenta_id = null`. Si el insert del movimiento falla, se borra el cheque (línea 385). |
| `guardarCheque` (línea 951) | Cambia número, banco, contraparte, `fecha_pago` (y monto/mes si es de camiones). | Si sigue pendiente y cambió `fecha_pago`, la fecha del movimiento la acompaña (`actualizarDonde`). |
| `cobrarCheque` (línea 980) | `estado = 'cobrado'`, `fecha_estado`; si es recibido, `cuenta_id` = dónde entró. | `fecha` = día real; si es recibido, `cuenta_id` = la misma cuenta. Desde ahí suma al saldo. |
| `reabrirCheque` (línea 1000) | Vuelve a `pendiente`, `fecha_estado = null`; si es recibido, `cuenta_id = null`. | Vuelve a `fecha_pago`; si es recibido, `cuenta_id = null`. |
| `cerrarCheque('endosado')` (línea 1018) | `estado = 'endosado'`. | **Se conserva**: el ingreso ocurrió aunque la plata no pasó por una cuenta propia. |
| `cerrarCheque('rechazado' \| 'anulado')` | `estado` terminal con `fecha_estado`. | **Se borra** (`borrarDonde`): el gasto o el ingreso no ocurrió; el cheque queda como constancia. |
| `borrarCheque` (línea 1025) | Se borra la fila. | Se borra por `ON DELETE CASCADE` de la restricción `movimientos_cheque_fk` (`08_cuentas.sql`; la demo lo imita en `demo.js`, línea 246). |

Las transiciones válidas las restringe la interfaz (`Cheques.jsx`, líneas
222-242): "Ya se debitó / Ya lo cobramos", "Lo entregamos a un tercero" (solo
recibidos), "Vino rechazado" y "Anularlo" se ofrecen solo en `pendiente`, y
"Me equivoqué" (reabrir) solo en `cobrado`. El store no vuelve a validar el
estado de origen.

### 5.b Gasto fijo y su vencimiento

Un gasto fijo (`gastos_fijos`) es un compromiso que se repite con una
`frecuencia` (mensual a anual) y tiene un `proximo_vencimiento`. Puede ser
manual o `automatico`, y `activo` o pausado.

```mermaid
stateDiagram-v2
  state "Activo" as Activo {
    state "Por vencer (proximo_vencimiento >= hoy)" as PorVencer
    state "Vencido sin pagar (solo manuales)" as Vencido
    [*] --> PorVencer
    PorVencer --> Vencido : pasa proximo_vencimiento y no es automático
    PorVencer --> PorVencer : pagarGastoFijo, avanza proximo_vencimiento
    Vencido --> PorVencer : pagarGastoFijo, avanza un período
    PorVencer --> PorVencer : automático y vence, cargar_fijos_vencidos carga el gasto y avanza
  }
  state "Pausado (activo = false)" as Pausado

  [*] --> Activo : guardarGastoFijo, Repetir todos los meses o sueldo de una persona
  Activo --> Pausado : guardarGastoFijo con activo = false
  Pausado --> Activo : guardarGastoFijo con activo = true
  Activo --> [*] : borrarGastoFijo o borrarPersona
  Pausado --> [*] : borrarGastoFijo o borrarPersona
```

Reglas que implementa el código:

- **Pagar** (`pagarGastoFijo`, `useStore.js`, línea 505) carga el gasto con
  `origen = 'fijo'`, `gasto_fijo_id` y `periodo = proximo_vencimiento`, y
  después corre el vencimiento con `siguienteVencimiento()` **desde el
  vencimiento, no desde el día del pago**, respetando `dia_del_mes` (un
  vencimiento del 31 vuelve al 31 después de febrero). Si se paga con
  tarjeta, el gasto toma el resumen que le toca.
- **No se puede pagar dos veces el mismo período**: el índice único
  `movimientos_un_pago_por_periodo (gasto_fijo_id, periodo, area)`
  (`08_cuentas.sql`) lo impide aunque dos personas lo carguen a la
  vez; `traducirError` lo muestra como "Ese vencimiento ya figura pagado".
- **Automáticos**: `cargar_fijos_vencidos_de()` (definida en `06_mejoras.sql`,
  reemplazada por `08_cuentas.sql` y, en su versión vigente, por
  `11_integridad.sql`) toma los activos, automáticos, con `monto > 0` y vencidos, con
  `FOR UPDATE SKIP LOCKED`; carga un movimiento por período atrasado (tope
  24) con `ON CONFLICT ... DO NOTHING` y deja `proximo_vencimiento` en el
  futuro. La disparan el cron de las 06:05, la Edge Function de las 09:00,
  la app al abrir y `guardarGastoFijo` si el nuevo vencimiento ya llegó.
- **Reactivar o volver automático no carga lo de atrás**: si un gasto pasa a
  automático o vuelve de pausado con la fecha vencida, `guardarGastoFijo`
  (líneas 467-476) adelanta `proximo_vencimiento` hasta hoy sin generar
  movimientos; lo anterior, si se pagó, se carga a mano.
- Un gasto fijo repartido entre áreas (`reparto` jsonb) genera un movimiento
  por área con el mismo `grupo_id` (ADR-04).

### 5.c Resumen de tarjeta

El resumen **no es una entidad guardada**: es el conjunto de movimientos con
el mismo `(cuenta_id, resumen)`, donde `resumen` es el mes en que vence
(`'aaaa-mm'`). Su estado se **deriva** en cada render con `resumenVigente()`,
`estadoTarjeta()` y `compromisos()` (`src/lib/cuentas.js`, líneas 71-135 y
282-319) a partir de la deuda (`saldos_cuentas`) y los totales por resumen
(`resumenes_tarjetas`).

```mermaid
stateDiagram-v2
  state "Abierto: entran compras" as Abierto
  state "Cerrado: es el resumen vigente" as Cerrado
  state "Pagado en parte" as Parcial
  state "Pagado (aPagar = 0)" as Pagado
  state "Vencido con saldo: arrastre" as Vencido

  [*] --> Abierto : primera compra con resumenDe() = este mes
  Abierto --> Abierto : compras, cuotas de compras anteriores y pagos adelantados
  Abierto --> Cerrado : pasa el día de cierre, las compras nuevas caen en el siguiente
  Cerrado --> Pagado : pago_tarjeta por todo lo que hay que pagar
  Cerrado --> Parcial : pago_tarjeta por menos
  Parcial --> Pagado : otro pago completa
  Cerrado --> Vencido : pasa el vencimiento sin pagar
  Parcial --> Vencido : pasa el vencimiento con saldo
  Vencido --> Pagado : un pago cubre lo que quedó
  Pagado --> [*]
```

Cómo se calcula cada estado en el código:

- **Abierto / cerrado**: `resumenDe(fecha, tarjeta)` decide en qué resumen
  cae una compra según `dia_cierre` y `dia_vencimiento`; una compra posterior
  al cierre va al resumen siguiente. La app no guarda la fecha de cierre de
  cada resumen.
- **Vigente**: `resumenVigente()` es el del mes actual si su vencimiento
  todavía no pasó, si no el del mes siguiente.
- **Lo que hay que pagar**: `aPagar = max(0, deuda − cuotas de resúmenes
  posteriores)`. Los pagos (`pago_tarjeta`) bajan la deuda sin importar a qué
  resumen se imputaron, por eso lo impago se **arrastra**:
  `arrastre = aPagar − total del vigente`. Si es negativo, ya adelantaron
  parte; `aFavor` es lo pagado de más sobre los resúmenes futuros.
- **Vencido**: `compromisos()` separa como "quedó sin pagar" el arrastre de
  un resumen cuyo vencimiento ya pasó, siempre que la tarjeta se haya cargado
  antes de ese vencimiento (líneas 291-298).
- Los intereses y cargos que trae un resumen se cargan como un gasto en ese
  resumen al pagarlo (sección 4.d).

> **Diferencia conocida.** La Edge Function `recordatorios-diarios` no usa
> esta regla: para avisar cuánto falta pagar de un resumen resta del total de
> ese resumen solo los pagos imputados a ese mismo resumen
> (`supabase/functions/recordatorios-diarios/index.ts`, líneas 101-107). Un
> arrastre del resumen anterior o un pago adelantado no se reflejan en el
> monto del aviso, aunque sí en la pantalla.

---

## 6. Modelo de dominio conceptual

Diagrama conceptual (conceptos del negocio y sus relaciones), no físico.
Algunos conceptos no tienen tabla propia: la **compra en cuotas** es el
conjunto de movimientos con el mismo `compra_id`, el **gasto repartido** el
de igual `grupo_id` y el **resumen** el de igual `(cuenta_id, resumen)`. Las
tablas, columnas y claves están en [modelo-de-datos.md](./modelo-de-datos.md).

```mermaid
classDiagram
  direction TB

  class Hogar {
    nombre
  }
  class Miembro {
    nombre visible
    usuario de Auth
  }
  class Perfil {
    nombre
    orden
  }
  class Area {
    <<enumeration>>
    casa
    estudio
    camiones
  }
  class Categoria {
    area : Area
    tipo : TipoMovimiento
    nombre
    clave
    activa
  }
  class TipoMovimiento {
    <<enumeration>>
    ingreso
    gasto
  }
  class Origen {
    <<enumeration>>
    manual
    fijo
    mis_cargas
  }
  class Movimiento {
    tipo : TipoMovimiento
    area : Area
    monto en pesos, siempre positivo
    fecha en que cuenta para el mes
    fecha_compra
    moneda, monto_original, cotizacion
    origen : Origen
    ref_externa
    patente
    nota
  }
  class Cuenta {
    <<abstract>>
    nombre
    moneda : ARS o USD
    saldo_inicial
    fecha_inicial
    activa
  }
  class Efectivo
  class CuentaBancaria {
    banco
    clase : corriente o caja de ahorro
    descubierto
  }
  class Tarjeta {
    limite
    dia_cierre
    dia_vencimiento
  }
  class CompraEnCuotas {
    <<derivado>>
    cuotas_total
  }
  class Cuota {
    <<derivado>>
    cuota_numero
  }
  class ResumenTarjeta {
    <<derivado>>
    mes en que vence
    total
    vence
  }
  class GastoRepartido {
    <<derivado>>
    porcentaje por área
  }
  class Cheque {
    tipo : emitido o recibido
    numero, banco, contraparte
    monto
    fecha_emision
    fecha_pago
    estado : EstadoCheque
    fecha_estado
    de_camiones
    mes_camiones
  }
  class EstadoCheque {
    <<enumeration>>
    pendiente
    cobrado
    endosado
    rechazado
    anulado
  }
  class Transferencia {
    tipo : TipoTransferencia
    fecha
    monto en moneda de origen
    monto_destino
    resumen
    mes_camiones
  }
  class TipoTransferencia {
    <<enumeration>>
    transferencia
    pago_tarjeta
    cobro_camiones
    pago_camiones
  }
  class GastoFijo {
    concepto
    monto
    frecuencia
    proximo_vencimiento
    dia_del_mes
    automatico
    activo
    es_impositivo
  }
  class Persona {
    nombre
    rol
    sueldo_mensual
    activa
  }
  class ConceptoDeducible {
    nombre
  }
  class PorCobrar {
    quien
    monto
    fecha_estimada
    cobrado_el
  }
  class Comprobante {
    ruta en Storage
    tipo
  }
  class ConexionMisCargas {
    url
    token secreto
  }
  class Sincronizacion {
    desde, hasta
    ok
    detalle
  }
  class Configuracion {
    aviso_dias
    usa_dolares, cotizacion_usd
    monotributo
  }

  Cuenta <|-- Efectivo
  Cuenta <|-- CuentaBancaria
  Cuenta <|-- Tarjeta

  Hogar "1" *-- "1..*" Miembro : integran
  Miembro "1" o-- "0..*" Perfil : comparten la cuenta
  Hogar "1" *-- "1" Configuracion
  Hogar "1" *-- "0..*" Categoria
  Hogar "1" *-- "0..*" Cuenta
  Hogar "1" *-- "0..*" Movimiento
  Hogar "1" *-- "0..*" Cheque
  Hogar "1" *-- "0..*" Transferencia
  Hogar "1" *-- "0..*" GastoFijo
  Hogar "1" *-- "0..*" Persona
  Hogar "1" *-- "0..1" ConexionMisCargas
  ConexionMisCargas "1" --> "0..*" Sincronizacion : registra

  Categoria "1" <-- "0..*" Movimiento : clasifica
  Categoria "0..*" --> "0..1" ConceptoDeducible : sugiere
  Movimiento "0..*" --> "0..1" Cuenta : con qué se pagó o dónde entró
  Movimiento "0..*" --> "0..1" Miembro : creado_por
  Movimiento "0..*" --> "0..1" Perfil : cargó
  Movimiento "0..*" --> "0..1" Persona : sueldo de
  Movimiento "0..*" --> "0..1" GastoFijo : paga un período
  Movimiento "0..*" --> "0..1" Cheque : se paga o cobra con
  Comprobante "0..*" --> "1" Movimiento : respalda
  PorCobrar "0..1" --> "0..1" Movimiento : al cobrarse

  CompraEnCuotas "1" *-- "2..120" Cuota
  Cuota --|> Movimiento
  GastoRepartido "1" *-- "2..*" Movimiento : uno por área
  Tarjeta "1" *-- "0..*" ResumenTarjeta
  ResumenTarjeta "1" o-- "0..*" Movimiento : consumos y cuotas que vencen ese mes

  Transferencia "0..*" --> "0..1" Cuenta : origen
  Transferencia "0..*" --> "0..1" Cuenta : destino
  Cheque "0..*" --> "0..1" Cuenta : de dónde sale o dónde entró
  GastoFijo "0..*" --> "1" Categoria
  GastoFijo "0..*" --> "0..1" Cuenta : medio de pago habitual
  Persona "1" --> "0..1" GastoFijo : sueldo mensual
```

Invariantes del dominio (verificables en el esquema o en la lógica):

| Invariante | Dónde se garantiza |
|---|---|
| El monto de un movimiento es positivo; el signo lo da `tipo`. | `CHECK (monto > 0)`, `01_esquema.sql`. |
| La categoría de un movimiento es del mismo hogar, área y tipo. | FK compuesta `(categoria_id, household_id, area, tipo)`, `01_esquema.sql`, líneas 186-187; `validar()` en `demo.js`. |
| Una tarjeta es siempre en pesos. | `CHECK (tipo <> 'tarjeta' OR moneda = 'ARS')`, `08_cuentas.sql`. |
| Un movimiento en dólares tiene original y cotización; uno en pesos, ninguno. | `movimientos_moneda_ok`, `08_cuentas.sql`. |
| Las cuotas: `1 <= cuota_numero <= cuotas_total <= 120`. | `movimientos_cuotas_ok`, `08_cuentas.sql`. |
| Una transferencia tiene los dos lados, salvo `cobro_camiones` (solo destino) y `pago_camiones` (solo origen). | `transferencias_lados_check`, `10_plata_camiones.sql`, líneas 22-29. |
| La casa no tiene ingresos cargados a mano; los camiones no se cargan a mano. | `AREAS_CON_INGRESOS = ['estudio']` y `AREAS_DE_CARGA = ['casa', 'estudio']`, `src/lib/areas.js` (ADR-06). |
| Un movimiento en una cuenta de efectivo o banco va en la moneda de esa cuenta (las tarjetas aceptan compras en dólares, que se pagan en pesos). | Trigger `movimientos_moneda_de_cuenta`, `11_integridad.sql` (sección 6). |
| Las partes de un reparto suman exactamente el total. | `repartir()` (la última parte se lleva el resto), `cuentas.js`, líneas 146-154; lo mismo en SQL en `cargar_fijos_vencidos_de()` para los gastos fijos repartidos. |

---

## 7. Manejo del estado y de los errores

### 7.1 Estado de la aplicación

Todo el estado compartido vive en **un único store de Zustand**
(`src/store/useStore.js`). Las pantallas se suscriben con selectores
(`useStore((s) => s.cuentas)`) y solo se vuelven a dibujar cuando cambia lo
que leen. El estado local de los formularios queda en `useState` de cada
pantalla.

| Tipo de estado | Dónde vive |
|---|---|
| Datos de dominio (cuentas, cheques, categorías, gastos fijos, personas, perfiles) | Store, cargados una vez en `cargarTodo()` y actualizados por cada acción. |
| Movimientos | Store, **solo los del mes elegido y el anterior** (para comparar), más los `pendientes` (compras del mes que cuentan en uno posterior). Otros rangos se piden a demanda con `consultarMovimientos()`. |
| Valores derivados de la base (saldos, totales por resumen) | Store (`saldos`, `resumenes`), recalculados con `cargarSaldos()` después de cada cambio. |
| Valores derivados en el cliente (balance del mes, estado de una tarjeta, compromisos) | No se guardan: se calculan en el render con las funciones puras. |
| Preferencias del dispositivo | `localStorage` (perfil elegido por usuario, últimos valores usados en `ultimos.js`, caché del IPC) y `sessionStorage` (mes que estaban mirando). |
| Sesión | La maneja supabase-js (`persistSession`, `autoRefreshToken`); el store solo guarda `usuario`. |

Ciclo de vida de la sesión (`estado` en el store, `App.jsx`):

```mermaid
stateDiagram-v2
  [*] --> cargando
  cargando --> sin_sesion : db.sesion() sin sesión
  cargando --> error : excepción al iniciar
  cargando --> sin_hogar : el usuario no está en household_members
  cargando --> elegir_perfil : la cuenta tiene varios perfiles y no hay uno elegido
  cargando --> listo : datos cargados
  sin_sesion --> cargando : entrar(email, contraseña)
  elegir_perfil --> listo : elegirPerfil(id)
  listo --> elegir_perfil : cambiarDePersona()
  listo --> sin_sesion : salir() o la sesión se cierra en otra pestaña
  sin_hogar --> sin_sesion : salir()
  error --> cargando : Probar de nuevo (recarga la página)
```

Después de cualquier cambio en movimientos, las acciones llaman a
`despuesDeCambiarMovimientos(fecha)` (`useStore.js`, línea 427), que vuelve a
pedir los movimientos del mes y los saldos en paralelo y, si el movimiento
quedó en otro mes, cambia de mes para que se vea. No hay actualizaciones
optimistas de saldos: el saldo que se muestra es siempre el que devuelve la
base. Si el usuario cambia de mes mientras llega una respuesta vieja,
`cargarMovimientos()` la descarta (`if (get().mes === mes)`).

### 7.2 Traducción de errores

Todos los errores de la base, de Auth, de Storage y de las Edge Functions
pasan por `traducirError()` (`src/lib/db/supabase.js`, líneas 13-48), que
convierte mensajes técnicos en frases para la familia. El modo demostración
lanza los mismos textos desde su `validar()` (`demo.js`, líneas 132-162).

| Patrón en el error original | Mensaje para el usuario | Origen típico |
|---|---|---|
| `Failed to fetch`, `NetworkError`, `Load failed` | "No hay conexión. Revisá internet y probá de nuevo." | Sin red. |
| `Invalid login credentials` | "El email o la contraseña no son correctos." | Auth. |
| `Email not confirmed` | "Falta confirmar el email de esta cuenta." | Auth. |
| `cuentas_household_id_nombre_key` | "Ya hay una cuenta o tarjeta con ese nombre." | `UNIQUE (household_id, nombre)`. |
| `categorias_household_id_area_tipo_nombre_key` | "Ya hay una categoría con ese nombre en esa área." | `UNIQUE` de categorías. |
| `update or delete ... violates foreign key constraint` | "No se puede borrar porque está en uso." y marca `e.enUso = true`. | FK al borrar. |
| `movimientos_un_pago_por_periodo` | "Ese vencimiento ya figura pagado..." | Índice único de gastos fijos. |
| `mime type`, `invalid_mime` | "Solo se pueden adjuntar fotos o PDF." | Storage. |
| `exceeded the maximum allowed size`, `Payload too large` | "El archivo pesa más de 10 MB." | Storage. |
| `JWT expired`, `invalid JWT` | "La sesión venció. Volvé a entrar." | Auth / PostgREST. |
| Cualquier otro | El mensaje original. | Mensajes ya escritos para el usuario (por ejemplo, los `RAISE EXCEPTION` en español de las funciones SQL o el `error` de las Edge Functions). |

El marcador `enUso` permite que el store **decida** en vez de fallar:
`borrarCategoria()` intenta borrar y, si la categoría tiene movimientos, la
esconde (`activa = false`) y devuelve `'escondida'` (`useStore.js`, líneas
654-669).

En las Edge Functions, `db.funcion()` (`supabase.js`, líneas 173-193) lee el
campo `error` del cuerpo de la respuesta (donde la función pone un mensaje en
español) y, si la respuesta fue 401, renueva la sesión con
`auth.refreshSession()` y reintenta una vez.

### 7.3 Cómo se muestran

- Las acciones del store **lanzan** la excepción; la pantalla la atrapa y la
  muestra en el formulario (`setError(err.message)` con `ErrorForm`).
- Los resultados y los errores que no son de un formulario se muestran con
  `avisar(texto, tipo)`: un aviso al pie que dura 3 s (6 s si es error).
- Fallas que no deben impedir el uso se **degradan** sin bloquear:
  `cargar_fijos_vencidos` al abrir (si falla, lo hace el cron), la tabla
  `perfiles` si todavía no se corrió `09_perfiles.sql`, el estado de Mis
  Cargas (`conectado: false`), el monotributo y el IPC (`null`), los saldos
  (aviso de error y la app sigue).
- Un error al arrancar deja la app en `estado = 'error'` con el botón
  "Probar de nuevo" (`App.jsx`).

### 7.4 Transacciones lógicas

Como el cliente habla con PostgREST, cada llamada es una transacción
separada. Donde un caso de uso escribe en más de una tabla, el diseño usa
tres recursos:

1. **Una sola sentencia para un conjunto**: `insertarVarios()` manda todas
   las filas en un único `INSERT` (`supabase.js`, líneas 109-115): las cuotas
   de una compra o las partes de un reparto entran todas o ninguna. La demo
   valida todas antes de agregar ninguna (`demo.js`, líneas 199-208).
2. **Compensación en el cliente**: si falla lo segundo, se deshace lo
   primero.
   - `guardarMovimiento()`: el cheque y el gasto fijo se crean antes que los
     movimientos; si el insert de los movimientos falla, se borran el cheque
     y el gasto fijo (`useStore.js`, líneas 380-392).
   - `subirComprobantes()`: si falla el registro en `comprobantes`, se borra
     el archivo ya subido a Storage (línea 1167).
   - `borrarMovimiento()`: primero se borran los archivos de Storage, porque
     no se van solos con la fila (línea 409).
3. **Reglas en la base**: `ON DELETE CASCADE` (borrar un cheque borra su
   movimiento), `ON DELETE SET NULL (columna)` (borrar una cuenta deja los
   movimientos sin medio de pago), índices únicos para la idempotencia, y
   funciones `SECURITY DEFINER` que hacen varias escrituras en una sola
   transacción (`cargar_fijos_vencidos_de`, `guardar_conexion_mis_cargas`).

Operaciones de dos pasos **sin compensación** (riesgo aceptado, se listan
para que se tengan en cuenta):

| Acción | Pasos | Si falla el segundo |
|---|---|---|
| `cobrarCheque` / `reabrirCheque` (líneas 980-1015) | actualizar el cheque → mover la fecha del movimiento | El cheque queda cobrado pero el movimiento con la fecha anterior. Para un emitido el saldo igual es correcto (depende del estado del cheque); el balance puede quedar en otro mes. Repetir la acción lo corrige. |
| `cerrarCheque` (línea 1018) | borrar movimientos → actualizar el cheque | El movimiento ya no está y el cheque sigue pendiente. |
| `pagarTarjeta` (línea 913) | gasto de cargos → transferencia de pago | Quedan los cargos sin el pago; se vuelve a anotar el pago con "Nada" en cargos. |
| `pagarGastoFijo` (línea 505) | movimientos → correr `proximo_vencimiento` | El período queda pagado sin avanzar; un segundo intento choca con el índice único y avisa "ya figura pagado". |

Una alternativa más robusta para estos casos sería moverlos a funciones SQL
(`rpc`) que hagan los dos pasos en una transacción, como ya se hace con los
gastos fijos automáticos.

---

## 8. Funciones escondidas (feature flags)

`src/lib/funciones.js` define el objeto `FUNCIONES`. Lo que está en `false`
**existe y funciona** (código, tablas y pruebas), pero la familia no lo pidió:
se esconde para que la app muestre solo lo que se usa. Varias de estas
funciones aparecen en el SQL como "regalos" (comentarios "Regalo 2", "Regalo
3" y "Regalo 4" en `01_esquema.sql`): agregados del desarrollador que no
estaban en el pedido.

| Flag | Qué esconde | Dónde se lee |
|---|---|---|
| `monotributo` | Pantalla de control del tope del monotributo (`Monotributo.jsx`), su tarjeta en el resumen y el cálculo `cargarMonotributo()`. | `App.jsx`, `Marco.jsx`, `Ajustes.jsx`, `Resumen.jsx`, `useStore.js` (líneas 187, 433, 620). |
| `deducibles` | Pantalla de gastos deducibles de Ganancias (`Deducibles.jsx`) y el campo "concepto deducible" al cargar un gasto. | `App.jsx`, `Marco.jsx`, `Ajustes.jsx`, `NuevoMovimiento.jsx` (línea 716). |
| `resumenAnual` | Pantalla del resumen anual (`Anual.jsx`). | `App.jsx`, `Marco.jsx`, `Ajustes.jsx`. |
| `inflacion` | La consulta del IPC (`cargarIpc()`, `inflacion.js`) y la comparación en pesos constantes. Con el flag apagado, el rewrite `/api/ipc` de `vercel.json` no se usa. | `useStore.js` (línea 188). |
| `porCobrar` | Pantalla de plata por cobrar (`PorCobrar.jsx`) y la carga de `por_cobrar`. La Edge Function igual guarda lo que deben los dadores si Mis Cargas lo manda. | `App.jsx`, `Marco.jsx`, `Ajustes.jsx`, `useStore.js` (líneas 139, 1072). |
| `comprobantes` | Adjuntar fotos o PDF a un movimiento (Storage), el conteo por movimiento y el borrado de archivos. | `NuevoMovimiento.jsx` (línea 754), `useStore.js` (líneas 212, 410). |
| `carpetaContador` | Botón que arma un ZIP con un Excel del mes y los comprobantes para el contador (`carpetaContador.js`). | `CarpetaContador.jsx`, `Ajustes.jsx` (línea 342). |

Mecanismo: un flag en `false` quita a la vez **la ruta** (`App.jsx`,
líneas 91-95, las rutas se declaran condicionalmente), **el menú**
(`Marco.jsx`), **los campos** de los formularios y **las cargas de datos** en
el store, de modo que la función escondida no consume red ni aparece por
ninguna parte. Encenderla es cambiar un `false` por `true` y volver a
desplegar; no hay flags remotos ni por usuario (ver ADR-10).
