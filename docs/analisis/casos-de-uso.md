# Casos de uso

Salen de la [ERS](ERS.md). Cada caso de uso indica qué requerimientos cubre. La relación inversa (requisito → caso de uso → código → prueba) está en la [matriz de trazabilidad](trazabilidad.md).

## Actores

| Actor | Tipo | Descripción |
|---|---|---|
| Integrante de la familia | Primario (humano) | Cualquiera de los dos integrantes de la pareja, con el perfil elegido al entrar. Los dos pueden hacer todo |
| Mis Cargas | Secundario (sistema) | Entrega los fletes y los gastos de los camiones |
| Reloj del sistema | Secundario (tiempo) | Carga los gastos fijos automáticos y dispara los avisos diarios (cron de Supabase) |

## Diagrama

Mermaid no tiene un diagrama de casos de uso propio: se representa con un *flowchart*. Los actores quedan a los costados y los casos de uso, dentro del límite del sistema.

```mermaid
flowchart LR
  F([Integrante de la familia])
  MC([Mis Cargas])
  R([Reloj del sistema])

  subgraph S[Cuentas de la familia]
    direction TB
    CU01((CU-01 Entrar y elegir perfil))
    CU02((CU-02 Registrar un gasto))
    CU03((CU-03 Registrar un ingreso del estudio))
    CU04((CU-04 Comprar con tarjeta en cuotas))
    CU05((CU-05 Pagar el resumen de una tarjeta))
    CU06((CU-06 Pagar con un cheque propio))
    CU07((CU-07 Gestionar un cheque recibido))
    CU08((CU-08 Registrar un pase entre cuentas))
    CU09((CU-09 Pagar un gasto fijo))
    CU10((CU-10 Consultar el balance del mes))
    CU11((CU-11 Buscar y corregir movimientos))
    CU12((CU-12 Sincronizar con Mis Cargas))
    CU13((CU-13 Anotar dónde quedó la plata de los camiones))
    CU14((CU-14 Cargar gastos fijos automáticos))
    CU15((CU-15 Avisar vencimientos))
    CU16((CU-16 Repartir entre áreas))
  end

  F --- CU01 & CU02 & CU03 & CU05 & CU07 & CU08 & CU09 & CU10 & CU11 & CU12 & CU13
  CU04 -. extiende .-> CU02
  CU06 -. extiende .-> CU02
  CU16 -. extiende .-> CU02
  CU16 -. extiende .-> CU09
  CU12 --- MC
  R --- CU14 & CU15
```

"Extiende" sigue la notación UML: comprar en cuotas, pagar con cheque y repartir son variantes opcionales de registrar un gasto, que se eligen dentro del mismo formulario.

---

## CU-01 Entrar y elegir perfil

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-01, RF-02, RF-03, RF-04 |
| **Precondición** | El hogar tiene una cuenta (mail y contraseña) creada |
| **Postcondición** | El dispositivo queda con sesión abierta y un perfil elegido; lo que se cargue queda a nombre de ese perfil |

**Flujo principal**
1. El integrante abre la app.
2. El sistema pide mail y contraseña.
3. El integrante los ingresa.
4. El sistema valida las credenciales y muestra los perfiles del hogar ("¿Quién sos?").
5. El integrante elige su nombre.
6. El sistema lo recuerda en ese dispositivo y muestra el Resumen.

**Flujos alternativos**
- 3a. *Credenciales incorrectas:* el sistema lo informa y vuelve al paso 2.
- 4a. *El hogar tiene uno o ningún perfil:* no pregunta y entra directo al Resumen. Lo que se cargue queda a nombre de ese perfil, o de la cuenta si no hay ninguno. Los perfiles se agregan en Ajustes.
- 6a. *El dispositivo ya tenía perfil elegido:* se saltean los pasos 4 y 5.

## CU-02 Registrar un gasto

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-05, RF-07, RF-10, RF-12 |
| **Precondición** | Sesión abierta (CU-01) |
| **Postcondición** | El gasto suma en el balance del mes de su fecha y baja el saldo de la cuenta usada |

