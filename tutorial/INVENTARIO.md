# Inventario de funciones — tutorial en video

Todo lo que una persona puede hacer en la app (rama `main`), pantalla por pantalla,
y en qué escena del tutorial se ve. Las escenas están en `tutorial/escenas/` y su
nombre empieza con el número de la parte.

- **Lámina**: no se puede grabar desde la app (es del iPhone o no existe en la
  demostración); se muestra con un dibujo genérico propio, con la leyenda
  "Así se ve en tu iPhone".
- **Apagada**: la función existe en el código pero está desactivada en
  `src/lib/funciones.js` (`FUNCIONES`); la pareja no la ve, así que no se muestra.
- Las rutas son las de `src/App.jsx`.

## Antes de entrar

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Safari (iPhone) | Abrir la dirección de la app | Safari → dirección | 01-acceso-directo (lámina) |
| Safari (iPhone) | Botón Compartir → "Agregar a inicio" → "Agregar" | Safari → Compartir | 01-acceso-directo (lámina) |
| Pantalla de inicio (iPhone) | Ícono de la app; abrirla siempre desde ahí (pantalla completa, avisos) | Pantalla de inicio | 01-acceso-directo (lámina) |
| Alta de la cuenta | No hay registro en la app: quien administra crea la cuenta (mail y contraseña) sin mail de confirmación | Fuera de la app | 02a-alta (lámina) |
| Entrar (`EntrarConEmail`) | Mail, contraseña, "Entrar" | Al abrir la app sin sesión | 02b-entrar |
| Entrar | Texto de ayuda "si olvidaron la contraseña…" | Pantalla de entrada | 02b-entrar (se ve en pantalla) |
| ¿Quién sos? (`ElegirPerfil`) | Elegir el nombre de quien usa el celular | Al entrar, si hay nombres cargados | 03-quien-sos |
| ¿Quién sos? | "Cerrar sesión" | Pantalla ¿Quién sos? | 14-cierre |

## Navegación general (`Marco`, `Encabezado`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Barra de abajo | Inicio, Movim., +, Cuentas, Vence, Más | Siempre visible | 05-resumen, 06c, 07, 10 |
| Barra de abajo | "+" carga un gasto o ingreso desde cualquier pantalla | Botón del medio | 06a-cargar |
| Hoja "Más" | Cheques, Sueldos, Ajustes | Barra → Más | 03-quien-sos, 09-cheques, 11-sueldos, 13-ajustes |
| Encabezado | Flecha de volver | Pantallas internas | 05-resumen, 07, 13 |
| Encabezado | Cambiar de mes con las flechas ‹ › | Pantallas con mes | 05-resumen, 12-camiones |
| Encabezado | Hoja "Elegí el mes" al tocar el nombre del mes | Tocar el mes | 05-resumen |
| Encabezado | Botón de acción a la derecha (Nuevo, Agregar, Editar) | Vencimientos, Sueldos, ficha | 04d, 04e, 06c, 10 |
| Avisos en pantalla | Cartelito "Guardado", "Vencimiento guardado", etc. | Después de guardar | Se ve en todas las escenas que guardan |

