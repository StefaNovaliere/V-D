# Inventario de funciones — tutorial en video

Todo lo que una persona puede hacer en la app (rama `main`), pantalla por pantalla,
y si aparece en el video. Las escenas están en `tutorial/escenas/` y su nombre
empieza con el número de la parte.

El video es la **versión corta**: muestra el camino principal de cada pantalla
y deja afuera las variantes y las acciones que se repiten. En la columna
"En el video":

- **Escena** (por ejemplo `06a`): se ve cómo se hace.
- **Se nombra en …**: aparece en pantalla y un cartel dice para qué sirve, pero
  no se toca.
- **No entra**: no está en la versión corta. Casi siempre es una variante de
  algo que sí se muestra; se aclara cuál.
- **Lámina**: no se puede grabar desde la app (es del iPhone); se muestra con un
  dibujo genérico propio, con la leyenda "Así se ve en tu iPhone".
- **Apagada**: la función existe en el código pero está desactivada en
  `src/lib/funciones.js` (`FUNCIONES`); la pareja no la ve, así que no se muestra.

## Antes de entrar

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Safari (iPhone) | Abrir la app | Safari | 01 (lámina) |
| Safari (iPhone) | Compartir → "Agregar a inicio" → "Agregar" | Safari → Compartir | 01 (lámina) |
| Pantalla de inicio (iPhone) | Ícono de la app; abrirla siempre desde ahí | Pantalla de inicio | 01 (lámina) |
| Mail de invitación | Abrir el mail y tocar el link | Lo manda quien administra la app desde Supabase | 02b (lámina) |
| Elegí tu contraseña | Elegir la contraseña la primera vez (y repetirla) | Link de la invitación | 02b |
| Entrar | Mail, contraseña, "Entrar" | Al abrir la app sin sesión | No entra (la sesión queda abierta después de elegir la contraseña) |
| Entrar | "¿Te olvidaste la contraseña?" → mail con un link → "Elegí una contraseña nueva" | Pantalla de entrada | Se nombra en 14 |
| Entrar | Aviso de link vencido o ya usado | Link viejo | No entra |
| ¿Quién sos? | Elegir el nombre de quien usa el celular | Al entrar, si hay nombres cargados | 03 |
| ¿Quién sos? | "Cerrar sesión" | Pantalla ¿Quién sos? | No entra (solo hace falta al cambiar de celular) |

## Navegación general

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Barra de abajo | Inicio, Movim., +, Cuentas, Vence, Más | Siempre visible | 05, 06c, 07, 10 |
| Barra de abajo | "+" carga un gasto o ingreso desde cualquier pantalla | Botón del medio | 06a |
| Hoja "Más" | Cheques, Sueldos, Ajustes | Barra → Más | 03, 09, 11, 13 |
| Encabezado | Flecha de volver | Pantallas internas | 13 |
| Encabezado | Cambiar de mes con las flechas ‹ › | Pantallas con mes | 05 |
| Encabezado | Hoja "Elegí el mes" al tocar el nombre del mes | Tocar el mes | No entra (mismo efecto que las flechas) |
| Encabezado | Botón de acción a la derecha (Nuevo, Editar) | Vencimientos, ficha | 06c, 10 |
| Avisos en pantalla | Cartelito "Guardado", etc. | Después de guardar | Se ve en todas las escenas que guardan |

## Primeros pasos (`/primeros-pasos`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Resumen | Renglón "Para empezar…" con el enlace a la guía | Resumen, arriba | 04a |
| Primeros pasos | Lista de pasos, abrir y cerrar cada uno | Resumen → enlace | 04a, 04b |
| Paso 1 | "Poner cuánto hay" en el efectivo | Paso 1 | 04a |
| Paso 1 | "Agregar otra" cuenta: banco, nombre, tipo, saldo de hoy | Paso 1 | 04a |
| Paso 1 | Saldo negativo y descubierto de la cuenta corriente | Paso 1 | No entra (campos opcionales del mismo formulario) |
| Paso 2 | "Agregar una tarjeta": banco, nombre, límite, cierre, vencimiento | Paso 2 | 04b |
| Paso 2 | Cuenta desde la que se paga y deuda que ya tiene | Paso 2 | No entra (campos opcionales del mismo formulario) |
| Paso 3 | Cargar compras en cuotas de antes | Paso 3 | Se nombra en 04b; el mismo formulario en 08 |
| Pasos 3 a 10 | Cuotas, cheques, dólares, categorías, gastos fijos, sueldos, Mis Cargas, avisos | Guía | Se nombran en 04b; cada uno se ve en su parte (08, 09, 13, 10, 11, 13) |
| Cualquier paso | Marcar que no corresponde ("No hay ninguno", "Más adelante"…) | Paso abierto | 04b |
| Paso marcado | "Volver a dejarlo pendiente" | Paso marcado | No entra |
| Primeros pasos | "Listo, a usar la app" / "No mostrar más esta guía" | Abajo de la guía | No entra |
| Primeros pasos | La guía queda en Ajustes → Primeros pasos | Ajustes | 04b (cartel), 14 |

