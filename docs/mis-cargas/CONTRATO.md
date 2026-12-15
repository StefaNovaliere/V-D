# Contrato: Mis Cargas → Cuentas de la familia

Para pasarle a la sesión que maneja el repositorio de **Mis Cargas**. Describe
lo que la app familiar necesita de Mis Cargas y cómo lo va a pedir.

> Pedido para la sesión de Mis Cargas: **el endpoint `ingreso-mensual` y la
> llave ya existen; hay que ampliarlo para que, además del saldo por camión,
> devuelva el detalle de movimientos (punto 3).** Antes de escribir código,
> contestá las preguntas del punto 7. No cambies el cálculo de los viajes ni
> ninguna pantalla.

## 1. Qué dato se necesita

**Todos los movimientos de plata de los camiones**: cada flete que entró y
cada cosa que se le descontó o gastó (comisión del chofer, comisión del
transporte, combustible, peajes, adelantos, reparaciones, lo que Mis Cargas
tenga cargado), con su fecha y su patente. Los clientes quieren ver en la app
familiar el detalle completo, no solo el resultado.

Además, como control, el **saldo del dueño por mes y por patente**: el mismo
número que Mis Cargas le muestra al dueño como resultado del mes
(`calcularTotalesMensuales(mes).saldoFinal`), separado por patente.

La regla que une las dos cosas: para cada mes y patente,
**suma de ingresos − suma de gastos del detalle = `saldo_dueno`**.

La app familiar solo lee. No necesita tarifas, kilómetros ni datos del chofer.

> Hoy el endpoint devuelve solo `patentes` (el saldo). Lo que hay que agregar
> es la lista `movimientos` dentro de cada mes. La app familiar ya acepta las
> dos formas: mientras `movimientos` no venga, sigue mostrando un número por
> camión; cuando empiece a venir, lo reemplaza por el detalle, sin tocar nada
> más.

## 2. Pedido

```
GET {URL}?desde=aaaa-mm&hasta=aaaa-mm
Authorization: Bearer {LLAVE}
```

- `{URL}`: dirección HTTPS fija del endpoint (hoy:
  `https://<proyecto>.supabase.co/functions/v1/ingreso-mensual`).
- `{LLAVE}`: la llave de integración del dueño de los camiones. La genera él
  desde Mis Cargas y la pega en la app familiar (Ajustes → Mis Cargas). La app
  familiar la guarda del lado del servidor y no la vuelve a mostrar.
- `desde` y `hasta`: meses `aaaa-mm`, los dos incluidos, `desde <= hasta`.
  La app pide como mucho 24 meses por llamada; lo normal son 3 (el mes en curso
  y los dos anteriores) una vez por día y cuando tocan "Actualizar".
- La llamada sale de una Edge Function de Supabase (servidor a servidor), no
  del navegador: no hace falta CORS. Espera hasta 20 segundos.

## 3. Respuesta correcta (HTTP 200, JSON)

```json
{
  "meses": [
    {
      "mes": "2027-01",
      "patentes": [
        { "patente": "AE 412 KT", "saldo_dueno": 700000, "viajes": 1, "viajes_sin_saldo": 0 }
      ],
      "movimientos": [
        { "id": "viaje:8f3a:flete", "fecha": "2027-01-14", "patente": "AE 412 KT",
          "tipo": "ingreso", "concepto": "Flete", "monto": 1000000,
          "detalle": "Rosario → Córdoba · Cargill" },
        { "id": "viaje:8f3a:comision_chofer", "fecha": "2027-01-14", "patente": "AE 412 KT",
          "tipo": "gasto", "concepto": "Comisión del chofer", "monto": 150000,
          "detalle": "Rosario → Córdoba" },
        { "id": "gasto:c21d", "fecha": "2027-01-14", "patente": "AE 412 KT",
          "tipo": "gasto", "concepto": "Combustible", "monto": 150000,
          "detalle": "YPF Ruta 9" }
      ]
    }
  ]
}
```

### `meses[]`

| Campo | Tipo | Obligatorio | Significado |
|---|---|---|---|
| `mes` | texto `aaaa-mm` | sí | Mes al que Mis Cargas imputa esos viajes. |
| `patentes` | lista | sí | El saldo del dueño por camión (control). Puede ser `[]`. |
| `movimientos` | lista | sí, desde esta versión | El detalle del mes. Si el mes no tuvo nada, `[]`. Si **no viene la clave**, la app entiende que el endpoint todavía es el viejo y usa solo `patentes`. |