## Primeros pasos (`/primeros-pasos`, `src/lib/guia.js`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Resumen | Renglón "Para empezar…" / "Primeros pasos: van X de N" con "Seguir con…" | Resumen, arriba | 02b-entrar, 04a |
| Primeros pasos | Texto de explicación y barra de avance "X de N" | Resumen → Seguir con… | 04a |
| Primeros pasos | Abrir y cerrar cada paso; abre solo el que sigue | Tocar el paso | 04a–04g |
| Paso 1: Efectivo y cuentas | "Poner cuánto hay" en el efectivo (viene creado en $ 0) | Paso 1 | 04a |
| Paso 1 | "Agregar una cuenta"/"Agregar otra": banco, nombre, tipo (caja de ahorro / cuenta corriente), saldo de hoy, saldo negativo, descubierto | Paso 1 | 04a |
| Paso 1 | "Corregir" el saldo de una cuenta cargada | Paso 1 | 04a (se menciona), 07-cuentas (se usa) |
| Paso 1 | "Ya está todo cargado" (marcar a mano) | Paso 1 | No se toca: el paso se completa solo al cargar el banco (04a). La misma acción de marcar se ve en 04b y 04c |
| Paso 2: Tarjetas | "Agregar una tarjeta": banco, nombre, límite, cierre, vencimiento, cuenta de pago, deuda que ya tiene | Paso 2 | 04b |
| Paso 2 | "No usamos tarjeta" | Paso 2 | Misma acción que "No hay ninguno" (04b) |
| Paso 3: Cuotas | "Cargar una de <tarjeta>" (compra de antes, cuotas ya pagadas) | Paso 3 | 04b |
| Paso 3 | "Ya las cargamos" / "No tenemos cuotas" | Paso 3 | 04b |
| Paso 4: Cheques | "Uno que dimos" / "Uno que nos dieron" / "Ver los cargados" | Paso 4 | 04b (se ven); la carga, en 09-cheques |
| Paso 4 | "No hay ninguno" (marcar que no corresponde) | Paso 4 | 04b |
| Pasos marcados | "Marcado como resuelto" y "Volver a dejarlo pendiente" | Paso marcado | 04b |
| Paso 5: Dólares | "A cuánto toman el dólar hoy" + "Sí, usamos dólares" | Paso 5 | 04c |
| Paso 5 | "No manejamos dólares" | Paso 5 | Misma acción de marcar (04b) |
| Paso 6: Categorías | "Revisar las categorías" / "Están bien así" | Paso 6 | 04c ("Están bien así"); la pantalla, en 13-ajustes |
| Paso 7: Gastos fijos | "Cargar gastos fijos" → Vencimientos | Paso 7 | 04d |
| Paso 7 | Gasto fijo manual (avisa y se paga a mano) | Vencimientos → Nuevo | 04d |
| Paso 7 | Gasto fijo automático ("Que se cargue solo cuando vence") | Vencimientos → Nuevo | 04d |
| Paso 7 | Gasto fijo repartido entre casa y estudio | Vencimientos → Nuevo → Repartir | 04d |
| Paso 7 | "Más adelante" | Paso 7 | Misma acción de marcar (04b) |
| Paso 8: Sueldos | "Agregar personas" → Sueldos → Agregar | Paso 8 | 04e |
| Paso 8 | "No pagamos sueldos" | Paso 8 | Misma acción de marcar (04b) |
| Paso 9: Mis Cargas | "Ir a conectar" → Ajustes → Mis Cargas: dirección + código + "Conectar" | Paso 9 | 04f |
| Paso 9 | "Más adelante" | Paso 9 | Misma acción de marcar (04b) |
| Paso 10: Avisos | "Activar los avisos" → Ajustes → Avisos | Paso 10 | 04g |
| Paso 10 | "Ya los activamos" / "No queremos avisos" | Paso 10 | 04g ("Ya los activamos") |
| Primeros pasos | "Listo, a usar la app" / "No mostrar más esta guía" | Abajo de la guía | 04g |
| Primeros pasos | "Siempre queda en Ajustes → Primeros pasos" | Abajo de la guía | 04g, 14-cierre |

## Resumen (`/`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Resumen | "Les quedó este mes" (las tres áreas juntas) | Inicio | 05-resumen |
| Resumen | Entró / Salió, con enlace al detalle en Movimientos | Inicio | 05-resumen |
| Resumen | Comparación con el mes anterior | Inicio | 05-resumen |
| Resumen | Lo que vence en ≤ 7 días ("En 2 días: …", con "Ver") | Inicio | 05-resumen |
| Resumen | Proyección "Si pagan lo que falta vencer este mes…" | Inicio, solo si quedan vencimientos del mes | No aparece el 30/12 con los datos de ejemplo (no queda nada por vencer en diciembre) |
| Resumen | Secciones plegables (recuerdan si quedaron abiertas) | Inicio | 05-resumen |
| Resumen | Por área → detalle del área | Inicio | 05-resumen, 12-camiones |
| Resumen | Tienen hoy (cuentas y tarjetas) + "Ver cuentas" | Inicio | 05-resumen |
| Resumen | Lo que viene + "Ver todo" | Inicio | 05-resumen |
| Resumen | Últimos movimientos + "Ver todos" | Inicio | 05-resumen, 06a |
| Resumen | "Se anotaron solos esta semana" | Inicio, si algo se cargó solo | Aparece cuando hay cargas automáticas recientes; se explica lo automático en 04d y 04e |
| Resumen | Aviso del tope del monotributo | — | Apagada (`monotributo`) |
| Resumen | Cambiar de mes (flechas y hoja de meses) | Encabezado | 05-resumen |

