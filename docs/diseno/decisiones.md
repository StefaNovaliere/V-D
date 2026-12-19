# Registro de decisiones de arquitectura — Cuentas de la familia

Decisiones de arquitectura y diseño de la app, en el formato de Michael
Nygard (*Architecture Decision Records*): **Contexto**, **Decisión**,
**Consecuencias** y **Estado**. Cada una cita los archivos donde se puede
verificar en el código. La fecha es la del commit que introdujo la decisión
(`git log --diff-filter=A`).

Documentos relacionados: [arquitectura.md](./arquitectura.md) (vistas y
diagramas) y [modelo-de-datos.md](./modelo-de-datos.md) (tablas y DER).

| N.º | Decisión | Estado |
|---|---|---|
| [ADR-01](#adr-01-la-plata-se-suma-en-centavos-enteros-y-se-guarda-en-numeric) | La plata se suma en centavos enteros y se guarda en `numeric` | Aceptada |
| [ADR-02](#adr-02-una-fila-por-cuota-cada-una-en-su-resumen) | Una fila por cuota, cada una en su resumen | Aceptada |
| [ADR-03](#adr-03-lo-pagado-con-cheque-cuenta-en-la-fecha-de-pago) | Lo pagado con cheque cuenta en la fecha de pago | Aceptada |
| [ADR-04](#adr-04-un-gasto-repartido-es-un-movimiento-por-área-unidos-por-grupo_id) | Un gasto repartido es un movimiento por área, unidos por `grupo_id` | Aceptada |
| [ADR-05](#adr-05-la-plata-de-los-camiones-mueve-saldos-pero-no-el-balance) | La plata de los camiones mueve saldos pero no el balance | Aceptada |
| [ADR-06](#adr-06-los-camiones-solo-se-importan-de-mis-cargas) | Los camiones solo se importan de Mis Cargas | Aceptada |
| [ADR-07](#adr-07-una-cuenta-compartida-con-perfiles) | Una cuenta compartida con perfiles | Aceptada (reemplaza en la práctica a `VITE_PERFILES`) |
| [ADR-08](#adr-08-adaptador-de-datos-intercambiable-demo-o-supabase) | Adaptador de datos intercambiable: demo o Supabase | Aceptada |
| [ADR-09](#adr-09-aislamiento-por-hogar-con-rls-y-claves-compuestas) | Aislamiento por hogar con RLS y claves compuestas | Aceptada |
| [ADR-10](#adr-10-feature-flags-para-lo-que-no-pidieron) | Feature flags para lo que no pidieron | Aceptada |
| [ADR-11](#adr-11-los-saldos-los-calcula-la-base-con-un-espejo-en-javascript) | Los saldos los calcula la base, con un espejo en JavaScript | Aceptada |
| [ADR-12](#adr-12-la-contraseña-la-eligen-ellos-desde-una-invitación-por-mail) | La contraseña la eligen ellos, desde una invitación por mail | Aceptada |
| [ADR-13](#adr-13-cada-hogar-elige-su-rubro) | Cada hogar elige su rubro | Aceptada |
| [ADR-14](#adr-14-un-área-extra-solo-de-gastos) | Un área extra, solo de gastos | Aceptada |
| [ADR-15](#adr-15-pagar-en-partes) | Pagar en partes | Aceptada |
| [ADR-16](#adr-16-la-app-se-actualiza-sola) | La app se actualiza sola | Aceptada |

---

## ADR-01: La plata se suma en centavos enteros y se guarda en `numeric`

**Fecha:** 2026-10-26 · **Estado:** Aceptada

### Contexto

JavaScript representa los números como coma flotante binaria (IEEE 754):
`0.1 + 0.2` da `0.30000000000000004`. Sumar cientos de movimientos por mes,
partir compras en cuotas y repartir gastos por porcentaje deja "centavos
fantasma" en los totales. En una app de cuentas familiares, un total que no
coincide con el resumen del banco destruye la confianza en la herramienta.

### Decisión

- En la base, todo importe es `numeric(14,2)`, nunca `float`
  (`supabase/01_esquema.sql`, línea 7: "La plata va en numeric(14,2). Nunca
  float").
- En JavaScript, toda suma, resta o partición se hace en **centavos
  enteros** y se vuelve a pesos solo al final: `aCentavos()` y `aPesos()` en
  `src/lib/calculos.js` (líneas 8-9), usados por `sumar()`, `totales()`,
  `porCategoria()`, y en `src/lib/cuentas.js` por `planDeCuotas()`,
  `repartir()`, `calcularSaldos()`, `estadoTarjeta()` y `plataDeCamiones()`.
- Cuando una partición no da exacta, **el resto va a una parte definida**:
  en las cuotas, a la primera, "que es como lo hacen los resúmenes"
  (`cuentas.js`, líneas 76-100); en los repartos entre áreas, a la última
  (`cuentas.js`, líneas 141-154, y `cargar_fijos_vencidos_de()` en SQL).
- La Edge Function de Mis Cargas también trabaja en centavos
  (`Math.round(Number(m.monto) * 100)`,
  `supabase/functions/sincronizar-mis-cargas/index.ts`, línea 202).

### Consecuencias

- (+) Las cuotas suman exactamente el total de la compra y las partes de un
  reparto suman el gasto: lo prueban `las cuotas suman exactamente el total`
  y `repartir un gasto entre áreas` en `src/lib/cuentas.test.js`.
- (+) Los totales coinciden entre la base (aritmética decimal exacta) y el
  cliente.
- (−) Hay que acordarse de pasar por `aCentavos`: algunos puntos del store
  redondean en flotante con `Math.round(n * 100) / 100` (`redondear` en
  `src/store/useStore.js`, línea 10, y en `NuevoMovimiento.jsx` al convertir
  dólares). El error queda acotado a un redondeo por operación, no se
  acumula.
- (−) El tope de `numeric(14,2)` es de 12 dígitos enteros (casi un billón de
  pesos); la entrada de montos lo limita a 12 cifras
  (`src/lib/formato.js`, función `enteros`).

---

## ADR-02: Una fila por cuota, cada una en su resumen

**Fecha:** 2026-12-15 · **Estado:** Aceptada

### Contexto

Una compra con tarjeta no sale de la cuenta el día de la compra: se paga en
el resumen que le toca y, si es en cuotas, en varios resúmenes. La familia
quiere ver en cada mes lo que de verdad paga ese mes (el balance mensual) y,
a la vez, saber cuánto debe en total en la tarjeta. Las alternativas eran
guardar la compra como un solo registro y calcular las cuotas al mostrar, o
guardar cada cuota.

### Decisión

- Cada cuota es **un movimiento** con su `resumen` (`'aaaa-mm'`, **el mes en
  que vence**), `fecha` = día de vencimiento de ese resumen y `fecha_compra`
  = día real de la compra. Las cuotas de una compra comparten `compra_id` y
  llevan `cuota_numero` y `cuotas_total` (columnas agregadas en
  `supabase/08_cuentas.sql`; `CHECK movimientos_cuotas_ok`, hasta 120 cuotas).
- En qué resumen cae una compra lo decide `resumenDe(fecha, tarjeta)` según
  el día de cierre y el de vencimiento (`src/lib/cuentas.js`, líneas 44-61),
  con su equivalente SQL `resumen_de()` (`08_cuentas.sql`).
- `planDeCuotas()` arma el plan y `guardarMovimiento()` lo inserta con
  `insertarVarios()` (`src/store/useStore.js`, líneas 351-368 y 382): todas
  las cuotas entran o ninguna.
- Una compra anterior al uso de la app se carga indicando las cuotas ya
  pagadas; solo se generan las que faltan.

### Consecuencias

- (+) El balance del mes es una suma simple de los movimientos con `fecha`
  en ese mes (`resumenDelMes()` en `src/lib/calculos.js`), sin lógica
  especial para tarjetas.
- (+) El total de un resumen es un `GROUP BY (cuenta_id, resumen)`
  (`resumenes_tarjetas()` en `08_cuentas.sql`, `calcularResumenes()` en
  `cuentas.js`) y la deuda de la tarjeta incluye las cuotas futuras, que es
  lo que le resta al límite.
- (+) Cada cuota se puede mover de resumen por separado (por ejemplo, el
  "Plan Z" de Naranja, `NuevoMovimiento.jsx`).
- (−) Una compra en 12 cuotas son 12 filas, y editar "la compra" implica
  varias filas: el borrado de la compra entera usa
  `borrarDonde('movimientos', { compra_id })` (`useStore.js`, línea 418);
  la edición, en cambio, es cuota por cuota.
- (−) La compra no existe como entidad: es un concepto derivado de
  `compra_id` (ver el modelo conceptual en `arquitectura.md`, sección 6).

---

## ADR-03: Lo pagado con cheque cuenta en la fecha de pago

**Fecha:** 2026-12-15 · **Estado:** Aceptada

### Contexto

Un cheque (sobre todo uno diferido) se entrega un día y se debita o se cobra
otro, a veces en otro mes. Si el gasto contara el día de la entrega, el
balance de ese mes mostraría plata que todavía no salió, y el saldo del
banco bajaría antes de tiempo. Además, el cheque puede no cobrarse nunca
(rechazado, anulado).

### Decisión

- Al cargar un gasto o ingreso con cheque se crea primero el **cheque**
  (`emitido` o `recibido`, estado `pendiente`) y después el movimiento atado
  por `cheque_id`, con `fecha = fecha_pago` del cheque y
  `fecha_compra` = día de entrega (`src/store/useStore.js`, líneas 322-338 y
  370-376).
- El movimiento cuenta para el **balance** en el mes de `fecha_pago`; para el
  **saldo** de la cuenta, recién cuando el cheque está `cobrado`
  (`saldos_cuentas()`: `CASE WHEN m.cheque_id IS NULL THEN m.fecha <= hoy
  ELSE q.estado = 'cobrado' END`, `supabase/10_plata_camiones.sql`, líneas
  61-62; `calcularSaldos()`, `src/lib/cuentas.js`, línea 206).
- Al cobrarlo o debitarlo, el movimiento pasa al día real (`cobrarCheque()`,
  `useStore.js`, línea 980); si se rechaza o se anula, el movimiento se borra
  y el cheque queda como constancia (`cerrarCheque()`, línea 1018); si se
  endosa, el ingreso queda.
- Mientras está pendiente, cambiar `fecha_pago` mueve también la fecha del
  movimiento (`guardarCheque()`, línea 951).

### Consecuencias

- (+) El balance y el saldo reflejan cuándo se mueve la plata de verdad.
- (+) `cheques_pendientes` (cheques emitidos sin debitar) se muestra aparte
  del saldo, para saber cuánto va a bajar la cuenta.
- (+) Borrar el cheque borra su movimiento por `ON DELETE CASCADE`
  (restricción `movimientos_cheque_fk`, `08_cuentas.sql`).
- (−) El ciclo de vida del cheque y el de su movimiento tienen que mantenerse
  sincronizados desde el cliente en dos escrituras (cheque y movimiento) que
  no forman una transacción (ver `arquitectura.md`, sección 7.4).
- (−) Una compra con tarjeta no puede ser con cheque y un gasto con cheque no
  puede quedar como gasto fijo (`NuevoMovimiento.jsx`; `guardarMovimiento`
  exige `!datos.cheque` para `repetir`).

---

## ADR-04: Un gasto repartido es un movimiento por área, unidos por `grupo_id`

**Fecha:** 2026-12-15 · **Estado:** Aceptada

### Contexto

Hay gastos compartidos entre la casa y el estudio (internet, luz, el
contador). Cada área tiene que mostrar solo su parte, con su propia
categoría, y el total de la familia no tiene que contar el gasto dos veces.
Las alternativas eran un movimiento con una tabla de "partes" o un
movimiento por área.

### Decisión

- Un gasto repartido se guarda como **un movimiento por área**, cada uno con
  su `area`, `categoria_id` y monto, y todos con el mismo `grupo_id`
  (columna agregada en `supabase/08_cuentas.sql`; `useStore.js`, línea 295).
- Los montos los calcula `repartir()` en centavos, con el resto en la última
  parte (ADR-01). La categoría de la otra área se sugiere con
  `categoriaEquivalente()` (misma `clave`, mismo nombre u "Otros"),
  `src/lib/cuentas.js`, líneas 164-177.
- Un gasto fijo puede tener un `reparto` (jsonb con `area`, `categoria_id`,
  `pct`); al pagarse, manual o automáticamente, genera un movimiento por área
  con un `grupo_id` nuevo (`pagarGastoFijo()`, `useStore.js`, línea 505;
  `cargar_fijos_vencidos_de()`, versión vigente en `11_integridad.sql`). Por
  eso el índice `movimientos_un_pago_por_periodo` incluye el área desde
  `08_cuentas.sql`.
- Solo se reparte entre la casa y el estudio: `OTRAS_AREAS` deja a los
  camiones afuera (`cuentas.js`, línea 337), por ADR-06.

### Consecuencias

- (+) Todos los cálculos por área (totales, desgloses, gráficos) funcionan
  sin saber que existe el reparto: cada fila es un movimiento común.
- (+) La FK compuesta de categoría (`01_esquema.sql`, líneas 186-187) sigue
  garantizando que cada parte tenga una categoría de su área.
- (−) Borrar o editar "el gasto entero" hay que hacerlo por `grupo_id`
  (`borrarMovimiento(mov, { todo: true })`, `useStore.js`, línea 420). La
  edición es parte por parte.
- (−) Si un gasto repartido además es con tarjeta en cuotas, las filas son
  áreas × cuotas, y comparten `grupo_id` y `compra_id`.

---

## ADR-05: La plata de los camiones mueve saldos pero no el balance

**Fecha:** 2026-12-16 · **Estado:** Aceptada

### Contexto

Lo que dejan los camiones (ingresos y gastos por viaje) llega de Mis Cargas y
ya suma en el balance del área (ADR-06). Pero esa plata termina en las
mismas cuentas de la familia: un flete se cobra por transferencia, en
efectivo o con un cheque a 45 días; un gasto del camión se paga con una
cuenta propia. Si eso se anotara como un ingreso o un gasto, el balance lo
contaría dos veces; si no se anotara, los saldos de las cuentas no
coincidirían con el banco.

### Decisión

- Lo que entra o sale de una cuenta por los camiones se anota como un
  **pase de un solo lado**, no como movimiento:
  `transferencias.tipo = 'cobro_camiones'` (solo `destino_id`) o
  `'pago_camiones'` (solo `origen_id`), con su restricción
  `transferencias_lados_check` (`supabase/10_plata_camiones.sql`, líneas
  12-29).
- Si es con cheque, se usa un **cheque `de_camiones`** sin movimiento atado,
  que mueve el saldo por sí mismo cuando se cobra o debita
  (`10_plata_camiones.sql`, líneas 31-36 y 69-72; `calcularSaldos()`,
  `src/lib/cuentas.js`, líneas 216-224).
- Cada anotación lleva `mes_camiones` (el mes de los viajes al que
  corresponde), porque un cheque de enero puede ser por los viajes de
  diciembre (`10_plata_camiones.sql`, líneas 83-89).
- La acción es `anotarPlataCamiones()` (`src/store/useStore.js`, línea 838),
  y el control "dejaron / entró / salió / falta anotar" es
  `plataDeCamiones()` (`cuentas.js`, líneas 424-449), que se muestra en
  `src/components/PlataCamiones.jsx`.

### Consecuencias

- (+) El balance del mes (`resumenDelMes()`) solo suma `movimientos`, así
  que los pases de los camiones nunca lo alteran; lo prueba
  `plata de los camiones: mueve saldos sin tocar el balance`
  (`src/lib/cuentas.test.js`, línea 158) y su espejo SQL
  `supabase/tests/plata_camiones_test.sql`.
- (+) Los saldos de las cuentas coinciden con el banco y la diferencia entre
  lo que dejaron los camiones y lo anotado queda a la vista como "falta".
- (−) Las transferencias dejan de tener siempre dos lados: `origen_id` y
  `destino_id` pasaron a admitir `NULL` y toda lógica que recorre pases tiene
  que contemplarlo.
- (−) Hay dos tipos de cheque con semántica distinta (con movimiento y
  `de_camiones` sin movimiento); la pantalla de cheques muestra textos
  distintos para cada uno (`src/pages/Cheques.jsx`).

---

## ADR-06: Los camiones solo se importan de Mis Cargas

**Fecha:** 2026-10-26 (integración) y 2026-12-15 (carga manual eliminada) ·
**Estado:** Aceptada

### Contexto

La empresa de camiones ya registra cada viaje, cada flete y cada gasto en
otro sistema, **Mis Cargas**. Cargar lo mismo a mano en esta app duplicaría
el trabajo y abriría la puerta a diferencias entre los dos sistemas. El token
de acceso a Mis Cargas es un secreto que no puede quedar en el navegador.

### Decisión

- Lo del área Camiones entra solo por la Edge Function
  `sincronizar-mis-cargas` (`supabase/functions/sincronizar-mis-cargas/index.ts`),
  con `origen = 'mis_cargas'` y una `ref_externa` estable
  (`mis_cargas:mov:<id>` con detalle, `mis_cargas:<mes>:<patente>` sin
  detalle, `mis_cargas:ajuste:<mes>:<patente>` para diferencias).
- La sincronización es un *upsert* por `UNIQUE (household_id, ref_externa)`
  (`supabase/01_esquema.sql`, líneas 179-185) y borra lo que dejó de venir
  en el rango pedido (`index.ts`, líneas 296-310).
- El token vive en `mis_cargas_conexion`, con RLS activado y **sin
  políticas**: el navegador solo puede escribirlo con
  `guardar_conexion_mis_cargas()` y consultar el estado con
  `estado_mis_cargas()`, que nunca devuelve el token
  (`supabase/04_mis_cargas.sql`). La función lo lee con la *service role*.
- En la interfaz, la carga manual solo ofrece Casa y Estudio
  (`AREAS_DE_CARGA`, `src/lib/areas.js`, línea 6), los ingresos solo el
  Estudio (`AREAS_CON_INGRESOS`, línea 10), el reparto excluye a Camiones
  (`OTRAS_AREAS`, `cuentas.js`, línea 337), la categoría `mis_cargas` no se
  ofrece y un movimiento importado se abre en solo lectura
  (`soloLectura`, `src/pages/NuevoMovimiento.jsx`, líneas 155 y 370).
- El contrato está escrito en `docs/mis-cargas/CONTRATO.md` y
  `docs/INTEGRACION_MIS_CARGAS.md`.

### Consecuencias

- (+) Una sola fuente de verdad para los camiones; sincronizar es idempotente
  y se puede repetir sin riesgo.
- (+) El token nunca viaja al cliente.
- (+) La función acepta las dos versiones del contrato (solo `patentes` o
  `movimientos` con detalle) y deja a la vista, como fila de ajuste, la
  diferencia entre el detalle y el saldo del dueño.
- (−) Dependencia operativa de Mis Cargas: si no responde, lo del mes no se
  actualiza (la función registra el fallo en `mis_cargas_sync`).
- (−) Los gastos fijos del área Camiones creados antes de esta decisión
  siguen existiendo y se pueden seguir pagando
  (`src/components/Pagos.jsx`, línea 166, conserva `camiones` si el gasto ya
  era de esa área), así que "nunca a mano" vale para lo nuevo.
- (−) La sincronización automática al abrir la app corre como mucho cada 3
  horas (`SYNC_AUTOMATICA_MS` en `useStore.js`).

---

## ADR-07: Una cuenta compartida con perfiles

**Fecha:** 2026-12-15 · **Estado:** Aceptada. Reemplaza en la práctica a la
entrada con `VITE_PERFILES`, que sigue soportada.

### Contexto

El hogar lo usan dos personas que quieren entrar sin recordar un email y que
cada movimiento diga quién lo cargó. La primera solución fue una cuenta de
Supabase por persona con emails internos inventados, listados en la variable
`VITE_PERFILES` (`src/lib/perfiles.js`; `src/pages/Entrar.jsx`, línea 159):
funcionaba, pero obligaba a crear y mantener varias cuentas y contraseñas
para una sola familia.

### Decisión

- La familia entra con **una sola cuenta** (un mail y una contraseña) y
  después elige **quién es** entre los **perfiles** de esa cuenta
  (`supabase/09_perfiles.sql`, tabla `perfiles` con `user_id` y `nombre`).
- El perfil elegido se recuerda por dispositivo en `localStorage`
  (`clavePerfil`, `leerPerfilElegido`, `src/store/useStore.js`, líneas
  18-28) y cada movimiento nuevo lleva `perfil_id` (`conPerfil()`, línea
  675; columna `movimientos.perfil_id`, `09_perfiles.sql`, línea 33).
- Si la cuenta tiene más de un perfil y no hay uno elegido, la app queda en
  `estado = 'elegir_perfil'` (`useStore.js`, línea 186;
  `src/pages/ElegirPerfil.jsx`). Si no tiene perfiles, funciona como antes.
- Para mostrar quién cargó algo se usa el perfil y, si no hay, el nombre del
  miembro (`quienCargo()`, al final de `useStore.js`).

### Consecuencias

- (+) Una sola credencial para administrar; agregar a alguien es agregar un
  nombre en Ajustes (`agregarPerfil()`).
- (+) Compatible hacia atrás: las cuentas sin perfiles y la entrada por
  `VITE_PERFILES` siguen funcionando.
- (−) El perfil **no es una identidad autenticada**: la base sabe qué cuenta
  cargó un movimiento (`creado_por = auth.uid()`, exigido por RLS en
  `supabase/02_rls.sql`, línea 56), pero el perfil lo declara el cliente.
  Sirve para atribuir, no para autorizar.
- (−) Un perfil con movimientos no se puede borrar (`borrarPerfil()`), para no
  perder la atribución.
- (−) En `09_perfiles.sql`, `movimientos.perfil_id` se creó referenciando
  solo `perfiles(id)`. `supabase/11_integridad.sql` lo lleva a la regla
  general (ADR-09) con `movimientos_perfil_fk (perfil_id, household_id)`, y
  agrega que el nombre sea único en el hogar y que la cuenta del perfil sea
  miembro del hogar (trigger `perfiles_validar`).

---

## ADR-08: Adaptador de datos intercambiable: demo o Supabase

**Fecha:** 2026-10-26 · **Estado:** Aceptada

### Contexto

La app se tenía que poder mostrar, probar y ajustar con la familia antes de
tener un proyecto de Supabase configurado, y cualquiera tiene que poder
abrirla sin cuenta para verla funcionando. Al mismo tiempo, las pantallas y
el store no deberían saber si los datos vienen de una base real.

### Decisión

- El store solo usa un objeto `db` con una interfaz fija: `sesion`,
  `alCambiarSesion`, `entrar`, `salir`, `listar`, `insertar`,
  `insertarVarios`, `actualizar`, `actualizarDonde`, `borrar`,
  `borrarDonde`, `rpc`, `funcion`, `subirArchivo`, `urlArchivo`,
  `bajarArchivo`, `borrarArchivos`, y la marca `demo`.
- `src/lib/db/index.js` elige la implementación al arrancar: con
  `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` usa `crearSupabase()`
  (`src/lib/db/supabase.js`); sin ellas, `crearDemo()`
  (`src/lib/db/demo.js`).
- La demo guarda las tablas en `localStorage` (clave
  `cuentas-familia-demo-v12`) a partir de `semilla.js`, y **reproduce lo que
  en Supabase hace la base**: defaults (`completar()`), validaciones y sus
  mensajes (`validar()`), `ON DELETE CASCADE / SET NULL` (`borrar()`), las
  RPC `saldos_cuentas`, `resumenes_tarjetas`, `cargar_fijos_vencidos`,
  `estado_mis_cargas` y la Edge Function de Mis Cargas con datos inventados.
  Para las RPC usa las mismas funciones puras de `src/lib/cuentas.js`.

### Consecuencias

- (+) La app completa corre sin backend; también sirve para pruebas
  manuales y para mostrar el trabajo.
- (+) Las reglas de dominio no dependen de la persistencia (regla de
  dependencias, `arquitectura.md`, sección 2).
- (−) Hay que mantener la demo al día con el esquema: cada regla nueva de la
  base tiene que tener su imitación en `demo.js`. Hay diferencias menores,
  por ejemplo la demo no distingue el área al evitar pagar dos veces un
  período de un gasto fijo repartido (`demo.js`, línea 304), y la base sí
  (índice `movimientos_un_pago_por_periodo`, `08_cuentas.sql`).
- (−) La demo no reproduce la RLS (hay un solo hogar) ni la paginación de
  PostgREST.

---

## ADR-09: Aislamiento por hogar con RLS y claves compuestas

**Fecha:** 2026-10-26 · **Estado:** Aceptada

### Contexto

El navegador habla directamente con la base a través de PostgREST con la
clave anónima: cualquier usuario autenticado puede mandar consultas
arbitrarias. Si la app llega a tener más de un hogar, uno no puede ver ni
modificar los datos de otro, ni siquiera armando un pedido a mano. Las
políticas por filas cubren lo que se lee y escribe en cada tabla, pero no
impiden que una fila propia **apunte** a una fila de otro hogar (por ejemplo,
un movimiento propio con la categoría de otra familia).

### Decisión

- **Toda tabla con datos tiene `household_id`**, con
  `DEFAULT public.mi_hogar()` para que el cliente no tenga que mandarlo
  (`supabase/01_esquema.sql`, líneas 14 y 42-48).
- **RLS activada en todas las tablas** con una regla única:
  `USING / WITH CHECK (public.es_miembro(household_id))`
  (`supabase/02_rls.sql`, y el mismo bloque repetido en `04_mis_cargas.sql`,
  `06_mejoras.sql`, `08_cuentas.sql` y `09_perfiles.sql`). En `movimientos`, además, el alta exige
  `creado_por = auth.uid()` (`02_rls.sql`, línea 56). Hogares y miembros
  solo se leen desde la app; se crean desde el SQL Editor
  (`05_crear_hogar.sql`).
- `mi_hogar()` y `es_miembro()` son `SECURITY DEFINER` para que las
  políticas consulten `household_members` sin recursión
  (`01_esquema.sql`, líneas 40-59). Una persona pertenece a un solo hogar
  (`household_members_un_hogar_por_usuario`).
- **Claves compuestas**: cada tabla referenciable declara
  `UNIQUE (id, household_id)` y las FK son `(x_id, household_id)`, de modo
  que la base rechaza una referencia a otro hogar. La de categorías incluye
  área y tipo: `FOREIGN KEY (categoria_id, household_id, area, tipo)`
  (`01_esquema.sql`, líneas 99-104 y 186-195; en `08_cuentas.sql`, las FK de
  cuentas, cheques, transferencias, `movimientos_cuenta_fk` y
  `movimientos_cheque_fk`).
- Las funciones de cálculo (`saldos_cuentas`, `resumenes_tarjetas`) corren
  con los permisos de quien llama, así la RLS también las filtra
  (comentario sobre `saldos_cuentas()` en `08_cuentas.sql`). Las que tienen que cruzar hogares
  (`cargar_fijos_vencidos_de`, `_todos`) están revocadas para
  `authenticated` y solo las ejecuta la *service role* o el cron.
- Los archivos de Storage van en `{household_id}/{movimiento_id}/…` y sus
  políticas de `storage.objects` usan `es_miembro_de_ruta()`
  (`06_mejoras.sql`).

### Consecuencias

- (+) El aislamiento no depende del código del cliente. Lo prueban
  `supabase/tests/rls_test.sql` y las comprobaciones "B no ve…" de
  `cuentas_test.sql` (líneas 129-133).
- (+) La integridad entre hogares está en la base, aunque una política
  estuviera mal escrita.
- (−) Las claves compuestas hacen las FK más largas y obligan a `ON DELETE
  SET NULL (columna)` de Postgres 15+ para no anular también `household_id`
  (`01_esquema.sql`, líneas 188-191).
- (−) La regla se aplicó tarde en tres columnas: `movimientos.perfil_id`
  (`09_perfiles.sql`, línea 33), `por_cobrar.movimiento_id` y
  `comprobantes.movimiento_id` (`06_mejoras.sql`) nacieron referenciando solo
  el `id`. `supabase/11_integridad.sql` (sección 1) suelta esas FK simples y
  las reemplaza por compuestas (`movimientos_perfil_fk`,
  `por_cobrar_movimiento_fk`, `comprobantes_movimiento_fk`), así que en una
  base con los scripts 01 a 11 corridos no quedan excepciones. Una base que
  no corrió el 11 sigue con esas tres referencias simples; la RLS igual
  impide leer o escribir datos de otro hogar.

---

## ADR-10: Feature flags para lo que no pidieron

**Fecha:** 2026-12-15 · **Estado:** Aceptada

### Contexto

Durante el desarrollo se construyeron funciones que la familia no había
pedido (en el SQL aparecen como "Regalo 2", "Regalo 3" y "Regalo 4"):
control del monotributo, gastos deducibles, resumen anual, ajuste por
inflación, plata por cobrar, comprobantes adjuntos y carpeta para el
contador. Al probar la app con la familia, tanta opción confundía. Borrarlas
significaba perder trabajo probado; dejarlas visibles, complicar el uso.

### Decisión

- Un único módulo, `src/lib/funciones.js`, declara `FUNCIONES` con un
  booleano por función. Hoy están todas en `false`: `monotributo`,
  `deducibles`, `resumenAnual`, `inflacion`, `porCobrar`, `comprobantes`,
  `carpetaContador`.
- Un flag apagado quita la ruta (`src/App.jsx`, líneas 91-95), el enlace del
  menú (`src/components/Marco.jsx`, líneas 36-39), los campos de los
  formularios (`NuevoMovimiento.jsx`, líneas 716 y 754) y las cargas de datos
  del store (`useStore.js`, líneas 139, 187-188, 212, 410, 433, 620, 1072).
- El esquema, las tablas y las pruebas de esas funciones se mantienen.

### Consecuencias

- (+) La app muestra solo lo que la familia usa, sin perder código.
- (+) Encender una función es un cambio de una línea y un nuevo despliegue.
- (−) Son flags **de compilación**: no se pueden prender por hogar ni sin
  desplegar.
- (−) El código escondido sigue teniendo que compilar y mantenerse al día con
  los cambios del resto (por ejemplo, la Edge Function sigue guardando
  `por_cobrar` aunque la pantalla esté apagada).

---

## ADR-11: Los saldos los calcula la base, con un espejo en JavaScript

**Fecha:** 2026-12-15 · **Estado:** Aceptada

### Contexto

El saldo de una cuenta depende de todos sus movimientos, pases y cheques
desde la fecha inicial. Calcularlo en el cliente obligaría a bajar todo el
historial (PostgREST pagina de a 1000 filas, `src/lib/db/supabase.js`, línea
5), cuando el store solo tiene en memoria dos meses de movimientos. Pero el
modo demostración no tiene base, y las reglas de saldo tienen que ser las
mismas en los dos modos.

### Decisión

- En Supabase, el saldo lo calcula la función SQL `saldos_cuentas()`
  (versión vigente en `supabase/10_plata_camiones.sql`, líneas 39-78) y los
  totales por resumen `resumenes_tarjetas()` (`08_cuentas.sql`).
  El store los pide con `cargarSaldos()` después de cada cambio
  (`useStore.js`, línea 720).
- La misma regla está escrita en JavaScript en `calcularSaldos()` y
  `calcularResumenes()` (`src/lib/cuentas.js`, líneas 193-248), que la demo
  usa para responder esas mismas RPC (`demo.js`, líneas 289-295).
- Las dos versiones se prueban con **el mismo caso**:
  `src/lib/cuentas.test.js` (línea 75) y `supabase/tests/cuentas_test.sql`
  (líneas 75-82) esperan los mismos saldos (banco 1.140.000, efectivo 60.000,
  dólares 1.000, deuda de tarjeta 120.000).

### Consecuencias

- (+) Con Supabase, el saldo es correcto con cualquier volumen de datos y
  respeta la RLS.
- (+) La regla de negocio queda escrita dos veces pero verificada con el
  mismo caso.
- (−) Duplicación: un cambio en la regla se tiene que hacer en los dos
  lugares y en las dos pruebas. Los comentarios de `cuentas.js` (líneas 2-3
  y 190) todavía remiten a `08_cuentas.sql`, aunque la versión vigente de
  `saldos_cuentas()` es la de `10_plata_camiones.sql`.
- (−) La equivalencia se comprueba con casos iguales, no con una prueba que
  compare automáticamente las dos implementaciones.

---

## ADR-12: La contraseña la eligen ellos, desde una invitación por mail

**Fecha:** 2026-12-18 · **Estado:** Aceptada.

### Contexto

Las cuentas se creaban a mano en Supabase (Add user, con mail y contraseña) y
la contraseña se les pasaba. Así quien administra la app conoce el acceso de
la familia, y si se la olvidaban tenían que pedírsela a esa misma persona.
Abrir el registro público no es opción: la clave anónima de Supabase va en
la app, así que cualquiera podría crearse una cuenta en el proyecto (no vería
datos ajenos, por RLS, pero usaría el proyecto).

### Decisión

- El registro sigue cerrado ("Allow new users to sign up" apagado). Quien
  administra **invita** el mail desde Supabase; la invitación crea el
  usuario. En el código de Supabase Auth, ese corte solo frena el registro
  público, no la invitación ni la recuperación.
- El link del mail vuelve a la app con `#…&type=invite` o `type=recovery`.
  `leerEnlace()` (`src/lib/enlace.js`) lo lee antes de crear el cliente de
  Supabase, que abre la sesión solo y borra el `#`
  (`crearSupabase()`, `src/lib/db/supabase.js`).
- Con sesión abierta desde un link, la app queda en
  `estado = 'elegir_contrasena'` (`iniciar()`, `src/store/useStore.js`) y
  muestra `src/pages/ElegirContrasena.jsx`, que guarda con
  `auth.updateUser({ password })`. La marca se guarda por dispositivo
  (`guardarFaltaContrasena()`) por si recargan antes de elegirla.
- "¿Te olvidaste la contraseña?" en la entrada manda el mail con
  `auth.resetPasswordForEmail()` y siempre responde lo mismo, haya o no una
  cuenta con ese mail. Un link vencido o ya usado se avisa en la pantalla
  de entrada.

### Consecuencias

- (+) Nadie más que la familia conoce su contraseña, y se la pueden cambiar
  solos.
- (+) El registro sigue cerrado: no cambia la superficie de ataque.
- (−) Hace falta un SMTP propio: el correo incluido en Supabase solo manda a
  los miembros del equipo del proyecto (`docs/PUESTA_EN_MARCHA.md`, "Que
  elijan su propia contraseña").
- (−) Quien administra sigue sabiendo el mail de la cuenta: hace falta para
  invitarla y sumarla al hogar (`supabase/05_crear_hogar.sql`).
- La entrada con `VITE_PERFILES` usa mails internos que no existen, así que
  ahí no hay recuperación por mail: sigue como estaba.

## ADR-13: Cada hogar elige su rubro

**Fecha:** 2026-12-19 · **Estado:** Aceptada.

### Contexto

Un hogar nuevo no es un estudio ni tiene camiones: es una peluquería. Las
tres áreas (`estudio`, `camiones`, `casa`) están en las reglas de la base
(CHECK en categorías, movimientos y gastos fijos) y en muchas pantallas.
Lo que cambie para ese hogar no puede cambiarle nada a los otros.

### Decisión

- Las claves internas de las áreas no cambian: el negocio sigue siendo
  `estudio` en la base. Lo que cambia es cómo se muestra.
- `configuracion` suma `nombre_negocio` (vacío = "Estudio") y
  `usa_camiones` (por defecto true) en `supabase/13_rubro.sql`. Como son de
  `configuracion`, cada hogar ve solo los suyos (RLS).
- Al abrir la app, `aplicarRubro()` (`src/lib/areas.js`) ajusta
  `AREA.estudio.nombre` y la lista `AREAS` con la configuración del hogar,
  antes de mostrar nada; al salir vuelve a lo de siempre. Las pantallas leen
  `AREAS`, `usaCamiones()` y `negocio()` ("la peluquería", "del estudio") en
  vez de nombres fijos.
- Sin camiones no se muestran Camiones, Mis Cargas (ni en Ajustes ni en la
  guía) ni se consulta la sincronización.
- Las categorías del rubro se cambian con un script por hogar
  (`supabase/rubros/`), que renombra manteniendo la clave (así volver a
  sembrar no las duplica) y esconde las que no van.

### Consecuencias

- (+) Un hogar sin cambios queda exactamente como antes.
- (+) Un rubro nuevo es un script en `supabase/rubros/`, sin tocar código.
- (−) El nombre y los camiones se configuran desde Supabase, no desde la app.
- (−) El artículo del negocio sale del nombre (termina en "a" → femenino).

## ADR-14: Un área extra, solo de gastos

**Fecha:** 2026-12-19 · **Estado:** Aceptada.

### Contexto

El hogar de la peluquería quiere llevar aparte los gastos de un departamento.
No alcanza con renombrar un área: es una cuarta.

### Decisión

- Una sola área nueva, genérica, con clave `extra`. Las reglas de la base
  (categorías, movimientos y gastos fijos) la aceptan, y sus categorías solo
  pueden ser de gastos (`supabase/14_area_extra.sql`). Sueldos y plata por
  cobrar quedan con sus áreas de siempre.
- Se prende por hogar poniéndole nombre en `configuracion.nombre_area_extra`;
  vacío = apagada. `aplicarRubro()` la suma a `AREAS` y a `AREAS_DE_CARGA`.
- Se reparte con las demás áreas de carga (`otrasAreas()`,
  `src/lib/cuentas.js`). `areasEnLista()` da el orden de listas y filtros
  y `conArticulo()` arma las frases ("del departamento").

### Consecuencias

- (+) Los hogares que no la prenden quedan exactamente como antes.
- (−) Es una sola: un hogar que quiera dos lugares más necesitaría otra.
- (−) Apagarla no borra lo cargado ahí: sigue sumando en el total del mes,
  pero deja de verse su área.

## ADR-15: Pagar en partes

**Fecha:** 2026-12-19 · **Estado:** Aceptada.

### Contexto

Un gasto se paga a veces con varios medios: una parte por transferencia, otra
con cheque y el resto con tarjeta. Cada movimiento tenía un solo medio.

### Decisión

- Se guarda un movimiento por medio, cada uno como un gasto común (con su
  cuenta, su cheque o sus cuotas), y todos comparten `pago_id`
  (`supabase/15_pago_en_partes.sql`). Así saldos, cheques y resúmenes de
  tarjeta no cambian. Se puede combinar con el reparto entre áreas.
- `guardarEnPartes()` (`src/store/useStore.js`) llama a `guardarMovimiento()`
  por parte; si una falla, borra las anteriores. `montosDelPago()`
  (`src/lib/cuentas.js`) controla que sumen el total; una parte puede quedar
  vacía y se completa con lo que falta.
- En las listas hay un renglón por parte ("pagado en partes"), no uno solo:
  la parte de tarjeta o de cheque cuenta en otro mes, y juntarlas rompería
  los totales de cada mes. La ficha muestra todas las partes y el total, y
  deja borrar el gasto entero.
- Solo para gastos nuevos en pesos, sin "repetir todos los meses".

### Consecuencias

- (+) Nada de lo que ya calculaba saldos o resúmenes tuvo que cambiar.
- (−) Corregir una parte se hace parte por parte.

## ADR-16: La app se actualiza sola

**Fecha:** 2026-12-19 · **Estado:** Aceptada.

### Contexto

El service worker guarda la app en el teléfono. La versión nueva se bajaba,
pero quedaba "esperando" hasta que se cerraran todas las pestañas, cosa que
en una app instalada casi nunca pasa: seguían viendo la vieja hasta borrar
la caché a mano.

### Decisión

- Workbox con `skipWaiting`, `clientsClaim` y `cleanupOutdatedCaches`
  (`vite.config.js`): la versión nueva se activa apenas se baja y se borra
  la caché de la anterior.
- El registro lo hace la app (`src/lib/actualizacion.js`): busca versión
  nueva al abrir y cada vez que la app vuelve a primer plano (en el iPhone
  no se recarga sola), y cuando la nueva toma el control recarga la página.
- No recarga en medio de una carga: en `/nuevo`, en la ficha o edición de
  un movimiento o con una hoja abierta, espera a que salgan de ahí.
- `sw.js`, `index.html` y el manifiesto van con `Cache-Control: no-cache`
  (`vercel.json`), para que el navegador siempre pregunte si cambiaron.

### Consecuencias

- (+) Nadie tiene que borrar la caché: abren la app y ven lo último.
- (−) Quien tenga instalada la versión anterior la ve una vez más: esa
  versión no sabía recargarse sola, así que el cambio llega la vez siguiente
  que abren la app.