**Flujo principal**
1. El integrante toca "+".
2. El sistema propone un gasto en Casa, pagado en Efectivo, con fecha de hoy.
3. El integrante escribe el monto (con punto de miles y coma decimal), elige la categoría y, si quiere, cambia el área, el medio de pago y la nota.
4. El sistema muestra el botón "Guardar gasto de $ X" con el monto exacto.
5. El integrante guarda.
6. El sistema registra el movimiento con su perfil, actualiza el saldo de la cuenta y vuelve al mes del gasto.

**Flujos alternativos**
- 3a. *La categoría no existe:* el integrante toca "Agregar una categoría nueva", la escribe y queda elegida.
- 3b. *Pagó con tarjeta:* sigue en CU-04.
- 3c. *Pagó con cheque propio:* sigue en CU-06.
- 3d. *El gasto es de dos áreas:* en "Más opciones" activa el reparto (CU-16).
- 3e. *No salió de ninguna cuenta registrada:* toca "No salió de ninguna de estas cuentas". El gasto suma en el balance pero no mueve saldos.
- 5a. *Monto vacío o cero:* el sistema no deja guardar e indica el error.

## CU-03 Registrar un ingreso del estudio

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-06, RF-25 |
| **Precondición** | Sesión abierta |
| **Postcondición** | El ingreso suma en el Estudio y sube el saldo de la cuenta donde entró |

**Flujo principal**
1. El integrante elige "Ingreso". El sistema fija el área en Estudio, porque es la única con ingresos.
2. El integrante carga monto, categoría (por ejemplo, Honorarios), cuenta y nota (el cliente).
3. El sistema guarda y recuerda la cuenta para el próximo ingreso.

**Flujos alternativos**
- 2a. *Cobro en dólares:* elige la cuenta en dólares e ingresa la cotización. El sistema guarda el monto en pesos para el balance y el monto en dólares para el saldo de esa cuenta.
- 2b. *Cobro con un cheque:* elige "Cheque". El ingreso queda en cartera hasta que se cobre (CU-07).

## CU-04 Comprar con tarjeta en cuotas

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-13, RF-14, RF-15, RF-17 |
| **Precondición** | La tarjeta está registrada con día de cierre y de vencimiento |
| **Postcondición** | Cada cuota queda en el resumen que le corresponde; baja el disponible de la tarjeta |

**Flujo principal**
1. En CU-02, el integrante elige una tarjeta como medio de pago.
2. El sistema ofrece las cuotas (1, 3, 6, 12…).
3. El integrante elige la cantidad.
4. El sistema calcula en qué resumen cae la compra según el día de cierre y muestra la primera cuota y la última (con el año si cambia). Muestra también el monto de cada cuota; si la división no es exacta, la diferencia va en la primera.
5. El integrante guarda.
6. El sistema registra una fila por cuota, cada una en su resumen.

**Flujos alternativos**
- 2a. *La tarjeta es Naranja:* ofrece "Plan Z", que queda anotado en 3 cuotas.
- 3a. *Es una compra anterior que ya venían pagando:* indica cuántas cuotas ya pagó. El sistema genera solo las que faltan.
- 4a. *La compra supera el disponible:* el sistema lo advierte, pero permite guardar.

## CU-05 Pagar el resumen de una tarjeta

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-16 |
| **Precondición** | Hay un resumen con saldo a pagar |
| **Postcondición** | Baja la deuda de la tarjeta y el saldo de la cuenta de pago; si el pago fue parcial, el resto queda como vencido |

**Flujo principal**
1. Desde Vencimientos o desde la tarjeta, el integrante toca "Pagar".
2. El sistema propone el total del resumen, la cuenta de pago habitual y la fecha de hoy.
3. El integrante confirma.
4. El sistema registra el pago.

**Flujos alternativos**
- 3a. *Pago parcial:* cambia el monto. Lo que falta aparece como "quedó sin pagar".
- 3b. *El resumen trae intereses o cargos:* los carga en el mismo paso. Quedan como gasto en el área que elija.
- 3c. *Fecha futura:* el sistema no lo permite (el pago se anota el día que se hace).

