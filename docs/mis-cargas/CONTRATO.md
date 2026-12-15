# Contrato: Mis Cargas → Cuentas de la familia

Para pasarle a la sesión que maneja el repositorio de **Mis Cargas**. Describe
lo único que la app familiar necesita de Mis Cargas y cómo lo va a pedir. Si lo
que ya está expuesto cumple esto, no hay que tocar nada; si difiere en algo,
hay que avisar la diferencia (o ajustar el endpoint) antes de conectar.

> Pedido para la sesión de Mis Cargas: **verificá el endpoint y la llave que ya
> existen contra este contrato y contestá punto por punto qué cumple y qué no.**
> No cambies el cálculo de los viajes ni ninguna pantalla. Si algo no coincide,
> decí qué devolvés hoy y proponé el cambio mínimo.

## 1. Qué dato se necesita

El **saldo del dueño por mes y por patente**: lo que le quedó limpio a cada
camión en cada mes calendario, ya descontado lo que Mis Cargas descuenta
(comisiones, adelantos, gastos del viaje). Es el mismo número que Mis Cargas le
muestra al dueño como resultado del mes (`calcularTotalesMensuales(mes).saldoFinal`),
separado por patente.

La app familiar no necesita viajes, dadores, choferes ni tarifas. Solo lee.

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
        { "patente": "AE 412 KT", "saldo_dueno": 1250000.50, "viajes": 9, "viajes_sin_saldo": 0 },
        { "patente": "AC 930 LM", "saldo_dueno": -80000, "viajes": 2, "viajes_sin_saldo": 1 }
      ]
    }
  ]
}
```

| Campo | Tipo | Obligatorio | Significado |
|---|---|---|---|
| `meses` | lista | sí | Un elemento por mes con datos. Un mes sin viajes puede no venir o venir con `patentes: []`. |
| `meses[].mes` | texto `aaaa-mm` | sí | Mes calendario de la **fecha del viaje**. |
| `meses[].patentes[].patente` | texto | sí | La patente tal como está cargada en Mis Cargas. Tiene que ser **estable**: es la clave con la que se reemplaza el dato en cada actualización. |
| `meses[].patentes[].saldo_dueno` | número | sí | En **pesos**, con hasta 2 decimales, punto decimal, sin separador de miles. Puede ser **negativo** (el camión dio pérdida ese mes). |
| `meses[].patentes[].viajes` | entero | no | Cantidad de viajes del mes (se muestra como detalle). |
| `meses[].patentes[].viajes_sin_saldo` | entero | no | Viajes todavía sin saldo calculado, si ese concepto existe. |
| `por_cobrar` | lista | no | Hoy la app familiar **no la usa**. Si ya se devuelve, no molesta. |

Reglas que la app familiar da por ciertas:

1. **Cada respuesta es la foto completa** de los meses pedidos. La app
   reemplaza lo que tenía: si una patente deja de venir para un mes, borra ese
   ingreso. Por eso no hay que devolver respuestas parciales con HTTP 200.
2. **Idempotente y sin efectos**: pedir dos veces lo mismo no cambia nada en
   Mis Cargas (como mucho, la fecha de último uso de la llave).
3. El mes se corta igual que en las pantallas de Mis Cargas (hoy, en UTC con
   `mesDeFecha()`), para que el número coincida con el que ve el dueño.
4. Solo se devuelven los camiones del usuario dueño de la llave.
5. Si un viaje se edita o se borra, el próximo pedido ya refleja el cambio.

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

Por cada `mes` + `patente` guarda **un ingreso** en el área Camiones, categoría
"Mis Cargas", con fecha en el último día de ese mes (o un gasto, si el saldo es
negativo). Ese ingreso no se puede editar a mano: siempre manda lo que diga Mis
Cargas. Los gastos de los camiones que **no** pasan por Mis Cargas (seguros,
patentes, sueldos, repuestos) se cargan aparte en la app familiar.

Importante para no contar dos veces: si un gasto ya está descontado dentro de
`saldo_dueno`, no hay que cargarlo de nuevo en la app familiar. Por eso
necesito que me confirmes **exactamente qué resta `saldo_dueno`** (comisión del
chofer, comisión del transporte, adelantos, combustible, peajes, otros gastos
del viaje) y qué no.

## 7. Qué necesito que me confirmes

1. La dirección exacta del endpoint y que acepta `desde` y `hasta` como arriba.
2. Que la llave que ya está expuesta se manda como `Authorization: Bearer …`
   (y qué prefijo tiene, por ejemplo `mc_`).
3. Que la respuesta tiene la forma del punto 3 (nombres de campos incluidos).
4. La lista de lo que `saldo_dueno` ya tiene descontado.
5. Si hay un límite de pedidos o de meses por llamada.
6. Un ejemplo real de respuesta para un mes con viajes (con los montos
   cambiados si hace falta).

## 8. Fuera de este contrato

Los cambios internos de Mis Cargas que se hablaron con el cliente (la planilla,
el corte del "5 de febrero") van por separado: no afectan este intercambio
mientras `saldo_dueno` por mes y patente siga significando lo mismo.