## Área (`/area/:area`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Casa / Estudio | Cuánto gastó / le quedó en el mes | Resumen → Por área | 05-resumen |
| Casa / Estudio | Por categoría → Movimientos filtrados | Área | 05-resumen |
| Casa / Estudio | Gastos fijos del área + enlace a Vencimientos | Área | 05-resumen |
| Casa / Estudio | "Sueldos de …: historial y aguinaldo" | Área | 05-resumen |
| Casa / Estudio | Movimientos del mes (tocar abre la ficha) | Área | 05-resumen |
| Camiones | Le quedó: fletes, gastos de viajes y de camiones (Mis Cargas) | Resumen → Por área → Camiones | 12-camiones |
| Camiones | Estado de Mis Cargas y "Actualizar" | Camiones | 12-camiones |
| Camiones | "Mis Cargas no está conectada. Conectarla" | Camiones sin conexión | No se muestra: en el tutorial ya quedó conectada en 04f |
| Camiones | Dónde está la plata: les quedó, anotaron, falta anotar | Camiones | 12-camiones |
| Camiones | "Entró plata": transferencia o efectivo, o cheque recibido | Camiones | 12-camiones |
| Camiones | "Salió plata": de una cuenta o con cheque nuestro | Camiones | 12-camiones |
| Camiones | Corregir lo anotado / borrar lo anotado | Tocar un renglón / tachito | 12-camiones |
| Camiones | "Falta anotar en <mes anterior>" → ir a ese mes | Camiones | 12-camiones |
| Camiones | "Ver todo lo de <mes>" | Camiones, con muchos renglones | Aparece con más de 5 renglones; no llega a haberlos en el ejemplo |
| Camiones | Por camión → movimientos de esa patente | Camiones | 12-camiones |
| Camiones | Por categoría y movimientos del mes | Camiones | 12-camiones (se ven al bajar) |

## Movimientos (`/movimientos`, `/nuevo`, `/movimiento/:id`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Movimientos | Lista del mes agrupada por día | Barra → Movim. | 06c |
| Movimientos | Filtro por área (Todo / Casa / Estudio / Camiones) | Movimientos | 06c |
| Movimientos | Buscar | Movimientos | 06c |
| Movimientos | "Buscar … también en los otros meses" | Al buscar | 06c |
| Movimientos | Más filtros: gastos o ingresos, categoría, medio de pago, quién lo cargó | Movimientos → Más filtros | 06c |
| Movimientos | "Quitar filtros" | Con filtros puestos | 06c |
| Movimientos | Montos de otro mes con signo y color ("Tarjeta: entra en el resumen de…", "Cheque: cuenta en…") | Lista | 05-resumen (detalle de Casa), 06c |
| Cargar | Gasto / Ingreso | + | 06a |
| Cargar | Monto | + | 06a |
| Cargar | Pesos / Dólares y cotización del día | + (si usan dólares) | 06b |
| Cargar | Área del gasto (Casa / Estudio) | + | 06a |
| Cargar | Ingreso: solo del estudio (aviso de que camiones llega de Mis Cargas) | + → Ingreso | 06a |
| Cargar | Categorías más usadas, "Ver las N categorías" / "Ver menos" | + | 06a, 06b |
| Cargar | "Nueva categoría" + "Agregar" | + | 06a |
| Cargar | Persona (cuando la categoría es un sueldo) | + → categoría de sueldo | 06b |
| Cargar | Con qué se pagó / dónde entró (cuentas, tarjetas, efectivo) | + | 06a |
| Cargar | "No salió de ninguna de estas cuentas" y su aviso | + | 06a |
| Cargar | Cheque / Cheque recibido como medio | + | 09-cheques |
| Cargar con tarjeta | Cuotas: 1 pago, 3, 6, 12, 18 o cantidad a mano | + → tarjeta | 08-tarjetas |
| Cargar con tarjeta | Plan Z (solo tarjetas Naranja) | + → Naranja | 08-tarjetas |
| Cargar con tarjeta | "Es una compra de antes, ya pagué cuotas" + "Cuotas que ya pagué" | + → tarjeta | 04b, 08-tarjetas |
| Cargar con tarjeta | "La primera entra en el resumen de…" | + → tarjeta | 08-tarjetas |
| Cargar con tarjeta | Plan de cuotas ("Quedan cargadas N cuotas…") | + → tarjeta | 04b, 08-tarjetas |
| Cargar con tarjeta | Aviso de que se pasa el límite | + → compra mayor al disponible | No se fuerza: no hay compras que pasen el límite en el ejemplo; se explica el disponible en 08 |
| Cargar con tarjeta | Aviso "esta tarjeta no tiene día de cierre" | Tarjeta sin cierre | No se muestra: todas las tarjetas del tutorial tienen cierre |
| Cargar con cheque | Cuenta / banco del cheque, número, fecha, a quién / quién lo entregó | + → Cheque | 09-cheques |
| Cargar | Patente (gastos de camiones) | Solo al corregir un gasto viejo de camiones cargado a mano | No se muestra: no se cargan gastos de camiones a mano (llegan de Mis Cargas) |
| Cargar | Nota | + | 06a |
| Más opciones | Repartir: "Una parte es de otra área", porcentaje u "o cuánto en pesos" | + → Más opciones | 06b |
| Más opciones | Fecha | + → Más opciones | 06b |
| Más opciones | Repetir todos los meses + "Que se cargue solo" | + → Más opciones | 06b |
| Más opciones | Repetir uno reciente | + → Más opciones | 06b |
| Más opciones | Resumen en el que entra (al editar una compra con tarjeta) | Ficha → Editar | Se explica el resumen en 08; no se edita una compra con tarjeta |
| Más opciones | Deducible de Ganancias | — | Apagada (`deducibles`) |
| Cargar | Comprobante (foto) | — | Apagada (`comprobantes`) |
| Cargar | "Cancelar" | + | 06b |
| Cargar | "Guardar gasto de $ X" / "Guardar ingreso…" | + | 06a |
| Ficha | Ver el movimiento sin poder cambiarlo sin querer | Tocar un movimiento | 06c |
| Ficha | "Editar" → "Guardar cambios" | Ficha | 06c |
| Ficha | Aviso "Es la cuota N de M…" / "Es una parte de un gasto repartido" | Editar una cuota o parte | Se explica al borrar en 06c |
| Ficha | "Borrar movimiento" con confirmación (cuota / compra entera / parte / gasto entero / cheque) | Ficha | 06c |
| Ficha | Movimiento de Mis Cargas: solo lectura + "Ver Camiones" | Movimiento de camiones | 12-camiones (se explica) |

