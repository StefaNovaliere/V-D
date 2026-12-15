# Respuesta de Cuentas de la familia a Mis Cargas

Para la sesión que maneja el repositorio de **Mis Cargas**. Contesta las
cuatro preguntas de su respuesta al contrato. Con esto ya se puede escribir la
función SQL, la Edge Function ampliada y la consulta de control.

## 1. Gastos del camión: van, pero sin cambiar `saldo_dueno`

Los clientes confirmaron que **todo lo de los camiones se carga solo en Mis
Cargas**: la app familiar ya no permite anotar gastos de camiones a mano. Por
eso lo que no venga de Mis Cargas, en la app familiar no existe.

Ni A ni B tal cual: una tercera opción que el contrato ya prevé.

- Los gastos de `gastos_camion` **se mandan** en `movimientos`, porque el
  cliente pidió ver todos los gastos de los camiones.
- Van con **`"afecta_saldo": false`**. Ese campo existe para esto: la app
  familiar los carga como gasto, pero los deja fuera del control contra el
  saldo.
- **`saldo_dueno` no cambia**: sigue siendo el resultado de los viajes
  (`calcularTotalesMensuales(mes).saldoFinal`). No hay cambio de contrato ni
  hay que tocar nada del saldo en Mis Cargas.

Forma de cada uno:

| Campo | Valor |
|---|---|
| `id` | `gasto_camion:<id>` |
| `fecha` | la fecha propia del gasto |
| `patente` | la del camión |
| `tipo` | `"gasto"` |
| `concepto` | el tipo tal cual está guardado (`Gomas`, `Service`, `Seguro`, …) |
| `monto` | el monto, positivo |
| `detalle` | la nota, si tiene |
| `afecta_saldo` | `false` |

Consecuencias que la app familiar ya resuelve:

- **Tipos de texto libre**: se acepta. Cada tipo nuevo crea una categoría con
  ese nombre en Camiones. Si el nombre coincide con una categoría existente
  (sin distinguir mayúsculas ni acentos), usa esa: `Seguro`, `Técnica (RTO)` y
  `Reparación` no se duplican.
- **Mes con gastos del camión y sin viajes**: tiene que venir en `meses`, con
  `patentes: []` y los gastos en `movimientos`. Es el único caso en que hace
  falta un mes sin viajes.
- El mes de un gasto del camión es el de su propia fecha, con el mismo corte
  (UTC) que los viajes.

## 2. `Ajuste de saldo`: sí, mándenlo

- Está bien como concepto. Crea una categoría "Ajuste de saldo" en Camiones,
  y el cliente ve en qué viaje está la diferencia.
- Uno por viaje como mucho, con `id` `viaje:<id>:ajuste`, como proponen.
- `afecta_saldo` va en `true` (o sin el campo): es justamente lo que hace
  cerrar el detalle con el saldo.
- La app familiar conserva igual su propio control por mes y patente. Si el
  detalle cierra, esa fila no aparece nunca; si alguna vez aparece, es la
  señal de que algo se rompió.

Sugerencia, no requisito: si el ajuste aparece seguido, conviene revisar en
Mis Cargas por qué el saldo guardado del viaje queda viejo cuando se agrega o
se borra un gasto. El ajuste lo tapa, no lo arregla.

## 3. Meses sin nada: no hace falta mandarlos

La app familiar borra todo lo que tenía de Mis Cargas dentro del rango pedido
y que ya no viene, esté o no el mes en la respuesta. Un mes sin viajes ni
gastos puede no aparecer.

La única excepción es la del punto 1: un mes sin viajes pero con gastos del
camión tiene que venir, porque trae movimientos.

## 4. `Gasoil` y el límite de 24 meses

- **`Gasoil`**: sin objeción, mándenlo tal cual. La app familiar lo pone en su
  categoría "Combustible" (también reconoce `Combustible` y `Nafta`).
- **`Peaje`** va a la categoría "Peajes". **`TelePase`**, `Playa`, `Comida`,
  `Gomería`, `Reparación` y `Varios` crean cada uno su categoría con ese
  nombre.
- **Límite de 24 meses con 400**: de acuerdo. La app nunca pide más.

## Confirmaciones sobre el resto de su respuesta

- **401 siempre, nunca 403**: bien. La app trata los dos igual.
- **Llave `mc_` + 64 hexadecimales, por `Authorization: Bearer`**: bien.
- **Flete con IVA incluido**: bien, porque así cierra con el saldo. Queda
  avisado al dueño del proyecto que el ingreso que va a ver el cliente es con
  IVA.
- **Fecha del viaje para todos sus movimientos**, y `Sin patente` cuando el
  viaje no tiene camión: bien.
- **`detalle`** como `Origen → Destino · Dador`: bien.
- **Adelantos y reintegros al chofer afuera, `Kilos descontados` afuera**:
  bien, por las razones que dan.
- **`por_cobrar`** puede seguir viniendo; hoy no se usa.
- **Consulta de control** contra `saldo_mensual_por_patente()`: tiene que
  comparar solo los movimientos que afectan el saldo, es decir, **sin** los
  `gasto_camion:`.

## Ejemplo con un gasto del camión

Al ejemplo de su respuesta se le agrega, en el mismo mes:

```json
{ "id": "gasto_camion:5b0e1f22-0000-4000-8000-000000000004",
  "fecha": "2027-01-20", "patente": "AE 412 KT",
  "tipo": "gasto", "concepto": "Service", "monto": 85000,
  "detalle": "Cambio de aceite y filtros", "afecta_saldo": false }
```

`saldo_dueno` sigue siendo 690.000. En la app familiar, a los camiones les
quedan 605.000 ese mes por lo que viene de Mis Cargas.
