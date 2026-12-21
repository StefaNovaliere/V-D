# Contexto para retomar el trabajo

Nota para quien siga con este proyecto (una persona o una sesión de Claude
nueva): qué es, qué se decidió, dónde está cada cosa y qué falta. El detalle
está en los documentos que se citan; esto es el mapa. Actualizado al
19/12/2026, con `main` en `d04faad`.

## Qué es

**Cuentas de la familia**: una PWA a medida para una pareja: ella es abogada, con
estudio propio, y él es transportista, con camiones. Llevan en un
solo lugar la plata de tres áreas —Casa, Estudio y Camiones— y ven de un
vistazo cuánto les quedó en el mes y de dónde vino cada peso.

- Presupuesto aprobado: 81 h, seña del 25 % pagada (`docs/analisis/ERS.md`, §1.4).
- Arrancan a usarla de cero en enero de 2027.
- Requerimientos: `docs/analisis/ERS.md` (39 funcionales, 11 no funcionales).

## Estado al 19/12/2026

Todo lo terminado está en `main` y publicado en Vercel. Lo último que entró:

- **Invitación por mail** (`claude/registro-invitacion`): la familia elige su
  contraseña desde el link del mail y la recupera sola. Requiere un SMTP
  propio en Supabase (pasos en `docs/PUESTA_EN_MARCHA.md`, ADR-12).
- **Rubro por hogar** (`13_rubro`): nombre del negocio y Camiones apagable
  (pensado para otra clienta, una peluquería).
- **Área extra solo de gastos** (`14_area_extra`), por ejemplo un departamento.
- **Pagar en partes** (`15_pago_en_partes`): un gasto con varios medios de pago.
- **La app se actualiza sola al abrirla**, sin borrar la caché a mano.
- Movimientos: tocar uno abre su ficha; editar y borrar son un paso aparte.
  Encabezados iguales en todas las pantallas y "Más" en la barra del celular.

Las ramas `claude/*` de esas funciones ya están mergeadas en `main`; no
tienen nada pendiente.

### Video tutorial (rama `claude/tutorial-video`, sin mergear)

Video vertical sin audio, de menos de 10 minutos, grabado con Playwright en
modo demostración. Cada paso lleva un cartel y un recuadro que señala el botón
(se dejó de oscurecer el resto de la pantalla). Lo que no se puede grabar,
como el menú Compartir de Safari, va en láminas genéricas. Todo vive en
`tutorial/` de esa rama: `README.md` (cómo regenerarlo), `INVENTARIO.md`
(cada función y su escena), `CAPITULOS.md`, `escenas/*.mjs`, `lib/`,
`grabar.mjs` y `armar.mjs`. Ya incluye la entrada
por invitación. **Falta**: volver a grabar con lo que entró después en
`main` (área extra, pagar en partes, ficha de movimientos, "Más" en la
barra), revisar contra `INVENTARIO.md` que no falte nada, y decidir si se
mergea la rama o se entrega solo el video.
Consigna: cubrir TODO, desde crear el acceso directo en el iPhone, la entrada
y la elección de persona, hasta la última función; el inventario sale del
código, no de memoria.

### Lo que tiene que hacer el dueño del proyecto, fuera del código

- Supabase: `11_integridad.sql` ya corrido (dio INTEGRIDAD OK). Correr los
  scripts nuevos que falten (`12`–`15`) y sus tests.
- Volver a desplegar la Edge Function `recordatorios-diarios` (el aviso del
  resumen de tarjeta ahora descuenta igual que la app). Se puede pegar
  `supabase/functions/recordatorios-diarios/index.ts` en el panel de Supabase
  (Edge Functions → Code → Deploy), con Verify JWT apagado.
- Antes de entregar: correr `supabase/pruebas/borrar_datos_de_prueba.sql`
  (con el mail de la cuenta) para sacar los datos ficticios. Las anotaciones
  de camiones de noviembre que dan "anotaron de más" vienen de esos datos.
- En su cuenta real: corregir la anotación de camiones de 320.057 a
  320.057,17 y borrar la de 0,17 que se cargó aparte.
- Con los clientes: mail para la cuenta compartida, la duda del IVA en el
  saldo de Mis Cargas y cómo usan el Plan Z de Naranja.

## Dónde vive

| Qué | Dónde |
|---|---|
| Código | `StefaNovaliere/V-D` (este repo). Rama de producción: `main` |
| App publicada | Vercel, desplegada desde `main` |
| Base de datos | Un proyecto de Supabase propio de esta app (plan gratuito) |
| Mis Cargas | Otro repo (`StefaNovaliere/Mi-Camion`, privado) y otro proyecto de Supabase |