## Cuentas (`/cuentas`, `/cuenta/:id`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Cuentas | Tienen en pesos / en dólares / cheques por debitarse / deben en tarjetas | Barra → Cuentas | 07-cuentas |
| Cuentas | Efectivo y bancos con saldo de hoy | Cuentas | 07-cuentas |
| Cuentas | "Agregar" cuenta | Cuentas | 04a (mismo formulario), 07 (se menciona) |
| Cuentas | "Pasar plata": transferencia entre cuentas propias | Cuentas | 07-cuentas |
| Cuentas | Pasar plata: extracción (banco → efectivo) | Cuentas | 07-cuentas |
| Cuentas | Pasar plata: compra de dólares ("Cuánto sale", "Cuánto entra", "Quedó a $ X por dólar") | Cuentas | 07-cuentas |
| Cuentas | Tarjetas: disponible con barra, deben en total, próximo resumen + Pagar, "Agregar" | Cuentas | 08-tarjetas |
| Cuentas | "Cheques: los que dimos y los que nos dieron" | Cuentas, abajo | 09 (se entra por Más) |
| Cuenta | Saldo de hoy y cuánto quedaría con los cheques por debitarse | Cuentas → cuenta | 07-cuentas |
| Cuenta | Pasar plata desde esa cuenta | Cuenta | 07 (mismo formulario) |
| Cuenta | "Corregir saldo": saldo real, en negativo | Cuenta | 07-cuentas |
| Cuenta | "Editar": datos, "En uso" (dejar de usarla), "Borrar" | Cuenta | 07-cuentas |
| Cuenta | Cheques por debitarse + "Ver todos" | Cuenta de banco | 07-cuentas |
| Cuenta | Movimientos y pases de los últimos seis meses | Cuenta | 07-cuentas |
| Cuenta | Borrar un pase o un pago ("¿Borrar este pase?") | Tachito | 07-cuentas |
| Tarjeta | Disponible, deuda total, "Cargar cuotas que ya venían" | Cuentas → tarjeta | 08-tarjetas (y la carga en 04b) |
| Tarjeta | Resúmenes: el próximo, los que vienen, "Anteriores"; hoja con el detalle | Tarjeta | 08-tarjetas |
| Tarjeta | Compras y pagos | Tarjeta | 08-tarjetas |
| Tarjeta | "Falta cargar el límite… Cargarlo" | Tarjeta sin límite | No se muestra: las tarjetas del tutorial tienen límite |
| Pagar resumen | "El resumen trajo intereses o cargos": cuánto y de qué área | Tarjeta → Pagar | 08-tarjetas |
| Pagar resumen | Cuánto pagaron: Todo / Otro monto / Nada | Tarjeta → Pagar | 08-tarjetas |
| Pagar resumen | De qué cuenta salió, fecha, "Anotar el pago" | Tarjeta → Pagar | 08-tarjetas |

