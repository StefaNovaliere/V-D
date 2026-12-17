# Especificación de Requerimientos de Software (ERS)

**Sistema:** Cuentas de la familia
**Versión del documento:** 1.0 — 16/12/2026
**Autor:** Stefano Novaliere
**Clientes:** una abogada con estudio propio y su pareja, transportista (sin nombres, por privacidad)
**Estructura:** basada en ISO/IEC/IEEE 29148:2018, la sucesora de IEEE 830, adaptada al tamaño del proyecto.

## 1. Introducción

### 1.1 Propósito

Este documento define qué tiene que hacer el sistema y con qué calidad, a partir de:

- la reunión de relevamiento con los clientes;
- el presupuesto aprobado;
- las consultas posteriores por WhatsApp.

Es la base de:

- los [casos de uso](casos-de-uso.md);
- la [matriz de trazabilidad](trazabilidad.md);
- la prueba de aceptación.

### 1.2 Alcance

Es una aplicación web instalable en el celular (PWA). Con ella la familia lleva en un solo lugar la plata de tres áreas:

- el **estudio** jurídico de la clienta, con ingresos y egresos;
- la **casa**, que solo tiene gastos;
- los **camiones** de su pareja, que no se cargan a mano: los trae el sistema Mis Cargas.

El objetivo, en palabras de la clienta: *"a fin de mes […] el número, sentarte en el número y decir, a ver, entró esto, ¿en qué se me fue esto? ¿Cuánto me quedó?"*.

### 1.3 Definiciones

| Término | Significado |
|---|---|
| Área | Casa, Estudio o Camiones. Cada movimiento pertenece a una |
| Movimiento | Un ingreso o un gasto, con monto, fecha, categoría y medio de pago |
| Medio de pago | Cuenta de efectivo, cuenta de banco, tarjeta de crédito o cheque |
| Resumen | El estado de cuenta mensual de una tarjeta, identificado por su mes de vencimiento (aaaa-mm) |
| Plan Z | Plan de Tarjeta Naranja: la compra se anota en 3 cuotas sin interés, que se pueden pagar en 1, 2 o 3 |
| Gasto fijo | Un gasto que se repite con una frecuencia (mensual, anual…) y tiene vencimiento |
| Reparto | Dividir un gasto entre dos o más áreas (por ejemplo, internet mitad casa y mitad estudio) |
| Pase | Movimiento de plata entre cuentas propias (extracción, depósito, compra de dólares), que no es ingreso ni gasto |
| Perfil | Nombre de quien usa la cuenta compartida (cada integrante de la pareja), para saber quién cargó cada cosa |
| Mis Cargas | Sistema externo donde el dueño de los camiones registra viajes y gastos de cada camión |
| Hogar | El grupo familiar dueño de los datos. Cada hogar ve solo lo suyo |

### 1.4 Fuentes

| Id | Fuente |
|---|---|
| F1 | Reunión de relevamiento (audio transcripto) |
| F2 | Presupuesto aprobado: 81 h, seña del 25 % pagada |
| F3 | Respuestas de la clienta por WhatsApp sobre la plata de los camiones |
| F4 | Decisiones tomadas con el desarrollador durante la construcción |

## 2. Descripción general

### 2.1 Perspectiva del producto

Es un sistema nuevo: la familia no tenía nada (*"nosotros no tenemos nada"*). Antes habían intentado llevarlo en Excel, sin éxito.

Se integra con **Mis Cargas**, de donde recibe por API los fletes y los gastos de cada camión.

### 2.2 Usuarios

| Usuario | Características | Uso principal |
|---|---|---|
| La clienta | Abogada. No le resulta cómoda la matemática ni las planillas; usa el celular y la computadora del estudio | Estudio y casa, cheques, cierre del mes |
| Su pareja | Dueño de los camiones; ya usa Mis Cargas | Gastos de la casa sobre la marcha (*"si vos estás echando combustible"*), dónde quedó la plata de los camiones |

Los dos manejan la plata en conjunto (*"nosotros manejamos de forma conjunta"*), con una cuenta bancaria compartida.

### 2.3 Restricciones