### `meses[].patentes[]`

| Campo | Tipo | Obligatorio | Significado |
|---|---|---|---|
| `patente` | texto | sí | Tal como está cargada en Mis Cargas. |
| `saldo_dueno` | número | sí | Pesos, hasta 2 decimales, punto decimal. Puede ser negativo. |
| `viajes` | entero | no | Cantidad de viajes del mes. |
| `viajes_sin_saldo` | entero | no | Viajes todavía sin saldo calculado. |

### `meses[].movimientos[]`

| Campo | Tipo | Obligatorio | Significado |
|---|---|---|---|
| `id` | texto | sí | Identificador **estable y único** de ese movimiento para ese usuario. Tiene que ser el mismo en cada pedido mientras el movimiento exista (por ejemplo `viaje:<id del viaje>:flete`, `viaje:<id>:comision_chofer`, `gasto:<id del gasto>`). Hasta 120 caracteres. Con él la app actualiza en vez de duplicar, y borra lo que deja de venir. |
| `fecha` | texto `aaaa-mm-dd` | sí | Día del viaje o del gasto. Tiene que caer dentro de `mes`; si no, la app lo anota el último día de `mes`. |
| `patente` | texto | sí | El camión. Igual que en `patentes`. |
| `tipo` | `"ingreso"` o `"gasto"` | sí | Desde el punto de vista del dueño: `ingreso` es plata que le entra, `gasto` es lo que se le descuenta o paga. |
| `concepto` | texto | sí | El nombre del rubro tal como lo ve el usuario en Mis Cargas, en singular y con mayúscula inicial: `Flete`, `Comisión del chofer`, `Comisión del transporte`, `Combustible`, `Peaje`, o el tipo de gasto que corresponda. La app lo usa como categoría: si no existe una con ese nombre, la crea. Por eso tiene que ser un conjunto **chico y estable** de nombres, no un texto libre por movimiento. |
| `monto` | número | sí | Pesos, **positivo**, hasta 2 decimales, punto decimal. Los movimientos en cero no se mandan. |
| `afecta_saldo` | booleano | no | Por defecto `true`. Mandar `false` en los gastos del camión que Mis Cargas registra pero **no** descuenta de `saldo_dueno`. Igual entran en la app familiar como gasto; solo quedan fuera del control del punto 1. |
| `detalle` | texto | no | Lo que ayude a reconocerlo: origen y destino, dador, número de remito, estación de servicio. Hasta 200 caracteres. |

### Reglas

1. **Cierra con el saldo.** Para cada `mes` y `patente`:
   `Σ ingresos − Σ gastos` de los `movimientos` que afectan el saldo =
   `saldo_dueno`. Si no cierra por
   $ 1 o más, la app carga la diferencia en una fila aparte, visible para el
   cliente ("Diferencia entre el detalle y el saldo de Mis Cargas"). Lo ideal
   es que nunca aparezca.
2. **Va toda la plata que salió o entró por el camión.** Los gastos que
   Mis Cargas descuenta del saldo del dueño van normales. Los gastos del
   camión que Mis Cargas registra pero no descuenta de ese saldo **también
   van**, con `"afecta_saldo": false`. Lo que no es plata del dueño (hoy, el
   gasto de tipo "Kilos descontados", que no le resta nada) no va.
3. **Cada respuesta es la foto completa** de los meses pedidos. La app borra
   lo que tenía de esos meses y ya no viene. No hay que devolver respuestas
   parciales con HTTP 200.
4. **Idempotente y sin efectos**: pedir dos veces lo mismo no cambia nada en
   Mis Cargas (como mucho, la fecha de último uso de la llave).
5. El mes se corta igual que en las pantallas de Mis Cargas (hoy, en UTC con
   `mesDeFecha()`), para que coincida con lo que ve el dueño. Los gastos de un
   viaje van en el mes de ese viaje.
6. Solo se devuelven los camiones del usuario dueño de la llave.
7. Si un viaje o un gasto se edita o se borra, el próximo pedido ya lo refleja.
8. `por_cobrar`, si ya se devuelve, puede seguir: hoy la app no lo usa.

### Acordado con Mis Cargas

Lo que quedó definido después de su respuesta (el detalle está en
`RESPUESTA_APP_FAMILIAR.md`):