## Cheques (`/cheques`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Cheques | "Los que dimos" / "Los que nos dieron" | Más → Cheques | 09-cheques |
| Cheques | Total que falta debitarse / cobrar | Cheques | 09-cheques |
| Cheques | "Pagué con un cheque" / "Me pagaron con un cheque" | Cheques | 09-cheques |
| Cheques | Sin cuenta de banco: "Agregarla" | Cheques sin banco | No se muestra: hay bancos cargados |
| Cheque | "Ya se debitó" → fecha → "Marcar como debitado" | Tocar un cheque dado | 09-cheques |
| Cheque | "Ya lo cobramos o depositamos" → fecha y dónde entró → "Marcar como cobrado" | Tocar un cheque recibido | 09-cheques |
| Cheque | "Lo entregamos a un tercero" (endosado) | Cheque recibido | 09-cheques |
| Cheque | "Vino rechazado" | Cheque pendiente | 09-cheques (hasta la confirmación) |
| Cheque | "Anularlo" | Cheque pendiente | 09-cheques |
| Cheque | "Cambiar fecha o datos" / "Cambiar monto, fecha o datos" (de camiones) | Cheque pendiente | 09-cheques |
| Cheque | "Me equivoqué: todavía no se cobró/debitó" | Cheque cobrado | 09-cheques |
| Cheque | "Cambiar datos" (cerrado) | Cheque cerrado | Mismo formulario que 09 |
| Cheque | "Borrar" | Hoja del cheque | 09-cheques (se señala) |
| Cheques | "Los que ya pasaron" + "Ver los N" | Cheques | 09-cheques |

## Vencimientos (`/vencimientos`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Vencimientos | A pagar / a cobrar en 30 días | Barra → Vence | 10-vencimientos |
| Vencimientos | Filtros: Todos, Gastos fijos, Tarjetas y cheques, Impuestos | Vencimientos | 10-vencimientos |
| Vencimientos | Atajos de impuestos (Monotributo, Aportes casas particulares) | Filtro Impuestos | 10-vencimientos |
| Vencimientos | Grupos: Ya vencieron / Estos siete días / Más adelante / A cobrar | Vencimientos | 10-vencimientos |
| Vencimientos | Marca de ≤ 7 días (color, reloj, "En N días") | Vencimientos | 10-vencimientos |
| Vencimientos | "Pagar" en la fila → monto, fecha, medio, "Cargar el pago" | Vencimientos | 10-vencimientos |
| Vencimientos | "Cobrado" en un cheque a cobrar | Cheque a cobrar ≤ 10 días | Mismo paso que "Ya lo cobramos" (09) |
| Vencimientos | Pagar un resumen de tarjeta desde acá | Fila del resumen | Mismo formulario que 08 |
| Vencimientos | Tocar una fila: "Pagar ahora" / "Editar" | Vencimientos | 10-vencimientos |
| Vencimientos | "Nuevo" vencimiento | Encabezado | 04d |
| Gasto fijo | Área, nombre, categoría (+ agregar una nueva), monto, próximo vencimiento, se repite, detalle, reparto, con qué se paga siempre | Nuevo / Editar | 04d, 10 |
| Gasto fijo | "Es un vencimiento impositivo" | Nuevo / Editar | 10-vencimientos |
| Gasto fijo | "Que se cargue solo cuando vence" | Nuevo / Editar | 04d |
| Gasto fijo | "Activo" (pausar) y "Ver los N pausados" | Editar | 10-vencimientos |
| Gasto fijo | "Borrar vencimiento" | Editar | 10-vencimientos (se señala) |
| Gasto fijo | Sueldo: solo se mueve la fecha (el monto, desde Sueldos) | Editar un sueldo | Se ve el sueldo en 10 y 11 |