- **R1.** Mismo stack que Mis Cargas: React y Supabase.
- **R2.** No requiere tiendas de aplicaciones. Se instala como acceso directo en Android y en iPhone (F1: Mis Cargas está hecha para Android, *"no para iOS"*).
- **R3.** Servicios en plan gratuito: Supabase y Vercel.
- **R4.** El presupuesto aprobado es de 81 horas.
- **R5.** Empiezan de cero en enero (*"queremos arrancar en enero de cero"*).

### 2.4 Fuera de alcance

Acordado con los clientes:

- **Gráficos.** *"Sí, gráfico, eso no"*. Lo que quieren son los números.
- **Topes y metas de gasto.** *"Ahora mi meta por ahora tampoco. Es una vez que nos acomodemos"*.
- **Carga manual de los viajes y gastos de los camiones.** Eso vive en Mis Cargas, incluidos el service, el seguro y los arreglos (F4).
- **Aplicación nativa de tienda.**

Funciones construidas como extra, que quedan escondidas hasta que las pidan (`src/lib/funciones.js`):

- control del tope del monotributo;
- gastos deducibles de Ganancias;
- resumen anual;
- ajuste por inflación;
- plata por cobrar;
- comprobantes adjuntos;
- carpeta para el contador.

### 2.5 Supuestos y dependencias

- **S1.** Mis Cargas expone el endpoint `ingreso-mensual` con el contrato de `docs/INTEGRACION_MIS_CARGAS.md`.
- **S2.** Los datos de cierre y de vencimiento de cada tarjeta los cargan los usuarios.
- **S3.** Hay conexión a internet para guardar. La app abre desde la pantalla de inicio.

## 3. Requerimientos funcionales

Prioridad según MoSCoW:

- **M** (*must*): imprescindible.
- **S** (*should*): importante.
- **C** (*could*): deseable.

La columna "Fuente" remite a §1.4. Los casos de uso están en [casos-de-uso.md](casos-de-uso.md).

### 3.1 Acceso y usuarios

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-01 | El sistema debe permitir entrar con un mail y una contraseña compartidos por la familia | M | F1 *"uno solo que podemos manejar los dos"* |
| RF-02 | Al entrar en un dispositivo, el sistema debe pedir quién lo usa (perfil) y registrar ese perfil en cada movimiento que se cargue | M | F1 *"que tengamos como el usuario decir, lo cargué yo"* |
| RF-03 | El sistema debe permitir agregar y quitar perfiles. No debe dejar quitar uno que ya cargó movimientos | S | F4 |
| RF-04 | Los dos usuarios deben ver y modificar los mismos datos | M | F1 |

### 3.2 Movimientos

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-05 | El sistema debe permitir registrar un gasto con área (Casa o Estudio), categoría, monto, fecha, medio de pago y nota | M | F1 |
| RF-06 | Debe permitir registrar ingresos solo en el Estudio. La Casa no tiene ingresos y los de Camiones llegan de Mis Cargas | M | F1 *"la casa en sí no tiene ingresos"*; F4 |
| RF-07 | Todo gasto nuevo debe proponer Casa y Efectivo, por ser lo más frecuente | S | F4 |
| RF-08 | Debe permitir buscar movimientos por texto, en el mes o en los meses anteriores, y filtrarlos por tipo, área, categoría y perfil | M | F1 (boceto: "buscar") |
| RF-09 | Debe permitir editar y borrar cualquier movimiento | M | F1 (boceto: "editar") |
| RF-10 | Debe permitir crear una categoría nueva desde cualquier lista de categorías, y administrar las categorías | M | F1 *"poder ir detallando tarjeta de crédito, ropa, maquillaje…"* |
| RF-11 | Debe permitir repartir un gasto entre áreas, por porcentaje o por monto en pesos | S | F1 *"internet […] mitad si querés para ser más justo"* |
| RF-12 | Los montos se deben escribir con punto de miles y coma decimal (formato argentino) y mostrar como $ 1.234,56 | M | F4 |