## CU-06 Pagar con un cheque propio

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-18, RF-20 |
| **Precondición** | Hay una cuenta de banco registrada |
| **Postcondición** | Queda un cheque pendiente y un gasto con fecha de débito; el saldo del banco baja recién cuando se marque como debitado |

**Flujo principal**
1. En CU-02, el integrante elige "Cheque" como medio.
2. El sistema pide cuenta, número, a quién se lo dieron y la fecha de pago.
3. El integrante completa los datos y guarda.
4. El sistema registra el cheque y su gasto, en la fecha de pago.
5. Llegada la fecha, el integrante lo marca "debitado" en Cheques. El saldo del banco baja ese día.

**Flujos alternativos**
- 5a. *Se anuló:* el sistema borra el gasto y deja el cheque como anulado.

## CU-07 Gestionar un cheque recibido

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-19, RF-20 |
| **Precondición** | Hay un cheque recibido pendiente (de CU-03 o de CU-13) |
| **Postcondición** | El cheque cambia de estado y la plata queda en la cuenta que corresponda |

**Flujo principal**
1. El integrante abre el cheque en Cheques.
2. Toca "Ya lo cobramos o depositamos".
3. Elige la fecha (hoy o anterior) y la cuenta donde entró. Si lo cambió por efectivo, elige Efectivo.
4. El sistema lo marca cobrado y sube el saldo de esa cuenta.

**Flujos alternativos**
- 2a. *Lo entregaron a un tercero (endoso):* el ingreso queda; la plata no pasa por las cuentas.
- 2b. *Vino rechazado:* el sistema borra el ingreso, porque la plata no entró, y deja constancia del cheque.
- 2c. *Se marcó cobrado por error:* "Reabrir" lo vuelve a pendiente.
- 2d. *Hay que corregir datos:* cambia el número, el banco, la fecha o, si es de los camiones, el monto y el mes.

## CU-08 Registrar un pase entre cuentas

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-24, RF-25 |
| **Postcondición** | Baja una cuenta y sube la otra; el balance no cambia |

**Flujo principal**
1. En Cuentas, el integrante toca "Pasar plata".
2. Elige origen, destino, monto y fecha.
3. El sistema registra el pase.

**Flujos alternativos**
- 2a. *Compra de dólares:* el destino es la cuenta en dólares. El integrante indica cuántos dólares recibió.
- 2b. *El saldo real no coincide:* usa "Corregir saldo" en la cuenta.

## CU-09 Pagar un gasto fijo

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-26, RF-28, RF-30 |
| **Precondición** | Hay un gasto fijo activo |
| **Postcondición** | Queda el gasto del período pagado y el vencimiento avanza al siguiente período |

**Flujo principal**
1. En Vencimientos, el integrante toca "Pagar" en un gasto fijo.
2. El sistema propone monto, cuenta y fecha.
3. El integrante confirma o corrige el monto.
4. El sistema registra el gasto con su período y avanza el próximo vencimiento según la frecuencia.

**Flujos alternativos**
- 1a. *Es un sueldo:* se paga desde Sueldos, que además muestra el historial y sugiere el aguinaldo.
- 4a. *El período ya figura pagado:* la base lo rechaza (un pago por período) y el sistema lo informa.

## CU-10 Consultar el balance del mes

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-31, RF-32, RF-33, RF-34, RF-36 |

**Flujo principal**
1. El integrante abre el Resumen.
2. El sistema muestra cuánto les quedó en el mes, cuánto entró y cuánto salió, la comparación con el mes anterior y lo que vence pronto.
3. El integrante toca "Entró" o "Salió".
4. El sistema lista los movimientos que forman ese total.

**Flujos alternativos**
- 1a. *Otro mes:* cambia el mes con las flechas.
- 3a. *Por área:* entra a Casa, Estudio o Camiones y ve el resultado por categoría (y, en Camiones, por camión).