Este repo es **público** (suma al currículum). Por eso no lleva nombres de los
clientes, direcciones de producción ni identificadores de los proyectos:
esos datos están en los paneles de Vercel y Supabase.

Las variables de entorno están en `README.md`. Sin `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` la app arranca en **modo demostración** (datos de
ejemplo en el navegador): sirve para probar todo sin base.

## Decisiones de los clientes que hay que respetar

- **Camiones solo desde Mis Cargas.** No se cargan a mano: al cargar un gasto,
  un vencimiento o un reparto solo se elige Casa o Estudio
  (`AREAS_DE_CARGA` en `src/lib/areas.js`; ADR-06).
- **Ingresos solo en el Estudio.** La Casa no tiene ingresos.
- **Un cobro de los camiones se anota desde "Ingreso" → "Camiones"** (o desde
  Camiones → "Dónde está la plata"). Mueve el saldo o deja un cheque en cartera,
  pero no suma otro ingreso: el flete ya llega de Mis Cargas.
- **Un gasto nuevo arranca en Casa y en Efectivo.** El efectivo existe siempre
  y no se puede borrar.
- **Una cuenta compartida con perfiles**: entran con un mail y una contraseña y
  cada celular pregunta "¿Quién sos?" (ADR-07, `supabase/09_perfiles.sql`).
- **Fuera de alcance**: gráficos, topes y metas de gasto, app de tienda.
- **Funciones apagadas** (construidas como extra, escondidas porque confundían):
  monotributo, deducibles, resumen anual, inflación, plata por cobrar,
  comprobantes y carpeta del contador. Se prenden en `src/lib/funciones.js`
  (ADR-10). Su código y sus tablas siguen y tienen que seguir compilando.

## Cómo está hecho

Arquitectura completa en `docs/diseno/arquitectura.md`; decisiones en
`docs/diseno/decisiones.md` (ADR-01 a ADR-11); tablas en
`docs/diseno/modelo-de-datos.md`.

```
src/pages/        pantallas (una por ruta; las rutas están en src/App.jsx)
src/components/   piezas compartidas (Cuentas, Medios, PlataCamiones, Listas…)
src/store/        useStore.js: todo el estado y las acciones (Zustand). Solo el store usa db
src/lib/          lógica pura, sin React ni base: cuentas.js (saldos, cuotas,
                  resúmenes, cheques, reparto), calculos.js, fechas.js, formato.js
src/lib/db/       adaptador intercambiable: supabase.js o demo.js (+ semilla.js)
supabase/         SQL 01–11, Edge Functions, tests y datos de prueba
docs/mis-cargas/  lo que se le pide a Mis Cargas (contrato, respuestas, SQL)
scripts/          revisar-pantallas.cjs (textos recortados) y datos_de_prueba.mjs
```

Reglas de dominio que no se negocian:

- **Plata**: `numeric(14,2)` en la base y centavos enteros en JS
  (`aCentavos`/`aPesos`). Nunca `float` (ADR-01).
- **Fechas de calendario**: `date` en la base y texto `aaaa-mm-dd` en JS. Nunca
  `new Date('aaaa-mm-dd')` (corre el día en Argentina) ni `DEFAULT current_date`
  (el servidor está en UTC). Ver `src/lib/fechas.js`.
- **Tarjetas**: una fila por cuota, en el mes en que vence su resumen (ADR-02).
- **Cheques**: el gasto cuenta en la fecha de pago y mueve el saldo recién al
  cobrarse (ADR-03).
- **Reparto**: un movimiento por área, unidos por `grupo_id` (ADR-04).
- **Plata de los camiones**: pases de un solo lado y cheques `de_camiones`;
  mueven saldos, no el balance (ADR-05).
- **Saldos**: los calcula la base (`saldos_cuentas()`, versión vigente en
  `10_plata_camiones.sql`) con un espejo en `src/lib/cuentas.js` que usa la
  demo. Un cambio en la regla se hace en los dos lados y en las dos pruebas
  (ADR-11).
- **Aislamiento por hogar**: RLS en todas las tablas y FK compuestas
  `(x_id, household_id)` (ADR-09). Toda tabla nueva sigue el mismo patrón.
- **Operaciones de dos pasos** (cheque y movimiento, pago de tarjeta, pago de
  gasto fijo): si falla el segundo, el store deshace el primero.

## Base de datos

Los SQL se corren **en orden**, a mano, en el SQL Editor de Supabase, y todos
se pueden volver a correr:

| Script | Qué agrega |
|---|---|
| `01_esquema` · `02_rls` · `03_datos_iniciales` | tablas base, políticas, categorías iniciales |
| `04_mis_cargas` | conexión (token ilegible desde la app) e historial de sincronizaciones |
| `05_crear_hogar` | una sola vez: crea el hogar y suma las cuentas (editar los mails antes) |
| `06_mejoras` | gastos fijos automáticos, por cobrar, comprobantes, avisos |
| `07_cron` | tareas diarias con pg_cron (reemplazar los `CAMBIAR` antes) |
| `08_cuentas` | cuentas, tarjetas, cuotas, cheques, pases, reparto, dólares |
| `09_perfiles` | perfiles de la cuenta compartida |
| `10_plata_camiones` | dónde está la plata de los camiones |
| `11_integridad` | FK compuestas que faltaban y otras reglas en la base |
| `12_seguridad` | la dirección de Mis Cargas solo puede ser una Edge Function de Supabase |
| `13_rubro` | cada hogar puede renombrar su negocio y apagar Camiones (`rubros/` lo aplica a un hogar) |
| `14_area_extra` | un área más, solo de gastos, para el hogar que le pone nombre (`rubros/area_extra.sql`) |
| `15_pago_en_partes` | un gasto pagado con varios medios: sus partes comparten `pago_id` |

Tests (cada uno termina en `ROLLBACK` y avisa OK): `supabase/tests/`
`rls_test`, `mejoras_test`, `cuentas_test`, `plata_camiones_test`,
`integridad_test`, `seguridad_test`, `rubro_test` y `area_extra_test`.

## Mis Cargas

- La app familiar pide al endpoint `ingreso-mensual` de Mis Cargas (con un
  token que genera el dueño de los camiones) y guarda lo que viene con la Edge
  Function `sincronizar-mis-cargas`. Contrato: `docs/mis-cargas/CONTRATO.md`
  y `docs/INTEGRACION_MIS_CARGAS.md`.
- **Del lado de Mis Cargas ya está hecho el detalle por movimiento** (su
  commit `c80c89d`, con `integracion_app_familiar_3.sql`, que hay que correr a
  mano en su base). Los gastos del camión vienen con `afecta_saldo: false`.
- Si se cambia el formato de la respuesta, se cambia en los dos repos: cada
  uno tiene que seguir aceptando la versión anterior.

## Cómo probar

```bash
npm ci
npm test          # 39 tests de src/lib (cálculos, cuotas, saldos, fechas, formato)
npm run lint
npm run build
npm run dev       # sin variables de entorno: modo demostración
```

Para los SQL, en un Postgres 16 local: correr `supabase/tests/stub_local.sql`
(imita roles, `auth` y Storage de Supabase), después `01`–`11` salvo `07`
(necesita pg_cron) y los cinco tests. El 17/12/2026 todo dio OK, incluso
corriendo los scripts dos veces seguidas.

## Forma de trabajar

- Textos de la app en castellano rioplatense ("cargá", "elegí"), sin términos
  contables. Plata como `$ 1.234.567` y fechas `dd/mm/aaaa`.
- Commits chicos, en castellano, que expliquen el porqué. Pull request a `main`.
- Estilo visual vigente: paneles rectos con título en banda, IBM Plex Sans
  (servida con la app), un solo azul, cuatro tamaños de letra
  (`tailwind.config.js`).
- Antes de dar algo por terminado: lint, tests, build y probarlo en el
  navegador, en celular y en computadora.
- Un cambio en el esquema va en un SQL nuevo y re-ejecutable, con su test.

## Pendientes conocidos

- `README.md` está atrasado: lista los SQL solo hasta el `08` y describe como
  visibles funciones que hoy están apagadas.
- `docs/CALIDAD.md` es anterior a los documentos de análisis y diseño: marca
  como faltantes el ERS, los casos de uso, la trazabilidad, el DER y los ADR,
  que ya existen.
- `docs/PUESTA_EN_MARCHA.md` está escrita por tandas; para instalar desde cero
  falta una lista corrida.
- Del plan de `docs/CALIDAD.md`: integración continua, pasar las pruebas de
  Playwright al repo, tests del store, `CHANGELOG` y versión 1.0.0, monitoreo
  y respaldo de la base, aviso de privacidad.
- Seguridad: `npm audit --omit=dev` da 0. `xlsx` se instala desde el servidor
  de SheetJS (`cdn.sheetjs.com`), que es donde publica las versiones
  corregidas. `vercel.json` ya tiene cabeceras (CSP estricta incluida). Si se
  suma un servicio externo, hay que agregar su host a la CSP o el navegador lo
  bloquea.
- Técnicos: `useStore.js` pasa las 1.200 líneas y `NuevoMovimiento.jsx` las
  800; el bundle principal supera los 500 kB.