### 3.3 Tarjetas de crédito

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-13 | Al cargar una compra con tarjeta en N cuotas, el sistema debe ubicar cada cuota en el resumen que le corresponde, según los días de cierre y de vencimiento de la tarjeta | M | F1 *"en 3 cuotas […] me va a entrar en diciembre, enero y febrero"* |
| RF-14 | Debe mostrar el límite, la deuda y el disponible de cada tarjeta | M | F1 *"qué límite tenemos en cada tarjeta"* |
| RF-15 | Para las tarjetas Naranja debe ofrecer el Plan Z | S | F4 |
| RF-16 | Debe permitir pagar un resumen, en forma total o parcial, desde una cuenta, y cargar intereses y cargos. Lo que quede impago debe aparecer como vencido | M | F1 *"cuando me entra el resumen, pago"* |
| RF-17 | Debe permitir cargar cuotas de compras anteriores al inicio, indicando cuántas ya se pagaron | S | F4 |

### 3.4 Cheques

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-18 | Debe permitir registrar un cheque dado, con su cuenta, número, beneficiario y fecha de pago. El gasto debe contar en la fecha en que se debita | M | F1 *"los cheques que tengo dados […] también los tengo que anotar cuando los doy"* |
| RF-19 | Debe permitir registrar un cheque recibido, y marcarlo como cobrado (en una cuenta o en efectivo), entregado a un tercero, rechazado o anulado | M | F1, F3 *"los endosamos"*, *"mi vieja me los cambia por efectivo"* |
| RF-20 | Debe listar los cheques pendientes por fecha, con el total que falta debitar o cobrar | M | F1 |

### 3.5 Cuentas y saldos

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-21 | Debe permitir registrar cuentas de banco (caja de ahorro o cuenta corriente, con descubierto) con saldo inicial y fecha | M | F1 *"Banco Nación, Banco Galicia […] corriente, caja de ahorro"* |
| RF-22 | Debe existir siempre una cuenta de Efectivo | M | F1 *"qué efectivo tenés en caja"*; F4 |
| RF-23 | Debe calcular el saldo de cada cuenta con el saldo inicial y los movimientos, pases, pagos y cheques posteriores. Debe avisar si una cuenta está en descubierto | M | F1 *"si tenés cubierto, si no tenés cubierto"* |
| RF-24 | Debe permitir registrar pases entre cuentas y corregir el saldo de una cuenta | M | F4 |
| RF-25 | Debe permitir cuentas en dólares y movimientos en dólares con su cotización. El balance se lleva en pesos | S | F4 |

### 3.6 Gastos fijos, sueldos y avisos

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-26 | Debe permitir registrar gastos fijos con monto, frecuencia, próximo vencimiento, medio de pago y reparto, y marcarlos como pagados | M | F1 *"esos son gastos fijos que tenemos"* (niñera, prepaga, seguros, secretaria) |
| RF-27 | Un gasto fijo marcado como automático (débito) debe cargarse solo al vencer | S | F4 |
| RF-28 | Debe mostrar en una sola lista todo lo que vence (gastos fijos, resúmenes de tarjeta y cheques), separando lo vencido, lo de los próximos 7 días y lo posterior | M | F1 *"ese recordatorio de vencimiento está bueno"* |
| RF-29 | Debe enviar avisos al celular de lo que vence, con una anticipación configurable | S | F1 |
| RF-30 | Debe llevar el sueldo del personal (secretaria y niñera), con su historial de pagos, y sugerir el aguinaldo | S | F1 *"el sueldo en la casa tenemos niñera"* |

### 3.7 Balance

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-31 | Para el mes elegido, debe mostrar cuánto entró, cuánto salió y cuánto les quedó a la familia, comparado con el mes anterior | M | F1 *"a fin de mes un balance"* |
| RF-32 | Al tocar un total, debe mostrar el detalle de los movimientos que lo forman | M | F1 *"un botoncito que apriete el detalle y te salga todo el listado"* |
| RF-33 | Debe mostrar el resultado por área y, dentro de cada área, por categoría | M | F1 *"en el estudio ingresó X […] en gastos de secretaria, de limpieza, de papelería"* |
| RF-34 | Debe proyectar cuánto les queda a fin de mes si pagan lo que falta vencer | C | F4 |