## CU-11 Buscar y corregir movimientos

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-08, RF-09 |

**Flujo principal**
1. En Movimientos, el integrante escribe un texto o usa los filtros (tipo, área, categoría, perfil).
2. El sistema muestra los movimientos del mes que coinciden.
3. El integrante toca uno, lo corrige y guarda, o lo borra.

**Flujos alternativos**
- 2a. *No está en este mes:* toca "Buscar también en los otros meses". El sistema muestra los resultados agrupados por mes.

## CU-12 Sincronizar con Mis Cargas

| | |
|---|---|
| **Actores** | Integrante de la familia; Mis Cargas |
| **Requerimientos** | RF-35, RF-36 |
| **Precondición** | El hogar cargó el código de conexión de Mis Cargas en Ajustes |
| **Postcondición** | Los fletes y gastos de los camiones de los últimos 6 meses quedan iguales a los de Mis Cargas, sin duplicados |

**Flujo principal**
1. Al abrir la app, si pasó tiempo desde la última vez, el sistema pide la sincronización. También se pide con el botón de Ajustes o de Camiones.
2. El sistema llama a la función del servidor con el rango de meses.
3. La función pide a Mis Cargas los movimientos de cada mes.
4. La función reemplaza los de esos meses por los recibidos, identificados por su referencia externa.
5. El sistema muestra el resultado actualizado en Camiones.

**Flujos alternativos**
- 3a. *Mis Cargas rechaza el código:* el sistema pide generar uno nuevo.
- 2a. *La sesión venció:* el sistema la renueva y reintenta una vez. Si sigue fallando, pide volver a entrar.

## CU-13 Anotar dónde quedó la plata de los camiones

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-37 |
| **Postcondición** | Cambian los saldos de las cuentas; el balance no cambia, porque ese resultado ya vino de Mis Cargas |

**Flujo principal**
1. En Camiones, el integrante ve "Les quedó en <mes>", lo anotado y lo que falta anotar.
2. Toca "Entró plata" y elige cómo: transferencia o efectivo, o un cheque que le dieron.
3. Carga monto, cuenta y de qué mes de viajes es.
4. El sistema baja lo que "falta anotar" y sube el saldo de la cuenta.

**Flujos alternativos**
- 2a. *Pagaron algo del camión con plata propia:* "Salió plata".
- 3a. *Es un cheque:* queda en Cheques; al cobrarlo se sigue con CU-07.
- 4a. *Se equivocó:* toca la anotación y la corrige, o la borra.
- 4b. *Anotó más de lo que dejaron los viajes:* el sistema lo marca como "anotaron de más".

## CU-14 Cargar gastos fijos automáticos

| | |
|---|---|
| **Actor** | Reloj del sistema |
| **Requerimientos** | RF-27 |

**Flujo principal**
1. Cada día, el cron de la base recorre los gastos fijos automáticos vencidos.
2. Para cada uno, registra el gasto del período y avanza el vencimiento.
3. El Resumen los muestra en "Se anotaron solos esta semana", para revisarlos.

## CU-15 Avisar vencimientos

| | |
|---|---|
| **Actor** | Reloj del sistema |
| **Requerimientos** | RF-29 |
| **Precondición** | El dispositivo activó los avisos |

**Flujo principal**
1. Cada mañana, la función de avisos busca lo que vence dentro de la anticipación elegida.
2. Envía una notificación a cada dispositivo suscripto.

## CU-16 Repartir entre áreas

| | |
|---|---|
| **Actor** | Integrante de la familia |
| **Requerimientos** | RF-11 |

**Flujo principal**
1. En "Más opciones", el integrante activa "Una parte es de otra área".
2. El sistema propone mitad y mitad con la otra área y una categoría equivalente. Si no hay ninguna equivalente, propone "Otros". El sueldo nunca se empareja con el de otra persona.
3. El integrante ajusta el porcentaje o escribe cuántos pesos van a cada área.
4. Al guardar, el sistema registra un movimiento por área, unidos por un mismo grupo. Las partes suman exactamente el total.
