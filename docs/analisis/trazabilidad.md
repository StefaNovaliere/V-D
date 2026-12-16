# Matriz de trazabilidad

Une cada requerimiento de la [ERS](ERS.md) con su caso de uso, dónde está implementado y cómo se verifica.

## Tipos de verificación

| Sigla | Tipo de verificación | Dónde está |
|---|---|---|
| **U** | Test unitario automático | `src/lib/*.test.js` (`npm test`) |
| **BD** | Test de base de datos automático | `supabase/tests/*.sql` |
| **E2E** | Recorrido automatizado en el navegador (Playwright) | Hecho durante el desarrollo; **todavía no está en el repositorio** (ver [CALIDAD.md](../CALIDAD.md), plan, punto 6) |
| **M** | Verificación manual | Revisión en la app |

Un requerimiento cubierto **solo** por E2E o por M es un punto débil: no hay una prueba que se pueda volver a correr desde el repositorio.

## Requerimientos funcionales

| RF | Caso de uso | Implementación | Verificación |
|---|---|---|---|
| RF-01 Entrar con cuenta compartida | CU-01 | `pages/Entrar.jsx`; `lib/db/supabase.js` (`signInWithPassword`); store `entrar` | M |
| RF-02 Perfil por dispositivo y en cada movimiento | CU-01 | `pages/ElegirPerfil.jsx`; store `elegirPerfil`, `conPerfil`; columna `movimientos.perfil_id` (`09_perfiles.sql`) | U `perfiles de entrada: nombre y email interno`; E2E |
| RF-03 Administrar perfiles | CU-01 | `pages/Ajustes.jsx`; store `agregarPerfil`, `borrarPerfil` | E2E |
| RF-04 Mismos datos para los dos | CU-01 | Hogar compartido: `household_members`, `mi_hogar()` (`01_esquema.sql`) | BD `rls_test.sql` |
| RF-05 Registrar gasto | CU-02 | `pages/NuevoMovimiento.jsx`; store `guardarMovimiento` | U `resumen del mes por área y para la familia`; E2E |
| RF-06 Ingresos solo en el Estudio | CU-03 | `NuevoMovimiento.jsx` (área fija en Estudio); categorías de ingreso (`03_datos_iniciales.sql`) | E2E |
| RF-07 Gasto nuevo en Casa/Efectivo | CU-02 | `NuevoMovimiento.jsx` (valores iniciales) | E2E |
| RF-08 Buscar y filtrar, también en otros meses | CU-11 | `pages/Movimientos.jsx`; store `consultarMovimientos` | E2E |
| RF-09 Editar y borrar | CU-11 | `NuevoMovimiento.jsx` (ruta `/movimiento/:id`); store `guardarMovimiento`, `borrarMovimiento` | E2E |
| RF-10 Categorías | CU-02 | `pages/Categorias.jsx`; `components/Medios.jsx` (`SelectCategoria`); store `crearCategoria` | E2E |
| RF-11 Repartir entre áreas | CU-16 | `components/Medios.jsx` (`Reparto`); `lib/cuentas.js` (`partesDeReparto`, `repartoValido`, `categoriaEquivalente`) | U `repartir un gasto entre áreas` |
| RF-12 Formato argentino de montos | CU-02 | `lib/formato.js` (`plata`, `leerMonto`, `formatearEntrada`) | U `plata con formato argentino`, `entrada de montos…`, `el punto como decimal no multiplica el monto`, `escribir el punto de miles a mano no achica el monto` |
| RF-13 Cuotas en su resumen | CU-04 | `lib/cuentas.js` (`resumenDe`, `planDeCuotas`, `vencimientoDeResumen`); SQL `resumen_de()` | U `en qué resumen cae una compra con tarjeta`, `las cuotas suman exactamente el total`; BD `cuentas_test.sql` |
| RF-14 Límite y disponible | CU-04 | `lib/cuentas.js` (`estadoTarjeta`); `pages/Cuentas.jsx`, `pages/Cuenta.jsx` | U `saldos de cuentas…`; BD `cuentas_test.sql` |
| RF-15 Plan Z | CU-04 | `NuevoMovimiento.jsx` (solo en tarjetas Naranja) | E2E |
| RF-16 Pagar resumen total o parcial | CU-05 | `components/Cuentas.jsx` (`HojaPagarTarjeta`); store `pagarTarjeta`; `lib/cuentas.js` (`compromisos`: parte vencida) | U `saldos de cuentas…`; BD `cuentas_test.sql` |
| RF-17 Cuotas que ya venían pagando | CU-04 | `planDeCuotas({ pagadas })` | U `las cuotas suman exactamente el total` |
| RF-18 Cheque dado | CU-06 | `NuevoMovimiento.jsx`; store `guardarMovimiento` (cheque + movimiento), `cobrarCheque` | U `saldos de cuentas, tarjetas y cheques`; BD `cuentas_test.sql` |
| RF-19 Cheque recibido y sus estados | CU-07 | `pages/Cheques.jsx`; store `cobrarCheque`, `reabrirCheque`, `cerrarCheque` | U `saldos de cuentas, tarjetas y cheques`; E2E |
| RF-20 Cheques pendientes | CU-06, CU-07 | `pages/Cheques.jsx`; `lib/cuentas.js` (`compromisos`) | E2E |
| RF-21 Cuentas de banco | CU-08 | `components/Cuentas.jsx`; store `guardarCuenta` | E2E |
| RF-22 Siempre un Efectivo | — | store `cargarTodo` (lo crea si falta); `components/Cuentas.jsx` (no deja borrarlo ni desactivarlo) | E2E |
| RF-23 Saldos y descubierto | CU-08 | `lib/cuentas.js` (`calcularSaldos`, `notaDeNegativo`); SQL `saldos_cuentas()` | U `saldos de cuentas…`; BD `cuentas_test.sql`; comparación app/base con los datos de prueba |
| RF-24 Pases y corregir saldo | CU-08 | store `guardarTransferencia`, `corregirSaldo` | U `saldos de cuentas…`; BD `cuentas_test.sql` |
| RF-25 Dólares | CU-03, CU-08 | `NuevoMovimiento.jsx` (cotización); `calcularSaldos` (moneda de la cuenta) | U `plata en dólares` |
| RF-26 Gastos fijos | CU-09 | `components/Pagos.jsx`; store `guardarGastoFijo`, `pagarGastoFijo`; `lib/calculos.js` (`proximosVencimientos`) | U `vencimientos ordenados y siguiente período`, `un vencimiento del 31 vuelve al 31 después de un mes corto`; BD `mejoras_test.sql` |
| RF-27 Fijos automáticos | CU-14 | SQL `cargar_fijos_vencidos_*` (`06_mejoras.sql`, `08_cuentas.sql`); cron (`07_cron.sql`) | BD `mejoras_test.sql` |
| RF-28 Vencimientos unificados | CU-09 | `pages/Vencimientos.jsx`; `lib/cuentas.js` (`compromisos`, `mezclarVencimientos`) | U `saldos de cuentas…` (compromisos); E2E |
| RF-29 Avisos al celular | CU-15 | `supabase/functions/recordatorios-diarios`; `public/sw-push.js`; `lib/avisos.js` | M |
| RF-30 Sueldos y aguinaldo | CU-09 | `pages/Sueldos.jsx`; `lib/calculos.js` (aguinaldo sugerido) | U `aguinaldo sugerido: mitad del mejor sueldo del semestre` |
| RF-31 Balance del mes | CU-10 | `pages/Resumen.jsx`; `lib/calculos.js` (`resumenDelMes`) | U `resumen del mes por área y para la familia` |
| RF-32 Detalle al tocar | CU-10 | `Resumen.jsx` (enlaces a `/movimientos?tipo=…`) | E2E |
| RF-33 Por área y categoría | CU-10 | `pages/Area.jsx`; `lib/calculos.js` (desglose) | U `el desglose junta lo que sobra en una última fila` |
| RF-34 Proyección de fin de mes | CU-10 | `Resumen.jsx` (`Proyeccion`); `lib/calculos.js` | U `proyección de fin de mes con vencimientos y cobros` |
| RF-35 Importar de Mis Cargas | CU-12 | `supabase/functions/sincronizar-mis-cargas`; store `sincronizarMisCargas`, `sincronizarSiHaceFalta` | U `el detalle de Mis Cargas se lista movimiento por movimiento`, `las listas juntan lo de Mis Cargas en una fila por mes`; arnés de la función (**no está en el repositorio**) |
| RF-36 Resultado por camión | CU-10 | `pages/Area.jsx` (`PorCamion`); `lib/calculos.js` (`ingresoPorPatente`) | U `ingreso de Mis Cargas por patente…` |
| RF-37 Dónde quedó la plata de los camiones | CU-13 | `components/PlataCamiones.jsx`; store `anotarPlataCamiones`, `editarPlataCamiones`; `lib/cuentas.js` (`plataDeCamiones`, `mesDeAnotacion`) | U `plata de los camiones: mueve saldos sin tocar el balance`; BD `plata_camiones_test.sql`; E2E |
| RF-38 Primeros pasos | — | `pages/PrimerosPasos.jsx`; `lib/guia.js` | E2E |
| RF-39 Modo demostración | — | `lib/db/demo.js`, `lib/db/semilla.js` | E2E (todas las pruebas de navegador corren sobre él) |