## Resumen (`/`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Resumen | Les quedó este mes, entró / salió | Inicio | 05 |
| Resumen | Lo que vence en ≤ 7 días | Inicio | 05 |
| Resumen | Comparación con el mes anterior | Inicio | Se ve en 05, sin cartel propio |
| Resumen | Proyección "Si pagan lo que falta vencer…" | Si quedan vencimientos del mes | No aparece el 30/12 con los datos de ejemplo |
| Resumen | Secciones plegables | Inicio | 05 |
| Resumen | Por área → detalle del área | Inicio | 05, 12 |
| Resumen | Tienen hoy / Lo que viene / Últimos movimientos | Inicio | No entra (se abren igual que "Por área") |
| Resumen | "Se anotaron solos esta semana" | Si algo se cargó solo | No entra |
| Resumen | Aviso del tope del monotributo | — | Apagada (`monotributo`) |

## Área (`/area/:area`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Casa / Estudio | Gasto del mes y por categoría | Resumen → Por área | 05 |
| Casa / Estudio | Gastos fijos, sueldos y movimientos del área | Área | No entra (se ven al bajar) |
| Camiones | Le quedó: fletes menos gastos (Mis Cargas) | Resumen → Por área → Camiones | 12 |
| Camiones | "Actualizar" | Camiones | No entra (se actualiza sola al abrir) |
| Camiones | Dónde está la plata / falta anotar | Camiones | 12 |
| Camiones | "Entró plata" | Camiones | 12 |
| Camiones | "Salió plata", corregir o borrar lo anotado, meses anteriores | Camiones | No entra (mismo formulario que "Entró plata") |
| Camiones | Por camión | Camiones | 12 |
| Camiones | "Mis Cargas no está conectada", "Ver todo lo de <mes>" | Casos especiales | No entra |

## Movimientos (`/movimientos`, `/nuevo`, `/movimiento/:id`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Movimientos | Lista del mes | Barra → Movim. | 06c |
| Movimientos | Filtro por área, buscar, "Más filtros" | Movimientos | Se nombran en 06c |
| Cargar | Gasto: monto, área, categoría, con qué se pagó, nota | + | 06a |
| Cargar | "Nueva categoría" | + | 06a |
| Cargar | Pesos / Dólares | + | Se nombra en 06a |
| Cargar | Ingreso | + → Ingreso | 06a |
| Cargar | "Más opciones": fecha, repetir todos los meses | + | Se nombran en 06a |
| Cargar | Repartir entre casa y estudio | + → Más opciones | 06a |
| Cargar | "No salió de ninguna de estas cuentas", repetir uno reciente, persona del sueldo, Cancelar | + | No entra |
| Cargar con tarjeta | Cuotas | + → tarjeta | 08 |
| Cargar con tarjeta | Plan Z (Naranja) | + → Naranja | Se nombra en 08 |
| Cargar con tarjeta | "Es una compra de antes" | + → tarjeta | Se nombra en 08 |
| Cargar con tarjeta | Avisos de límite o tarjeta sin cierre | Casos especiales | No entra |
| Cargar | Patente (gastos de camiones cargados a mano) | Solo al corregir uno viejo | No entra |
| Cargar | Deducible / comprobante | — | Apagadas (`deducibles`, `comprobantes`) |
| Ficha | Ver el movimiento, "Editar" → guardar | Tocar un movimiento | 06c |
| Ficha | "Borrar movimiento" | Ficha | Se nombra en 06c |

## Cuentas (`/cuentas`, `/cuenta/:id`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Cuentas | Saldos de cuentas y tarjetas | Barra → Cuentas | 07 |
| Cuentas | "Pasar plata" (transferencia, cajero) | Cuentas | 07 |
| Cuentas | Compra de dólares | Cuentas → Pasar plata | No entra (mismo formulario) |
| Cuentas | "Agregar" cuenta | Cuentas | 04a (mismo formulario) |
| Cuenta | Detalle y movimientos | Cuentas → cuenta | 07 |
| Cuenta | "Corregir saldo" | Cuenta | 07 |
| Cuenta | "Editar", dejar de usarla, borrar un pase | Cuenta | No entra |
| Tarjeta | Resúmenes | Cuentas → tarjeta | 08 |
| Tarjeta | Detalle de un resumen | Tarjeta → resumen | Se nombra en 08 |
| Pagar resumen | Todo / otro monto / nada, intereses | Tarjeta → Pagar | Se nombran en 08 |
| Pagar resumen | De qué cuenta salió, "Anotar el pago" | Tarjeta → Pagar | 08 |