### 3.8 Camiones (integración con Mis Cargas)

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-35 | Debe importar de Mis Cargas los fletes y los gastos de cada camión, movimiento por movimiento, sin carga manual. Debe hacerlo al abrir la app y con un botón | M | F1 *"le pones apretado un botón y importar datos"* |
| RF-36 | Debe mostrar el resultado de cada camión (fletes, gastos y lo que le quedó) | M | F1 |
| RF-37 | Para cada mes, debe permitir anotar dónde quedó la plata de los camiones (transferencia, efectivo o cheques, propios o de terceros). Debe mostrar cuánto falta anotar, sin alterar el balance, y permitir corregir lo anotado | M | F3 |

### 3.9 Puesta en marcha

| Id | Requerimiento | Prior. | Fuente |
|---|---|---|---|
| RF-38 | Debe guiar la carga inicial (cuentas, tarjetas, gastos fijos, cuotas que ya venían pagando) con una lista de primeros pasos | S | F1 *"arrancar en enero de cero"* |
| RF-39 | Debe poder usarse en modo demostración, sin servidor, con datos de ejemplo | C | F4 |

## 4. Requerimientos no funcionales

Cada uno tiene un criterio verificable. El resultado de la última medición está en [CALIDAD.md](../CALIDAD.md).

| Id | Atributo (ISO/IEC 25010) | Requerimiento | Criterio de aceptación | Estado |
|---|---|---|---|---|
| RNF-01 | Capacidad de interacción | Lenguaje de los clientes, sin términos contables | Revisión de textos con los clientes; ninguna pantalla usa "debe/haber", "asiento" o "conciliación" | Revisado por el desarrollador; falta la revisión con los clientes |
| RNF-02 | Capacidad de interacción | Accesible y usable en celular | 0 violaciones WCAG 2.1 AA (axe-core) en las pantallas principales; objetivos táctiles de 44 px como mínimo | 0 violaciones (16/12/2026) |
| RNF-03 | Flexibilidad | Instalable en Android e iPhone sin tiendas (R2) | Se puede agregar a la pantalla de inicio y abre a pantalla completa | Verificado en Chromium (escritorio y celular emulado); falta probar en iPhone |
| RNF-04 | Eficiencia de desempeño | Carga rápida en el celular | LCP < 2,5 s y CLS < 0,1 en Lighthouse móvil | LCP 2,3 s, CLS 0 |
| RNF-05 | Adecuación funcional (exactitud) | Las sumas de plata son exactas | Cálculo en centavos enteros; las cuotas suman exactamente el total; los saldos de la app y de la base coinciden | Tests `sumas exactas en centavos`, `las cuotas suman exactamente el total` y comparación app/base |
| RNF-06 | Seguridad | Cada hogar ve solo sus datos | Política RLS en todas las tablas; un usuario de otro hogar no lee ni escribe | `supabase/tests/rls_test.sql` |
| RNF-07 | Seguridad | No hay secretos en el código ni en el navegador | Solo la clave pública en el cliente; `.env` fuera del repositorio | Revisado; faltan cabeceras HTTP de seguridad |
| RNF-08 | Fiabilidad | Una operación no queda a medias | Si falla una parte (por ejemplo, el movimiento de un cheque), se deshace la otra | Implementado en el store; sin test automático |
| RNF-09 | Compatibilidad | Uso simultáneo desde dos dispositivos | Lo que carga uno lo ve el otro al recargar | Verificado a mano |
| RNF-10 | Mantenibilidad | La regla de negocio está separada de la interfaz y se puede probar sola | Lógica en `src/lib` sin dependencias de React ni de la base; cobertura ≥ 80 % | 93,7 % de líneas |
| RNF-11 | Capacidad de interacción | Formato local | Pesos como `$ 1.234,56`, fechas `dd/mm`, meses en castellano, hora de Argentina | Tests de formato y fechas |

## 5. Interfaces externas

| Interfaz | Descripción |
|---|---|
| Mis Cargas | La app llama a la Edge Function `sincronizar-mis-cargas`, que pide a Mis Cargas los movimientos de un rango de meses con un token por hogar. Contrato: `docs/INTEGRACION_MIS_CARGAS.md` |
| Push del navegador | Web Push (VAPID) para los avisos de vencimientos (`supabase/functions/recordatorios-diarios`) |
| Supabase | Autenticación, base de datos Postgres con RLS, Storage y cron |