## Sueldos (`/sueldos`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Sueldos | Filtro Trabajando / Todas | Más → Sueldos | 11-sueldos |
| Sueldos | Ficha: sueldo, pagado en el año, próximo pago | Sueldos | 04e, 11 |
| Sueldos | "Pagar sueldo" | Ficha | 11-sueldos |
| Sueldos | "Aguinaldo": sugerido, monto, fecha, "Cargar aguinaldo" | Ficha | 11-sueldos |
| Sueldos | Historial de pagos | Ficha | 11-sueldos |
| Sueldos | "Agregar" persona: área, nombre, qué hace, sueldo, próximo pago, ingreso, sueldo automático | Encabezado | 04e |
| Sueldos | "Editar": cambiar sueldo, "Sigue trabajando", "Borrar a …" | Ficha | 11-sueldos |
| Sueldos | Vacío: "Agregá a la secretaria y a la niñera…" | Sin personas | 04e (se ve al entrar) |

## Ajustes (`/ajustes`, `/categorias`)

| Pantalla | Qué hace | Cómo se llega | Escena |
|---|---|---|---|
| Ajustes | Accesos: Primeros pasos, Cuentas y tarjetas, Cheques, Categorías, Sueldos | Más → Ajustes | 13-ajustes, 14-cierre |
| Categorías | Por área; gastos o ingresos (estudio) | Ajustes → Categorías | 13-ajustes |
| Categorías | Lápiz: cambiar el nombre; "Borrar" | Categorías | 13-ajustes |
| Categorías | Ojo: esconder / volver a mostrar; "Escondidas" | Categorías | 13-ajustes |
| Categorías | "Agregar una categoría" | Categorías | 13-ajustes |
| Pesos y dólares | "Cargamos cosas en dólares" | Ajustes | 13-ajustes |
| Pesos y dólares | Cotización que aparece escrita + "Guardar" | Ajustes | 13-ajustes |
| Mis Cargas | Conectar (dirección + código) | Ajustes | 04f |
| Mis Cargas | "Actualizar últimos 6 meses" | Ajustes | 04f, 13 |
| Mis Cargas | "Cambiar el código" / "Desconectar" | Ajustes | 13-ajustes (se señalan) |
| Avisos | "Avisos en este dispositivo" (pide permiso al iPhone) | Ajustes | 04g (lámina) |
| Avisos | "Ver cómo se ve un aviso" | Ajustes, con avisos activados | 04g (lámina) |
| Avisos | "Avisar con anticipación de" | Ajustes | 04g |
| Familia | Quiénes ven y cargan los mismos datos | Ajustes | 13-ajustes |
| Familia | "Cerrar sesión" (en la app real) | Ajustes | En la demostración ese lugar lo ocupa el texto de la demo: se muestra el mismo "Cerrar sesión" de la pantalla ¿Quién sos? (14-cierre) |
| Quiénes usan | Agregar nombres | Ajustes | 03-quien-sos |
| Quiénes usan | "Quitar" + "Sí, quitar" / "No" | Ajustes | 13-ajustes |
| Quiénes usan | "Cambiar de persona en este dispositivo" | Ajustes | 03-quien-sos, 14-cierre |
| Conceptos deducibles | Lista de conceptos | — | Apagada (`deducibles`) |
| Carpeta para el contador | Descargar planillas | — | Apagada (`carpetaContador`) |

## Funciones apagadas (no se muestran)

| Función | Dónde estaría | Estado |
|---|---|---|
| Monotributo (`/monotributo`) y aviso de tope | Más, Resumen | No se muestra, está apagada |
| Deducibles (`/deducibles`), conceptos y selector en el formulario | Más, Ajustes, Cargar | No se muestra, está apagada |
| Resumen anual (`/anual`) | Más | No se muestra, está apagada |
| Inflación | Resumen anual | No se muestra, está apagada |
| Por cobrar (`/por-cobrar`) | Más | No se muestra, está apagada |
| Comprobantes (foto en el movimiento) | Cargar | No se muestra, está apagada |
| Carpeta para el contador | Ajustes | No se muestra, está apagada |

## Solo en la demostración (no se muestran)

| Qué | Por qué |
|---|---|
| "Modo demostración…", "Volver a los datos de ejemplo", "Empezar de cero, como el primer día" | No existen en la app de ellos; la capa del tutorial los esconde |
| "En la demostración no hay avisos." | Idem: en el iPhone aparece el interruptor (lámina en 04g) |