## Cheques (`/cheques`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Cheques | Los que dimos / los que nos dieron | Más → Cheques | 09 |
| Cheques | "Me pagaron con un cheque" | Cheques | 09 |
| Cheques | "Pagué con un cheque" | Cheques | No entra (mismo formulario) |
| Cheque | "Ya se debitó" → "Marcar como debitado" | Tocar un cheque dado | 09 |
| Cheque | Rechazado, anular, cambiar datos, borrar | Tocar un cheque | Se nombran en 09 |
| Cheque | "Ya lo cobramos", "Lo entregamos a un tercero" | Cheque recibido | Se nombran en 09 |
| Cheque | "Me equivoqué", los que ya pasaron | Cheque cerrado | No entra |

## Vencimientos (`/vencimientos`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Vencimientos | Grupos por fecha, marca de ≤ 7 días, vencidos arriba | Barra → Vence | 10 |
| Vencimientos | "Pagar" | Vencimientos | 10 |
| Vencimientos | "Nuevo" gasto fijo: nombre, categoría, monto, vencimiento | Encabezado | 10 |
| Gasto fijo | "Que se cargue solo cuando vence" | Nuevo | Se nombra en 10 |
| Gasto fijo | Editar, pausar, borrar | Tocar una fila | Se nombran en 10 |
| Vencimientos | Filtros, atajos de impuestos, reparto, impositivo | Vencimientos | No entra |

## Sueldos (`/sueldos`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Sueldos | Ficha por persona | Más → Sueldos | 11 |
| Sueldos | "Pagar sueldo" | Ficha | 11 |
| Sueldos | "Aguinaldo", "Editar", "Agregar" | Ficha / encabezado | Se nombran en 11 |
| Sueldos | Historial, Trabajando / Todas, sueldo automático | Sueldos | No entra |

## Ajustes (`/ajustes`, `/categorias`)

| Pantalla | Qué hace | Cómo se llega | En el video |
|---|---|---|---|
| Ajustes | Acceso a Primeros pasos | Más → Ajustes | 14 |
| Categorías | Lápiz (cambiar nombre) y ojo (esconder) | Ajustes → Categorías | Se nombran en 13 |
| Categorías | Agregar, borrar, estudio / ingresos | Categorías | No entra (agregar se ve al cargar, 06a) |
| Pesos y dólares | Cotización del dólar | Ajustes | Se nombra en 13 |
| Mis Cargas | Conectar con dirección y código | Ajustes | Se nombra en 13 |
| Mis Cargas | Actualizar, cambiar el código, desconectar | Ajustes | No entra |
| Avisos | "Avisos en este dispositivo" + permiso del iPhone + cómo llega | Ajustes | 13 (lámina) |
| Avisos | Días de anticipación, aviso de prueba | Ajustes | No entra |
| Quiénes usan | Agregar nombres | Ajustes | 03 |
| Quiénes usan | "Cambiar de persona en este dispositivo" | Ajustes | 03, 14 |
| Quiénes usan | "Quitar" | Ajustes | No entra |
| Familia | Quiénes ven y cargan los mismos datos, "Cerrar sesión" | Ajustes | No entra |

## Funciones apagadas (no se muestran)

| Función | Dónde estaría | Estado |
|---|---|---|
| Monotributo (`/monotributo`) y aviso de tope | Más, Resumen | No se muestra, está apagada |
| Deducibles (`/deducibles`) | Más, Ajustes, Cargar | No se muestra, está apagada |
| Resumen anual (`/anual`) e inflación | Más | No se muestra, está apagada |
| Por cobrar (`/por-cobrar`) | Más | No se muestra, está apagada |
| Comprobantes (foto en el movimiento) | Cargar | No se muestra, está apagada |
| Carpeta para el contador | Ajustes | No se muestra, está apagada |

## Solo en la demostración (no se muestran)

| Qué | Por qué |
|---|---|
| "Modo demostración…", "Volver a los datos de ejemplo", "Empezar de cero" | No existen en la app de ellos; la capa del tutorial los esconde |
| "En la demostración no hay avisos." | Idem: en el iPhone aparece el interruptor (lámina en 13) |