## Requerimientos no funcionales

| RNF | Verificación |
|---|---|
| RNF-01 Lenguaje del cliente | M (revisión de UX con un agente); falta la revisión con los clientes |
| RNF-02 Accesibilidad | axe-core WCAG 2.1 AA en 9 pantallas; Lighthouse accesibilidad 100 |
| RNF-03 Instalable sin tiendas | M; falta probar en iPhone |
| RNF-04 Rendimiento | Lighthouse móvil: rendimiento 96, LCP 2,3 s, CLS 0 |
| RNF-05 Exactitud | U `sumas exactas en centavos`, `las cuotas suman exactamente el total`; comparación de saldos app/base |
| RNF-06 Aislamiento por hogar | BD `rls_test.sql` |
| RNF-07 Sin secretos expuestos | M (revisión del repositorio con grep) |
| RNF-08 Sin operaciones a medias | M; **sin test** |
| RNF-09 Uso simultáneo | M |
| RNF-10 Mantenibilidad | ESLint; cobertura 93,7 % de líneas en `src/lib` |
| RNF-11 Formato local | U `fechas de calendario sin corrimiento de un día`, `plata con formato argentino` |

## Lo que muestra la matriz

- **Bien cubierto:** la lógica de plata (RF-11 a RF-14, RF-16, RF-17, RF-23 a RF-25, RF-30, RF-31, RF-33, RF-34, RF-37). Todos estos tienen tests unitarios y, varios, también de base.
- **Cubierto solo por E2E fuera del repositorio:** RF-03, RF-06 a RF-10, RF-15, RF-20 a RF-22, RF-32, RF-38 y RF-39. Pasar esos recorridos a `tests/e2e` cerraría la brecha más grande.
- **Solo manual:** RF-01, RF-29, RNF-08 y RNF-09.