- **Por viaje**: `viaje:<id>:flete` (con IVA incluido), `viaje:<id>:comision_chofer`,
  `viaje:<id>:comision_transporte`, `gasto:<id>` por cada gasto del viaje y,
  si el saldo guardado no coincide con el detalle, `viaje:<id>:ajuste` con el
  concepto `Ajuste de saldo`.
- **Gastos del camión** (los que no son de un viaje): `gasto_camion:<id>`, con
  su fecha propia y `"afecta_saldo": false`. `saldo_dueno` sigue siendo el
  resultado de los viajes.
- **Conceptos de viaje**: `Flete`, `Comisión del chofer`,
  `Comisión del transporte`, `Gasoil`, `Peaje`, `TelePase`, `Playa`, `Comida`,
  `Gomería`, `Reparación`, `Varios`, `Ajuste de saldo`. Los de gastos del
  camión son texto libre.
- **Afuera**: `Kilos descontados`, adelantos y reintegros al chofer.
- Llave `mc_` + 64 hexadecimales. Llave inválida: siempre 401.
- Más de 24 meses por pedido: 400.
- Un mes sin viajes solo viene si tiene gastos del camión.

## 4. Errores

| HTTP | Cuándo | Qué hace la app familiar |
|---|---|---|
| 400 | `desde`/`hasta` faltan o no son `aaaa-mm` | Lo registra como falla. |
| 401 o 403 | Falta la llave, es inválida o fue revocada | Muestra "El token de Mis Cargas no es válido o fue revocado" y pide generar otro. |
| 5xx | No se pudo calcular | Lo registra como falla y conserva los datos anteriores. Reintenta al otro día. |

El cuerpo de un error es `{ "error": "texto corto" }`. Cualquier respuesta 200
sin una lista en `meses` se trata como falla.

## 5. Seguridad

- La llave identifica a **un** usuario de Mis Cargas y solo sirve para este
  endpoint de lectura. No da acceso a la sesión ni a otras tablas.
- Del lado de Mis Cargas se guarda solo el hash de la llave; se puede revocar
  y generar otra sin afectar el resto.
- Siempre por HTTPS. La llave viaja solo en el encabezado `Authorization`,
  nunca en la dirección.

## 6. Cómo lo usa la app familiar

Cada elemento de `movimientos` se guarda como un ingreso o un gasto del área
Camiones, con su fecha, su patente y la categoría que diga `concepto`. No se
pueden editar a mano: siempre manda lo que diga Mis Cargas. Los clientes los
ven en la lista de movimientos, los pueden buscar y filtrar, y suman al
resultado del mes de los camiones.

Lo que **no** pasa por Mis Cargas (seguros, patentes, impuestos, sueldos fijos,
cuotas) lo cargan ellos aparte en la app familiar. Por eso es clave saber con
exactitud qué manda Mis Cargas: lo que venga por acá no lo tienen que cargar de
nuevo.

## 7. Qué necesito que me contestes

1. La dirección exacta del endpoint y que acepta `desde` y `hasta` como arriba.
2. Que la llave que ya está expuesta se manda como `Authorization: Bearer …`
   (y qué prefijo tiene, por ejemplo `mc_`).
3. **De dónde sale cada movimiento**: qué columnas de `viajes` y de `gastos`
   vas a usar para armar `movimientos`, y qué `id` y qué `concepto` le ponés a
   cada uno.
4. **La lista completa de conceptos** que pueden aparecer (los tipos de gasto
   que existen hoy en Mis Cargas), y cuáles quedan afuera por no afectar el
   saldo del dueño.
5. Cómo comprobaste que el detalle cierra con `saldo_dueno`: un test o una
   consulta que lo verifique para un mes real, incluido el caso en que el
   saldo guardado en el viaje difiere del cálculo de respaldo
   (`calcularSaldoFinal()`).
6. Si hay un límite de pedidos, de meses o de tamaño por llamada.
7. Un ejemplo real de respuesta para un mes con viajes (con los montos
   cambiados si hace falta).

Cambios permitidos en Mis Cargas para esto: la función SQL que arma la
respuesta y la Edge Function `ingreso-mensual`. Nada de pantallas ni del
cálculo de los viajes. El SQL lo corro yo; no lo ejecutes contra ninguna base.

## 8. Fuera de este contrato

Los cambios internos de Mis Cargas que se hablaron con el cliente (la planilla,
el corte del "5 de febrero") van por separado: no afectan este intercambio
mientras `saldo_dueno` y los movimientos sigan significando lo mismo.
