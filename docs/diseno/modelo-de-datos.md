# Modelo de datos — Cuentas de la familia

> Fuente de verdad: los scripts de `supabase/` ejecutados en orden (`01_esquema.sql` … `11_integridad.sql`).
> Muchas columnas se agregan con `ALTER TABLE` en scripts posteriores; este documento describe el
> **modelo final**, es decir, la suma de todos los scripts. Entre paréntesis se indica, cuando es útil,
> el script que introduce cada elemento.

---

## 1. Introducción

"Cuentas de la familia" es una aplicación web (React + Supabase/PostgreSQL) para registrar los ingresos y
gastos de una familia en tres **áreas**: `casa`, `estudio` (la actividad profesional) y `camiones`
(un negocio de transporte cuyos resultados llegan desde un sistema externo, *Mis Cargas*).

El modelo es **multi-hogar**: cada familia es un `household` (hogar) y **toda tabla con datos tiene una
columna `household_id`**. El aislamiento entre hogares lo garantizan dos mecanismos complementarios:

- **Integridad referencial compuesta**: las claves foráneas entre tablas de datos incluyen `household_id`,
  de modo que una fila nunca puede apuntar a una fila de otro hogar (sección 4.1).
- **Seguridad a nivel de fila (RLS)**: un usuario autenticado solo ve y modifica las filas de su hogar
  (sección 5).

Un usuario pertenece a **un solo hogar** (índice único sobre `household_members.user_id`), por lo que la
función `mi_hogar()` devuelve siempre un único valor y se usa como `DEFAULT` de `household_id`.

Las tablas se agrupan en cuatro subdominios:

| Grupo | Tablas | Qué modela |
|---|---|---|
| Hogar y usuarios | `households`, `household_members`, `perfiles` | El hogar, los usuarios de Supabase Auth que lo integran y, opcionalmente, varias personas que comparten un mismo usuario. |
| Núcleo de movimientos | `movimientos`, `categorias`, `conceptos_deducibles`, `personas`, `gastos_fijos`, `por_cobrar`, `comprobantes` | Cada peso que entra o sale, su clasificación, los gastos que se repiten con vencimiento, la plata a cobrar y los archivos que respaldan un movimiento. |
| Medios de pago | `cuentas`, `cheques`, `transferencias` | Efectivo, bancos y tarjetas; cheques emitidos y recibidos; pases de plata entre cuentas (que no son ni gasto ni ingreso). |
| Integraciones y configuración | `configuracion`, `mis_cargas_conexion`, `mis_cargas_sync`, `push_suscripciones` | Parámetros por hogar (monotributo, dólares, avisos, guía), la conexión y el historial de sincronización con Mis Cargas, y las suscripciones a notificaciones Web Push. |

Además se referencia la tabla `auth.users`, propia de Supabase Auth (no se define en los scripts; solo
se la usa como destino de claves foráneas).

En total el esquema `public` tiene **17 tablas** y **184 columnas**.

---

## 2. Diagrama entidad-relación

Para que sea legible, el DER se divide en tres diagramas por subdominio. Algunas entidades aparecen en más
de un diagrama (con menos atributos) para mostrar las relaciones que cruzan subdominios; **cada relación del
esquema aparece en al menos un diagrama**. `auth_users` representa a `auth.users`.

Notación de cardinalidad (Crow's Foot de Mermaid): `||` exactamente uno, `|o` cero o uno, `o{` cero o muchos.
Una FK que admite `NULL` se dibuja con `|o` del lado referenciado.

### 2.1 Núcleo de movimientos

```mermaid
erDiagram
    households {
        uuid id PK
        text nombre
        timestamptz created_at
    }
    auth_users {
        uuid id PK "auth.users de Supabase"
    }
    conceptos_deducibles {
        uuid id PK
        uuid household_id FK
        text nombre "UNIQUE por hogar"
        int orden
        boolean activo
    }
    categorias {
        uuid id PK
        uuid household_id FK
        text area "casa, estudio, camiones"
        text tipo "ingreso, gasto"
        text nombre
        text clave
        boolean cuenta_monotributo
        uuid concepto_deducible_id FK
    }
    personas {
        uuid id PK
        uuid household_id FK
        text area "casa, estudio"
        text nombre
        text rol
        numeric sueldo_mensual "numeric(14,2)"
    }
    gastos_fijos {
        uuid id PK
        uuid household_id FK
        text area
        uuid categoria_id FK
        uuid persona_id FK
        uuid cuenta_id FK
        text concepto
        numeric monto "numeric(14,2)"
        text frecuencia
        date proximo_vencimiento
        smallint dia_del_mes
        boolean automatico
        jsonb reparto
    }
    movimientos {
        uuid id PK
        uuid household_id FK
        text tipo "ingreso, gasto"
        text area
        uuid categoria_id FK
        numeric monto "numeric(14,2), siempre en pesos"
        date fecha
        uuid creado_por FK
        uuid perfil_id FK
        text origen "manual, fijo, mis_cargas"
        uuid persona_id FK
        uuid gasto_fijo_id FK
        uuid concepto_deducible_id FK
        date periodo
        uuid cuenta_id FK
        uuid cheque_id FK
        text ref_externa
    }
    por_cobrar {
        uuid id PK
        uuid household_id FK
        text area
        text quien
        numeric monto "numeric(14,2)"
        text origen "manual, mis_cargas"
        uuid movimiento_id FK
        date cobrado_el
    }
    comprobantes {
        uuid id PK
        uuid household_id FK
        uuid movimiento_id FK
        text ruta UK "hogar/movimiento/archivo"
        text tipo "tipo MIME"
        int tamano
    }

    households ||--o{ conceptos_deducibles : "tiene"
    households ||--o{ categorias : "tiene"
    households ||--o{ personas : "tiene"
    households ||--o{ gastos_fijos : "tiene"
    households ||--o{ movimientos : "tiene"
    households ||--o{ por_cobrar : "tiene"
    households ||--o{ comprobantes : "tiene"
    conceptos_deducibles |o--o{ categorias : "sugerido en"
    conceptos_deducibles |o--o{ movimientos : "imputa"
    categorias ||--o{ gastos_fijos : "clasifica"
    categorias ||--o{ movimientos : "clasifica"
    personas |o--o{ gastos_fijos : "cobra sueldo por"
    personas |o--o{ movimientos : "asociada a"
    gastos_fijos |o--o{ movimientos : "se paga con"
    movimientos |o--o{ por_cobrar : "salda"
    movimientos ||--o{ comprobantes : "respaldado por"
    auth_users |o--o{ movimientos : "creado_por"
```

### 2.2 Cuentas, tarjetas, cheques y transferencias

```mermaid
erDiagram
    households {
        uuid id PK
    }
    auth_users {
        uuid id PK "auth.users de Supabase"
    }
    cuentas {
        uuid id PK
        uuid household_id FK
        text tipo "efectivo, banco, tarjeta"
        text nombre "UNIQUE por hogar"
        text banco
        text clase "cuenta_corriente, caja_ahorro"
        text moneda "ARS, USD"
        numeric saldo_inicial "numeric(14,2)"
        date fecha_inicial
        numeric descubierto "numeric(14,2)"
        numeric limite "numeric(14,2)"
        smallint dia_cierre
        smallint dia_vencimiento
        uuid cuenta_pago_id FK
        boolean activa
    }
    cheques {
        uuid id PK
        uuid household_id FK
        text tipo "emitido, recibido"
        uuid cuenta_id FK
        numeric monto "numeric(14,2)"
        date fecha_emision
        date fecha_pago
        text estado "pendiente, cobrado, anulado, rechazado, endosado"
        date fecha_estado
        boolean de_camiones
        text mes_camiones "aaaa-mm"
        uuid creado_por FK
    }
    transferencias {
        uuid id PK
        uuid household_id FK
        text tipo "transferencia, pago_tarjeta, cobro_camiones, pago_camiones"
        date fecha
        uuid origen_id FK
        uuid destino_id FK
        numeric monto "moneda de origen"
        numeric monto_destino "moneda de destino"
        text resumen "aaaa-mm"
        text mes_camiones "aaaa-mm"
        uuid creado_por FK
    }
    movimientos {
        uuid id PK
        uuid household_id FK
        uuid cuenta_id FK
        uuid cheque_id FK
        text moneda "ARS, USD"
        numeric monto_original
        numeric cotizacion "numeric(14,4)"
        text resumen "aaaa-mm"
        uuid compra_id "agrupa cuotas"
        smallint cuota_numero
        smallint cuotas_total
        uuid grupo_id "agrupa reparto"
    }
    gastos_fijos {
        uuid id PK
        uuid cuenta_id FK
    }

    households ||--o{ cuentas : "tiene"
    households ||--o{ cheques : "tiene"
    households ||--o{ transferencias : "tiene"
    cuentas |o--o{ cuentas : "se paga desde (cuenta_pago_id)"
    cuentas |o--o{ cheques : "emite o deposita"
    cuentas |o--o{ transferencias : "origen_id"
    cuentas |o--o{ transferencias : "destino_id"
    cuentas |o--o{ movimientos : "medio de pago"
    cuentas |o--o{ gastos_fijos : "medio de pago habitual"
    cheques |o--o{ movimientos : "representa"
    auth_users |o--o{ cheques : "creado_por"
    auth_users |o--o{ transferencias : "creado_por"
```

> `transferencias.origen_id` y `destino_id` son anulables desde `10_plata_camiones.sql`, pero una regla
> `CHECK` exige cuáles deben estar presentes según el `tipo` (sección 4.2). Por eso ambas relaciones se
> dibujan como opcionales (`|o`).

### 2.3 Hogar, perfiles, Mis Cargas y configuración

```mermaid
erDiagram
    households {
        uuid id PK
        text nombre
        timestamptz created_at
    }
    auth_users {
        uuid id PK "auth.users de Supabase"
    }
    household_members {
        uuid household_id PK, FK
        uuid user_id PK, FK "UNIQUE: un hogar por usuario"
        text nombre
        timestamptz created_at
    }
    perfiles {
        uuid id PK
        uuid household_id FK
        uuid user_id FK
        text nombre "1 a 40 caracteres"
        int orden
    }
    movimientos {
        uuid id PK
        uuid perfil_id FK
    }
    configuracion {
        uuid household_id PK, FK
        boolean monotributo_activo
        text monotributo_categoria
        numeric monotributo_tope "numeric(14,2)"
        smallint monotributo_aviso_pct
        smallint aviso_dias
        boolean usa_dolares
        numeric cotizacion_usd "numeric(14,2)"
        jsonb pasos_omitidos
        boolean guia_cerrada
        timestamptz updated_at
    }
    mis_cargas_conexion {
        uuid household_id PK, FK
        text url
        text token "no legible desde la app"
        timestamptz updated_at
    }
    mis_cargas_sync {
        uuid id PK
        uuid household_id FK
        text desde "aaaa-mm"
        text hasta "aaaa-mm"
        boolean ok
        text detalle
        timestamptz created_at
    }
    push_suscripciones {
        uuid id PK
        uuid household_id FK
        uuid user_id FK
        text endpoint UK
        text p256dh
        text auth
        text dispositivo
    }

    households ||--o{ household_members : "integrado por"
    auth_users ||--o| household_members : "pertenece a"
    households ||--o{ perfiles : "tiene"
    auth_users ||--o{ perfiles : "compartido por"
    perfiles |o--o{ movimientos : "cargado por"
    households ||--o| configuracion : "se configura con"
    households ||--o| mis_cargas_conexion : "se conecta con"
    households ||--o{ mis_cargas_sync : "registra"
    households ||--o{ push_suscripciones : "tiene"
    auth_users ||--o{ push_suscripciones : "activa"
```

---

## 3. Diccionario de datos

Convenciones de las tablas siguientes:

- **Nulo**: "No" si la columna es `NOT NULL` (o es parte de la PK), "Sí" en caso contrario.
- **Restricciones**: PK, FK (con su acción `ON DELETE`), `UNIQUE` y `CHECK` que involucran a la columna.
  Las restricciones de varias columnas se listan debajo de cada tabla.
- `mi_hogar()` y `auth.uid()` como valor por defecto significan "el hogar / el usuario de quien inserta".
- Las listas de valores de los `CHECK` se escriben como `{a, b, c}`.

### 3.1 `households` (01)

Hogar: la unidad de aislamiento de datos. Se crea desde el SQL Editor (`05_crear_hogar.sql`), no desde la app.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador del hogar. |
| nombre | text | No | — | — | Nombre del hogar (p. ej. "Familia"). |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

Trigger: `households_despues_de_crear` (AFTER INSERT) siembra los datos iniciales del hogar (sección 4.5).

### 3.2 `household_members` (01)

Relación usuario–hogar. Cada usuario de Supabase Auth pertenece como máximo a un hogar.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| household_id | uuid | No | — | PK; FK → households(id) ON DELETE CASCADE | Hogar al que pertenece. |
| user_id | uuid | No | — | PK; FK → auth.users(id) ON DELETE CASCADE; UNIQUE (índice `household_members_un_hogar_por_usuario`) | Usuario de Supabase Auth. |
| nombre | text | No | — | — | Cómo se muestra en la app ("Cargó Laura"). |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

PK compuesta: `(household_id, user_id)`.

### 3.3 `perfiles` (09)

Personas que comparten un único usuario (mail y contraseña). Tras ingresar, cada una elige quién es y lo
que carga queda a su nombre.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador del perfil. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| user_id | uuid | No | `auth.uid()` | FK → auth.users(id) ON DELETE CASCADE | Cuenta (mail) compartida por las personas del grupo. |
| nombre | text | No | — | CHECK `length(btrim(nombre)) BETWEEN 1 AND 40` | Nombre de la persona ("Joel", "Laura"). |
| orden | int | No | 0 | — | Orden de presentación. |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

Restricciones de tabla: `UNIQUE (user_id, nombre)`. Índice: `perfiles_hogar (household_id)`.

### 3.4 `conceptos_deducibles` (01)

Conceptos deducibles del Impuesto a las Ganancias. Son configurables: la app no codifica reglas impositivas.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| nombre | text | No | — | UNIQUE con household_id | Nombre del concepto (p. ej. "Alquiler de vivienda"). |
| orden | int | No | 0 | — | Orden de presentación. |
| activo | boolean | No | true | — | Si se ofrece al cargar. |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

Restricciones de tabla: `UNIQUE (household_id, nombre)`, `UNIQUE (id, household_id)` (destino de FKs compuestas).

### 3.5 `categorias` (01)

Clasificación de movimientos por área y tipo. Vienen precargadas por hogar (`03_datos_iniciales.sql`).

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| area | text | No | — | CHECK `{casa, estudio, camiones}` | Área a la que pertenece. |
| tipo | text | No | — | CHECK `{ingreso, gasto}` | Si clasifica ingresos o gastos. |
| nombre | text | No | — | UNIQUE con (household_id, area, tipo) | Nombre visible, editable. |
| clave | text | Sí | — | — | Identificador estable que usa la app para reconocer la categoría aunque se renombre (`sueldo`, `mis_cargas`, `honorarios`, `cargos_tarjeta`…). No es única. |
| orden | int | No | 0 | — | Orden de presentación. |
| activa | boolean | No | true | — | Si se ofrece al cargar. |
| cuenta_monotributo | boolean | No | false | — | Si los ingresos de esta categoría suman para el tope del monotributo. |
| concepto_deducible_id | uuid | Sí | — | FK (concepto_deducible_id, household_id) → conceptos_deducibles(id, household_id) ON DELETE SET NULL (concepto_deducible_id) | Concepto deducible que se sugiere al cargar un gasto de esta categoría. |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

Restricciones de tabla: `UNIQUE (household_id, area, tipo, nombre)`, `UNIQUE (id, household_id, area, tipo)`
(destino de FKs compuestas que obligan a que movimiento y categoría coincidan en hogar, área y tipo).

### 3.6 `personas` (01)

Personas con sueldo a cargo de la familia (secretaria del estudio, niñera de la casa).

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| area | text | No | — | CHECK `{casa, estudio}` | Área que paga el sueldo. |
| nombre | text | No | — | — | Nombre de la persona. |
| rol | text | No | — | — | Rol (p. ej. "Secretaria", "Niñera"). |
| sueldo_mensual | numeric(14,2) | No | 0 | CHECK `>= 0` | Sueldo mensual en pesos. |
| fecha_alta | date | Sí | — | — | Fecha de ingreso. |
| activa | boolean | No | true | — | Si sigue trabajando. |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |

Restricciones de tabla: `UNIQUE (id, household_id)`.

### 3.7 `gastos_fijos` (01, 06, 08)

Gastos que se repiten con vencimiento (seguro, contador, IIBB, RTO, sueldos, monotributo…). Pagar uno
genera el movimiento y corre el vencimiento al período siguiente.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| area | text | No | — | CHECK `{casa, estudio, camiones}` | Área del gasto. |
| tipo | text | No | `'gasto'` | CHECK `tipo = 'gasto'` | Siempre `gasto`; existe para poder usar la FK compuesta a `categorias`. |
| categoria_id | uuid | No | — | FK (categoria_id, household_id, area, tipo) → categorias(id, household_id, area, tipo), sin acción (NO ACTION) | Categoría del gasto. |
| concepto | text | No | — | — | Descripción ("Seguro camión"); se copia a `movimientos.nota` al pagar. |
| detalle | text | Sí | — | — | Texto corto complementario ("3 camiones", "AE 412 KT"). |
| patente | text | Sí | — | — | Patente del camión, si corresponde. |
| persona_id | uuid | Sí | — | FK (persona_id, household_id) → personas(id, household_id) ON DELETE CASCADE | Persona a la que corresponde (sueldos, aportes). |
| monto | numeric(14,2) | No | 0 | CHECK `>= 0` | Monto por período, en pesos. |
| frecuencia | text | No | `'mensual'` | CHECK `{mensual, bimestral, trimestral, cuatrimestral, semestral, anual}` | Periodicidad. |
| proximo_vencimiento | date | No | — | — | Próxima fecha de vencimiento. |
| es_impositivo | boolean | No | false | — | Si aparece en el calendario de vencimientos impositivos. |
| activo | boolean | No | true | — | Si está vigente. |
| created_at | timestamptz | No | `now()` | — | Fecha y hora de alta. |
| automatico | boolean | No | false | — | (06) Si se carga solo el día que vence (función `cargar_fijos_vencidos_de`). |
| cuenta_id | uuid | Sí | — | (08) FK `gastos_fijos_cuenta_fk`: (cuenta_id, household_id) → cuentas(id, household_id) ON DELETE SET NULL (cuenta_id) | Medio de pago con que se paga habitualmente. |
| reparto | jsonb | Sí | — | — | (08) Reparto entre áreas: `[{"area": …, "categoria_id": …, "pct": …}, …]`, que debe sumar 100 (validado en la app, no en la base). |
| dia_del_mes | smallint | Sí | — | (08) CHECK `BETWEEN 1 AND 31` | Día real de vencimiento, para que un vencimiento del 31 vuelva al 31 después de febrero. |

Restricciones de tabla: `UNIQUE (id, household_id)`.

### 3.8 `movimientos` (01, 06, 08, 09)

Cada ingreso o gasto de un área. Es la tabla central del sistema.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. No se puede cambiar (trigger). |
| tipo | text | No | — | CHECK `{ingreso, gasto}` | Da el signo del monto. |
| area | text | No | — | CHECK `{casa, estudio, camiones}` | Área. |
| categoria_id | uuid | No | — | FK (categoria_id, household_id, area, tipo) → categorias(id, household_id, area, tipo), sin acción (NO ACTION) | Categoría; debe ser del mismo hogar, área y tipo. |
| monto | numeric(14,2) | No | — | CHECK `> 0` | Importe, siempre positivo y **siempre en pesos**. |
| fecha | date | No | — | — | Día que cuenta para el mes. Con tarjeta, el vencimiento del resumen; con efectivo o banco, el día del pago. |
| nota | text | Sí | — | — | Texto libre. |
| creado_por | uuid | Sí | `auth.uid()` | FK → auth.users(id) ON DELETE SET NULL | Usuario que lo cargó; NULL en lo que cargan la sincronización con Mis Cargas o la carga automática de fijos. No se puede cambiar (trigger). |
| origen | text | No | `'manual'` | CHECK `{manual, fijo, mis_cargas}` | Cómo se generó. |
| persona_id | uuid | Sí | — | FK (persona_id, household_id) → personas(id, household_id) ON DELETE SET NULL (persona_id) | Persona asociada (sueldos). |
| gasto_fijo_id | uuid | Sí | — | FK (gasto_fijo_id, household_id) → gastos_fijos(id, household_id) ON DELETE SET NULL (gasto_fijo_id) | Gasto fijo que paga. |
| patente | text | Sí | — | — | Patente del camión. |
| concepto_deducible_id | uuid | Sí | — | FK (concepto_deducible_id, household_id) → conceptos_deducibles(id, household_id) ON DELETE SET NULL (concepto_deducible_id) | Concepto deducible de Ganancias. |
| ref_externa | text | Sí | — | UNIQUE con household_id | Identificador estable de lo que viene de afuera (`mis_cargas:2026-10:AE412KT`): re-sincronizar actualiza en lugar de duplicar. |
| created_at | timestamptz | No | `now()` | — | Alta. No se puede cambiar (trigger). |
| updated_at | timestamptz | No | `now()` | — | Última modificación (la actualiza el trigger). |
| periodo | date | Sí | — | (06) Índice único parcial con (gasto_fijo_id, area) | Vencimiento del gasto fijo que cubre este pago. |
| cuenta_id | uuid | Sí | — | (08) FK `movimientos_cuenta_fk`: (cuenta_id, household_id) → cuentas(id, household_id) ON DELETE SET NULL (cuenta_id) | Con qué se pagó o dónde entró. |
| moneda | text | No | `'ARS'` | (08) CHECK `movimientos_moneda_ok` | Moneda original de la operación (`ARS` o `USD`). |
| monto_original | numeric(14,2) | Sí | — | (08) CHECK `movimientos_moneda_ok` | Importe en dólares, si `moneda = 'USD'`. |
| cotizacion | numeric(14,4) | Sí | — | (08) CHECK `movimientos_moneda_ok` | Cotización usada para pasar a pesos, si `moneda = 'USD'`. |
| fecha_compra | date | Sí | — | (08) | Día real de la compra o de la entrega del cheque cuando no coincide con `fecha`. |
| resumen | text | Sí | — | (08) CHECK `movimientos_resumen_ok`: formato `aaaa-mm` | Tarjeta: resumen en que cae (mes en que vence). |
| compra_id | uuid | Sí | — | (08) sin FK | Agrupa las cuotas de una misma compra. |
| cuota_numero | smallint | Sí | — | (08) CHECK `movimientos_cuotas_ok` | Número de cuota. |
| cuotas_total | smallint | Sí | — | (08) CHECK `movimientos_cuotas_ok` | Cantidad total de cuotas (máx. 120). |
| grupo_id | uuid | Sí | — | (08) sin FK | Agrupa las partes de un gasto repartido entre áreas. |
| cheque_id | uuid | Sí | — | (08) FK `movimientos_cheque_fk`: (cheque_id, household_id) → cheques(id, household_id) ON DELETE CASCADE | Cheque con que se pagó o cobró. |
| perfil_id | uuid | Sí | — | (09, 11) FK compuesta (perfil_id, household_id) → perfiles ON DELETE SET NULL (perfil_id) | Persona que lo cargó cuando el usuario es compartido. |

Restricciones de tabla: `UNIQUE (household_id, ref_externa)`; CHECKs `movimientos_moneda_ok`,
`movimientos_resumen_ok`, `movimientos_cuotas_ok` (sección 4.2).

Índices: `movimientos_hogar_fecha (household_id, fecha)`; `movimientos_persona (persona_id)` parcial;
`movimientos_un_pago_por_periodo` UNIQUE `(gasto_fijo_id, periodo, area)` parcial;
`movimientos_cuenta (cuenta_id, fecha)`, `movimientos_resumen (cuenta_id, resumen)`,
`movimientos_compra (compra_id)`, `movimientos_grupo (grupo_id)`, `movimientos_cheque (cheque_id)`, todos parciales
(`WHERE … IS NOT NULL`).

### 3.9 `por_cobrar` (06)

Plata ya ganada que todavía no entró (honorarios, deudas de dadores de carga). No suma al resumen hasta que
se cobra; al cobrarla se carga el ingreso y se marca la fila.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| area | text | No | — | CHECK `{casa, estudio, camiones}` | Área. |
| quien | text | No | — | — | Cliente del estudio o dador de carga. |
| detalle | text | Sí | — | — | Descripción. |
| monto | numeric(14,2) | No | — | CHECK `> 0` | Importe a cobrar. |
| fecha_estimada | date | Sí | — | — | Cuándo se espera cobrar. |
| origen | text | No | `'manual'` | CHECK `{manual, mis_cargas}` | Cómo se generó. |
| ref_externa | text | Sí | — | UNIQUE con household_id | Identificador estable de lo sincronizado. |
| movimiento_id | uuid | Sí | — | (11) FK compuesta (movimiento_id, household_id) → movimientos ON DELETE SET NULL (movimiento_id) | Ingreso que la saldó. |
| cobrado_el | date | Sí | — | — | Día en que se cobró. |
| created_at | timestamptz | No | `now()` | — | Alta. |

Restricciones de tabla: `UNIQUE (household_id, ref_externa)`.

### 3.10 `comprobantes` (06)

Metadatos de los archivos (fotos o PDF) que respaldan un movimiento. El archivo vive en el bucket privado
`comprobantes` de Supabase Storage, en la ruta `{household_id}/{movimiento_id}/{nombre}`.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| movimiento_id | uuid | No | — | (11) FK compuesta (movimiento_id, household_id) → movimientos ON DELETE CASCADE | Movimiento que respalda. |
| ruta | text | No | — | UNIQUE | Ruta del objeto en Storage. |
| tipo | text | No | — | — | Tipo MIME del archivo. |
| tamano | int | Sí | — | — | Tamaño en bytes. |
| created_at | timestamptz | No | `now()` | — | Alta. |

Índice: `comprobantes_movimiento (movimiento_id)`. El bucket admite hasta 10 MB por archivo y los tipos
`image/jpeg`, `image/png`, `image/webp`, `image/heic`, `application/pdf`.

### 3.11 `cuentas` (08)

Medios de pago: efectivo, cuentas bancarias y tarjetas de crédito.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| tipo | text | No | — | CHECK `{efectivo, banco, tarjeta}` | Clase de medio de pago. |
| nombre | text | No | — | UNIQUE con household_id | Nombre visible ("Galicia", "Visa Galicia"). |
| banco | text | Sí | — | — | Entidad bancaria. |
| clase | text | Sí | — | CHECK `{cuenta_corriente, caja_ahorro}` | Tipo de cuenta bancaria. |
| moneda | text | No | `'ARS'` | CHECK `{ARS, USD}`; CHECK `tipo <> 'tarjeta' OR moneda = 'ARS'` | Moneda de la cuenta. Las tarjetas son siempre en pesos. |
| saldo_inicial | numeric(14,2) | No | 0 | — | Efectivo y banco: plata que había en `fecha_inicial`. Tarjeta: deuda que ya traía. |
| fecha_inicial | date | No | — | — | Los movimientos anteriores no tocan el saldo (ya están en `saldo_inicial`). |
| descubierto | numeric(14,2) | Sí | — | CHECK `IS NULL OR >= 0` | Banco: descubierto autorizado. |
| limite | numeric(14,2) | Sí | — | CHECK `IS NULL OR >= 0` | Tarjeta: límite de compra. |
| dia_cierre | smallint | Sí | — | CHECK `IS NULL OR BETWEEN 1 AND 31` | Tarjeta: día de cierre del resumen. |
| dia_vencimiento | smallint | Sí | — | CHECK `IS NULL OR BETWEEN 1 AND 31` | Tarjeta: día de vencimiento del resumen. |
| cuenta_pago_id | uuid | Sí | — | FK (cuenta_pago_id, household_id) → cuentas(id, household_id) ON DELETE SET NULL (cuenta_pago_id) | Cuenta con la que se suele pagar el resumen (solo sugerencia). |
| activa | boolean | No | true | — | Si se ofrece al cargar. |
| orden | int | No | 0 | — | Orden de presentación. |
| created_at | timestamptz | No | `now()` | — | Alta. |

Restricciones de tabla: `UNIQUE (household_id, nombre)`, `UNIQUE (id, household_id)`,
`CHECK (tipo <> 'tarjeta' OR moneda = 'ARS')`.

### 3.12 `cheques` (08, 10)

Cheques emitidos (los que entrega la familia) y recibidos.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| tipo | text | No | — | CHECK `{emitido, recibido}` | Sentido del cheque. |
| cuenta_id | uuid | Sí | — | FK (cuenta_id, household_id) → cuentas(id, household_id) ON DELETE SET NULL (cuenta_id) | Emitido: cuenta de la que sale. Recibido: dónde se depositó (vacío mientras está en cartera). |
| banco | text | Sí | — | — | Recibido: banco del cheque. |
| numero | text | Sí | — | — | Número de cheque. |
| monto | numeric(14,2) | No | — | CHECK `> 0` | Importe. |
| fecha_emision | date | Sí | — | — | Fecha de emisión. |
| fecha_pago | date | No | — | — | Fecha de pago (desde cuándo se puede cobrar). |
| contraparte | text | Sí | — | — | A quién se le dio o quién lo entregó. |
| estado | text | No | `'pendiente'` | CHECK `{pendiente, cobrado, anulado, rechazado, endosado}` | Estado del cheque. |
| fecha_estado | date | Sí | — | — | Fecha del último cambio de estado. |
| nota | text | Sí | — | — | Texto libre. |
| creado_por | uuid | Sí | `auth.uid()` | FK → auth.users(id) ON DELETE SET NULL | Usuario que lo cargó. Lo fija la base al insertar y no se puede cambiar (trigger `autoria_fija`, 11). |
| created_at | timestamptz | No | `now()` | — | Alta. |
| de_camiones | boolean | No | false | (10) — | Cheque de los camiones: no tiene gasto ni ingreso atado (ya lo cuenta Mis Cargas); solo mueve el saldo al cobrarse o debitarse. |
| mes_camiones | text | Sí | — | (10) CHECK `IS NULL OR` formato `aaaa-mm` | Mes de viajes al que corresponde. |

Restricciones de tabla: `UNIQUE (id, household_id)`. Índice: `cheques_pendientes (household_id, fecha_pago)
WHERE estado = 'pendiente'`.

### 3.13 `transferencias` (08, 10)

Pases de plata entre cuentas (transferencias, extracciones, depósitos, compra/venta de dólares, pago del
resumen de la tarjeta) y, desde el script 10, entradas y salidas de la plata de los camiones. No son
gastos ni ingresos: la plata cambia de lugar.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| tipo | text | No | `'transferencia'` | CHECK `transferencias_tipo_check`: `{transferencia, pago_tarjeta, cobro_camiones, pago_camiones}` | Clase de pase. |
| fecha | date | No | — | — | Día del pase. |
| origen_id | uuid | Sí (desde 10) | — | FK (origen_id, household_id) → cuentas(id, household_id) ON DELETE CASCADE; CHECK `transferencias_lados_check` | Cuenta de la que sale la plata. |
| destino_id | uuid | Sí (desde 10) | — | FK (destino_id, household_id) → cuentas(id, household_id) ON DELETE CASCADE; CHECK `transferencias_lados_check` | Cuenta a la que entra. |
| monto | numeric(14,2) | No | — | CHECK `> 0` | Importe en la moneda de la cuenta de origen. |
| monto_destino | numeric(14,2) | No | — | CHECK `> 0` | Importe en la moneda de la cuenta de destino (difiere de `monto` solo en cambios ARS↔USD). |
| resumen | text | Sí | — | CHECK `IS NULL OR` formato `aaaa-mm` | `pago_tarjeta`: resumen pagado. |
| nota | text | Sí | — | — | Texto libre. |
| creado_por | uuid | Sí | `auth.uid()` | FK → auth.users(id) ON DELETE SET NULL | Usuario que lo cargó. Lo fija la base al insertar y no se puede cambiar (trigger `autoria_fija`, 11). |
| created_at | timestamptz | No | `now()` | — | Alta. |
| mes_camiones | text | Sí | — | (10) CHECK `IS NULL OR` formato `aaaa-mm` | Mes de viajes al que corresponde la anotación. |

Restricciones de tabla: `CHECK (origen_id <> destino_id)`, `transferencias_tipo_check`,
`transferencias_lados_check`. Índices: `transferencias_origen (origen_id)`, `transferencias_destino (destino_id)`.

### 3.14 `configuracion` (01, 06, 08)

Una fila por hogar con sus parámetros.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| household_id | uuid | No | `mi_hogar()` | PK; FK → households(id) ON DELETE CASCADE | Hogar. |
| monotributo_activo | boolean | No | false | — | Si se controla el tope del monotributo. |
| monotributo_categoria | text | Sí | — | — | Categoría del monotributo. |
| monotributo_tope | numeric(14,2) | Sí | — | CHECK `IS NULL OR > 0` | Tope anual de facturación (se carga a mano porque ARCA lo actualiza seguido). |
| monotributo_aviso_pct | smallint | No | 80 | CHECK `BETWEEN 1 AND 100` | Porcentaje del tope a partir del cual se avisa. |
| updated_at | timestamptz | No | `now()` | — | Última modificación. |
| aviso_dias | smallint | No | 2 | (06) CHECK `BETWEEN 0 AND 15` | Días de anticipación para avisar un vencimiento. |
| usa_dolares | boolean | No | false | (08) — | Si el hogar opera en dólares. |
| cotizacion_usd | numeric(14,2) | Sí | — | (08) CHECK `IS NULL OR > 0` | Cotización de referencia del dólar. |
| pasos_omitidos | jsonb | No | `'[]'::jsonb` | (08) CHECK `jsonb_typeof = 'array'` (11) | Lista de claves de los pasos de la guía marcados como "listo" o "no lo usamos", p. ej. `["cheques"]`. |
| guia_cerrada | boolean | No | false | (08) — | Si se cerró la guía de primeros pasos. |

### 3.15 `mis_cargas_conexion` (04)

Credenciales de la integración con Mis Cargas. Tiene RLS activado y **ninguna política**: desde el
navegador no se puede leer; solo la Edge Function `sincronizar-mis-cargas` (con la *service role*) la lee.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| household_id | uuid | No | — | PK; FK → households(id) ON DELETE CASCADE | Hogar. |
| url | text | No | — | Debe empezar con `https://` (validado por `guardar_conexion_mis_cargas`, no por un CHECK) | Dirección de la API de Mis Cargas. |
| token | text | No | — | — | Token de acceso. |
| updated_at | timestamptz | No | `now()` | — | Última modificación. |

### 3.16 `mis_cargas_sync` (04)

Historial de sincronizaciones con Mis Cargas. Lo escribe la Edge Function; los miembros solo lo leen.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | — | FK → households(id) ON DELETE CASCADE | Hogar. |
| desde | text | No | — | — | Primer mes sincronizado (`aaaa-mm`, sin CHECK). |
| hasta | text | No | — | — | Último mes sincronizado. |
| ok | boolean | No | — | — | Si terminó bien. |
| detalle | text | Sí | — | — | Mensaje o error. |
| created_at | timestamptz | No | `now()` | — | Momento de la sincronización. |

Índice: `mis_cargas_sync_hogar (household_id, created_at DESC)`.

### 3.17 `push_suscripciones` (06)

Una fila por navegador o celular en el que alguien activó los avisos Web Push.

| Columna | Tipo | Nulo | Por defecto | Restricciones | Descripción |
|---|---|---|---|---|---|
| id | uuid | No | `gen_random_uuid()` | PK | Identificador. |
| household_id | uuid | No | `mi_hogar()` | FK → households(id) ON DELETE CASCADE | Hogar. |
| user_id | uuid | No | `auth.uid()` | FK → auth.users(id) ON DELETE CASCADE | Usuario dueño de la suscripción. |
| endpoint | text | No | — | UNIQUE | URL del servicio de push del navegador. |
| p256dh | text | No | — | — | Clave pública de la suscripción (Web Push). |
| auth | text | No | — | — | Secreto de autenticación de la suscripción (Web Push). |
| dispositivo | text | Sí | — | — | Descripción del dispositivo. |
| created_at | timestamptz | No | `now()` | — | Alta. |

### 3.18 Resumen de columnas

| Tabla | Columnas | | Tabla | Columnas |
|---|---|---|---|---|
| households | 3 | | por_cobrar | 12 |
| household_members | 4 | | comprobantes | 7 |
| perfiles | 6 | | cuentas | 17 |
| conceptos_deducibles | 6 | | cheques | 17 |
| categorias | 11 | | transferencias | 13 |
| personas | 9 | | configuracion | 11 |
| gastos_fijos | 19 | | mis_cargas_conexion | 4 |
| movimientos | 30 | | mis_cargas_sync | 7 |
| | | | push_suscripciones | 8 |
| **Total** | | | | **184** |

---

## 4. Reglas de integridad

### 4.1 Claves compuestas `(id, household_id)`: las FK no cruzan hogares

Una FK simple `movimientos.cuenta_id → cuentas.id` permitiría que un movimiento del hogar A apunte a una
cuenta del hogar B (bastaría con conocer el uuid). Para impedirlo a nivel de esquema, cada tabla referenciada
declara un `UNIQUE (id, household_id)` (redundante con la PK, pero necesario como destino de la FK) y la FK
se define sobre el par:

```sql
FOREIGN KEY (cuenta_id, household_id) REFERENCES public.cuentas (id, household_id)
```

Así la base exige que la fila referenciada tenga **el mismo `household_id`**. Tablas con `UNIQUE (id, household_id)`:
`conceptos_deducibles`, `personas`, `gastos_fijos`, `cuentas`, `cheques`.

`categorias` va un paso más allá: `UNIQUE (id, household_id, area, tipo)`, y `movimientos` y `gastos_fijos`
la referencian con `(categoria_id, household_id, area, tipo)`. Esto garantiza que un gasto de "camiones" solo
use una categoría de gastos de "camiones" del mismo hogar. Para poder usar esa FK, `gastos_fijos` tiene una
columna `tipo` fija en `'gasto'`.

FK compuestas existentes:

| Tabla origen | Columnas | Destino |
|---|---|---|
| categorias | (concepto_deducible_id, household_id) | conceptos_deducibles |
| gastos_fijos | (categoria_id, household_id, area, tipo) | categorias |
| gastos_fijos | (persona_id, household_id) | personas |
| gastos_fijos | (cuenta_id, household_id) | cuentas |
| movimientos | (categoria_id, household_id, area, tipo) | categorias |
| movimientos | (persona_id, household_id) | personas |
| movimientos | (gasto_fijo_id, household_id) | gastos_fijos |
| movimientos | (concepto_deducible_id, household_id) | conceptos_deducibles |
| movimientos | (cuenta_id, household_id) | cuentas |
| movimientos | (cheque_id, household_id) | cheques |
| cuentas | (cuenta_pago_id, household_id) | cuentas |
| cheques | (cuenta_id, household_id) | cuentas |
| transferencias | (origen_id, household_id) | cuentas |
| transferencias | (destino_id, household_id) | cuentas |
| por_cobrar (11) | (movimiento_id, household_id) | movimientos |
| comprobantes (11) | (movimiento_id, household_id) | movimientos |
| movimientos (11) | (perfil_id, household_id) | perfiles |

Desde `11_integridad.sql` no hay excepciones: las tres últimas eran FK simples hasta ese script
(`movimientos` y `perfiles` suman `UNIQUE (id, household_id)` para poder referenciarlas así).

### 4.2 Restricciones CHECK relevantes

| Regla | Dónde | Expresión / significado |
|---|---|---|
| Montos positivos | `movimientos.monto`, `por_cobrar.monto`, `cheques.monto`, `transferencias.monto`, `transferencias.monto_destino` | `> 0`. En `movimientos` el signo lo da `tipo`, no el monto. |
| Montos no negativos | `personas.sueldo_mensual`, `gastos_fijos.monto`, `cuentas.descubierto`, `cuentas.limite` | `>= 0` (los dos últimos, o NULL). |
| Dominios cerrados | `area`, `tipo`, `origen`, `frecuencia`, `estado`, `moneda`, `clase` | Listas de valores con `IN (…)` (sección 3). |
| Formato de mes `aaaa-mm` | `movimientos.resumen`, `transferencias.resumen`, `transferencias.mes_camiones`, `cheques.mes_camiones` | `~ '^\d{4}-(0[1-9]\|1[0-2])$'`: cuatro dígitos, guion y mes 01–12. Al ser texto con ceros a la izquierda, se ordena y compara lexicográficamente (lo aprovecha `resumenes_tarjetas`). |
| Cuotas | `movimientos_cuotas_ok` | Ambas nulas, o ambas presentes con `1 <= cuota_numero <= cuotas_total <= 120`. |
| Moneda y cotización | `movimientos_moneda_ok` | `moneda = 'ARS'` ⇒ `monto_original` y `cotizacion` nulos; `moneda = 'USD'` ⇒ ambos presentes y `> 0`. Los `IS NOT NULL` son explícitos porque un CHECK que evalúa a NULL se considera satisfecho. Cualquier otra moneda queda rechazada. |
| Tarjetas en pesos | `cuentas` | `tipo <> 'tarjeta' OR moneda = 'ARS'`. |
| Días de tarjeta | `cuentas.dia_cierre`, `cuentas.dia_vencimiento`, `gastos_fijos.dia_del_mes` | `BETWEEN 1 AND 31`. |
| Tipos de transferencia | `transferencias_tipo_check` | `{transferencia, pago_tarjeta, cobro_camiones, pago_camiones}`. |
| Lados de la transferencia | `transferencias_lados_check` | `cobro_camiones`: solo destino (`origen_id` NULL); `pago_camiones`: solo origen (`destino_id` NULL); `transferencia` y `pago_tarjeta`: ambos lados. |
| Origen distinto de destino | `transferencias` | `origen_id <> destino_id`. |
| Gasto fijo es gasto | `gastos_fijos.tipo` | `tipo = 'gasto'`. |
| Configuración | `configuracion` | `monotributo_tope > 0`, `monotributo_aviso_pct` 1–100, `aviso_dias` 0–15, `cotizacion_usd > 0`. |
| Perfil | `perfiles.nombre` | Entre 1 y 40 caracteres sin contar espacios de los bordes. |
| Datos según el tipo de cuenta (11) | `cuentas_datos_de_banco`, `cuentas_datos_de_tarjeta` | `clase` y `descubierto` solo en bancos; `limite`, `dia_cierre` y `dia_vencimiento` solo en tarjetas. |
| Meses de Mis Cargas (11) | `mis_cargas_sync_meses` | `desde` y `hasta` con formato `aaaa-mm` y `desde <= hasta` (NOT VALID: no revisa el historial anterior). |
| Pago de tarjeta con resumen (11) | `transferencias_pago_tarjeta_con_resumen` | `tipo = 'pago_tarjeta'` ⇒ `resumen` presente (NOT VALID). |
| Pasos omitidos (11) | `configuracion_pasos_omitidos_lista` | `pasos_omitidos` es un arreglo JSON. |

### 4.3 Índices únicos con semántica de negocio

| Índice / restricción | Tabla | Regla que garantiza |
|---|---|---|
| `household_members_un_hogar_por_usuario (user_id)` | household_members | Un usuario pertenece a un solo hogar; `mi_hogar()` es determinístico. |
| `movimientos_un_pago_por_periodo (gasto_fijo_id, periodo, area) WHERE gasto_fijo_id IS NOT NULL AND periodo IS NOT NULL` | movimientos | Un gasto fijo no se paga dos veces el mismo vencimiento, ni aunque dos personas lo carguen a la vez o el cron corra dos veces. Incluye `area` (desde 08) porque un fijo repartido genera una fila por área. La función de carga automática lo usa con `ON CONFLICT … DO NOTHING`. |
| `UNIQUE (household_id, ref_externa)` | movimientos, por_cobrar | Idempotencia de la sincronización con Mis Cargas: re-sincronizar actualiza en lugar de duplicar. |
| `UNIQUE (household_id, nombre)` | conceptos_deducibles, cuentas | Sin nombres repetidos dentro de un hogar. |
| `UNIQUE (household_id, area, tipo, nombre)` | categorias | Sin categorías repetidas; permite el `ON CONFLICT DO NOTHING` de la siembra. |
| `UNIQUE (user_id, nombre)` y (11) `UNIQUE (household_id, nombre)` | perfiles | Sin perfiles repetidos en la cuenta ni en el hogar ("Cargó Joel" es una sola persona). |
| (11) `categorias_clave_unica (household_id, area, tipo, clave) WHERE clave IS NOT NULL` | categorias | La app busca categorías por área, tipo y clave ("Otros" de la casa, "sueldo" del estudio): esa búsqueda da siempre una sola. Las dos `mis_cargas` de camiones no chocan porque tienen distinto `tipo`. |
| `UNIQUE (ruta)` | comprobantes | Un registro por objeto de Storage. |
| `UNIQUE (endpoint)` | push_suscripciones | Una suscripción por navegador. |

### 4.4 Acciones ON DELETE

| Acción | Relaciones | Por qué |
|---|---|---|
| CASCADE desde `households` | Todas las tablas con `household_id` | Borrar un hogar elimina todos sus datos; no quedan filas huérfanas de un hogar inexistente. |
| CASCADE desde `auth.users` | `household_members.user_id`, `perfiles.user_id`, `push_suscripciones.user_id` | Si se elimina el usuario, se van su membresía, sus perfiles y sus suscripciones. |
| SET NULL desde `auth.users` | `movimientos.creado_por`, `cheques.creado_por`, `transferencias.creado_por` | Los datos económicos se conservan aunque se borre el usuario que los cargó. |
| SET NULL (solo la columna propia) | `movimientos.persona_id`, `gasto_fijo_id`, `concepto_deducible_id`, `cuenta_id`; `categorias.concepto_deducible_id`; `gastos_fijos.cuenta_id`; `cuentas.cuenta_pago_id`; `cheques.cuenta_id` | Borrar el dato referenciado no borra el movimiento: solo se pierde el vínculo. Se usa la sintaxis `ON DELETE SET NULL (columna)` de PostgreSQL 15+; sin la lista de columnas, Postgres intentaría poner también `household_id` en NULL (que es parte de la FK compuesta y es NOT NULL). |
| SET NULL (solo la columna propia, 11) | `movimientos.perfil_id`, `por_cobrar.movimiento_id` | Si se borra el perfil, el movimiento vuelve a mostrar el nombre del usuario; si se borra el ingreso, la deuda por cobrar queda sin vínculo. |
| CASCADE | `movimientos.cheque_id` → cheques | Borrar un cheque borra el gasto o ingreso que representaba. |
| CASCADE | `comprobantes.movimiento_id` → movimientos | Borrar un movimiento borra los metadatos de sus comprobantes (el objeto en Storage lo borra la app). |
| CASCADE | `gastos_fijos.persona_id` → personas | Borrar una persona borra sus gastos fijos (sueldo, aportes); a su vez, los movimientos de esos fijos quedan con `gasto_fijo_id` en NULL. |
| CASCADE | `transferencias.origen_id` / `destino_id` → cuentas | Borrar una cuenta borra los pases en los que participa. |
| NO ACTION (por omisión) | `movimientos.categoria_id`, `gastos_fijos.categoria_id` | No se puede borrar una categoría en uso; hay que desactivarla (`activa = false`). |

### 4.5 Triggers

| Trigger | Tabla / momento | Función | Efecto |
|---|---|---|---|
| `movimientos_antes_de_actualizar` | movimientos, BEFORE UPDATE, por fila | `movimientos_antes_de_actualizar()` | Restaura `household_id`, `creado_por` y `created_at` con los valores anteriores (inmutables) y fija `updated_at = now()`. Impide mover un movimiento a otro hogar o cambiar quién lo cargó. |
| `perfiles_validar` (11) | perfiles, BEFORE INSERT OR UPDATE | `perfiles_validar()` (SECURITY DEFINER) | Exige que `user_id` sea miembro de `household_id`; en UPDATE mantiene hogar, cuenta y alta. |
| `gastos_fijos_validar` (11) | gastos_fijos, BEFORE INSERT OR UPDATE OF reparto, household_id | `gastos_fijos_validar()` | Valida el JSON `reparto`: al menos dos partes, áreas distintas, porcentajes `> 0` que suman 100 y categorías de gastos del hogar y del área de cada parte. Mismas reglas que `repartoValido()`. |
| `movimientos_moneda_de_cuenta` (11) | movimientos, BEFORE INSERT OR UPDATE OF cuenta_id, moneda | `movimientos_moneda_de_cuenta()` | Un movimiento en efectivo o banco va en la moneda de la cuenta (las tarjetas son en pesos y aceptan compras en dólares). |
| `cuentas_antes_de_actualizar` (11) | cuentas, BEFORE UPDATE | `cuentas_antes_de_actualizar()` | Mantiene hogar y alta, y no deja cambiar la moneda de una cuenta que ya tiene movimientos, pases o cheques. |
| `cheques_autoria`, `transferencias_autoria` (11) | cheques / transferencias, BEFORE INSERT OR UPDATE | `autoria_fija()` | Al insertar, `creado_por = auth.uid()` (si hay usuario); al actualizar, mantiene hogar, autor y alta. |
| `transferencias_validar` (11) | transferencias, BEFORE INSERT OR UPDATE OF tipo, origen_id, destino_id | `transferencias_validar()` | `pago_tarjeta` va de una cuenta (no tarjeta) a una tarjeta; los demás pases no tocan tarjetas. |
| `households_despues_de_crear` | households, AFTER INSERT, por fila | `households_despues_de_crear()` (SECURITY DEFINER) | Llama a `sembrar_hogar(NEW.id)`: crea la fila de `configuracion`, los conceptos deducibles de ejemplo y las categorías por defecto de las tres áreas, y vincula categorías con conceptos deducibles sugeridos. |

---

## 5. Seguridad a nivel de fila (RLS)

### 5.1 Principio

Todas las tablas de `public` tienen `ENABLE ROW LEVEL SECURITY`. Con RLS activa y sin una política que lo
permita, una operación no afecta ninguna fila. La regla general es: **un usuario autenticado solo lee y
escribe filas cuyo `household_id` es el de un hogar del que es miembro**. El rol `anon` no tiene ninguna política.

### 5.2 Funciones auxiliares

| Función | Devuelve | Definición | Por qué SECURITY DEFINER |
|---|---|---|---|
| `mi_hogar()` | uuid | `household_id` de `household_members` donde `user_id = auth.uid()`. | Las políticas de otras tablas consultan `household_members`; si la función corriera con los permisos del usuario, se dispararía la política de `household_members`, que a su vez llama a `es_miembro()`: recursión infinita. Con SECURITY DEFINER (y `search_path = public` fijado) se lee la tabla sin RLS. |
| `es_miembro(p_household uuid)` | boolean | Si existe una fila en `household_members` con ese hogar y `user_id = auth.uid()`. | Ídem. |
| `es_miembro_de_ruta(p_ruta text)` | boolean | Si el usuario es miembro del hogar indicado por el primer tramo de la ruta (`split_part(ruta, '/', 1)`). Compara como texto para que una ruta mal formada devuelva `false` en lugar de un error de conversión. | Ídem; se usa en las políticas de `storage.objects`. |

`mi_hogar()` cumple además un rol de conveniencia: es el `DEFAULT` de `household_id`, por lo que la app no
necesita enviar el hogar al insertar.

### 5.3 Políticas por tabla

| Tabla | Política | Operaciones | Condición |
|---|---|---|---|
| households | "miembros ven su hogar" | SELECT | `es_miembro(id)` |
| household_members | "miembros ven a los otros miembros" | SELECT | `es_miembro(household_id)` |
| conceptos_deducibles, categorias, personas, gastos_fijos, configuracion, por_cobrar, cuentas, cheques, transferencias, perfiles | "miembros del hogar" | ALL | USING y WITH CHECK `es_miembro(household_id)` |
| movimientos | "miembros leen movimientos" | SELECT | `es_miembro(household_id)` |
| movimientos | "miembros cargan movimientos" | INSERT | `es_miembro(household_id) AND creado_por = auth.uid()`: nadie puede cargar un movimiento firmado por otro. |
| movimientos | "miembros editan movimientos" | UPDATE | USING y WITH CHECK `es_miembro(household_id)` (el trigger impide cambiar hogar y autor). |
| movimientos | "miembros borran movimientos" | DELETE | `es_miembro(household_id)` |
| comprobantes | "miembros del hogar" | ALL | USING `es_miembro(household_id)`; WITH CHECK además exige `split_part(ruta, '/', 1) = household_id::text` (la ruta del archivo corresponde al hogar). |
| push_suscripciones | "cada uno sus avisos" | ALL | USING `user_id = auth.uid()`; WITH CHECK `user_id = auth.uid() AND es_miembro(household_id)`. Cada usuario ve solo sus propias suscripciones. |
| mis_cargas_sync | "miembros ven las sincronizaciones" | SELECT | `es_miembro(household_id)`. Solo la Edge Function (service role, que saltea RLS) escribe. |
| mis_cargas_conexion | *(ninguna, a propósito)* | — | Ni lectura ni escritura desde la app. Se escribe solo a través de `guardar_conexion_mis_cargas()`. |
| storage.objects (bucket `comprobantes`) | "comprobantes: miembros leen / suben / borran" | SELECT / INSERT / DELETE | `bucket_id = 'comprobantes' AND es_miembro_de_ruta(name)` |

`households` y `household_members` no tienen políticas de escritura: se crean desde el SQL Editor con
`05_crear_hogar.sql`, nunca desde la app.

### 5.4 Funciones SECURITY DEFINER y permisos (GRANT/REVOKE)

Una función SECURITY DEFINER corre con los privilegios de su dueño y, por lo tanto, saltea RLS. Por eso todas
fijan `SET search_path = public` (evita que un objeto homónimo en otro esquema las secuestre) y se les quita
el permiso de ejecución a `PUBLIC`/`anon`, otorgándolo solo a quien corresponde:

| Función | SECURITY DEFINER | Ejecutable por | Controles internos |
|---|---|---|---|
| `mi_hogar()` | Sí | authenticated, service_role | Solo devuelve el hogar del propio usuario. |
| `es_miembro(uuid)` | Sí | authenticated, service_role | Solo responde por el propio usuario. |
| `es_miembro_de_ruta(text)` | Sí | authenticated | Ídem. |
| `sembrar_hogar(uuid)` | Sí | nadie de anon/authenticated (REVOKE); la invoca el trigger | — |
| `households_despues_de_crear()` | Sí | función de trigger | — |
| `guardar_conexion_mis_cargas(text, text)` | Sí | authenticated | Opera solo sobre `mi_hogar()`; exige `https://`; token vacío borra la conexión. |
| `estado_mis_cargas()` | Sí | authenticated | Devuelve el estado de la conexión del propio hogar **sin el token**. |
| `cargar_fijos_vencidos()` | Sí | authenticated | Procesa solo `mi_hogar()`. |
| `cargar_fijos_vencidos_de(uuid)` | Sí | service_role (REVOKE a anon y authenticated) | Recibe cualquier hogar: por eso no se expone a la app. |
| `cargar_fijos_vencidos_todos()` | Sí | service_role (REVOKE a anon y authenticated) | La ejecuta pg_cron. |
| `saldos_cuentas()` | **No** (invoker) | authenticated, service_role | Corre con los permisos de quien llama: la RLS limita las cuentas al propio hogar. |
| `resumenes_tarjetas(text)` | **No** (invoker) | authenticated, service_role | Ídem. |

---

## 6. Funciones y tareas programadas

### 6.1 Funciones

| Función | Script | Entradas | Salida | Propósito |
|---|---|---|---|---|
| `mi_hogar()` | 01 | — | uuid | Hogar del usuario autenticado. Default de `household_id` y base de RLS. |
| `es_miembro(p_household)` | 01 | uuid | boolean | Si el usuario es miembro del hogar. Base de las políticas. |
| `movimientos_antes_de_actualizar()` | 01 | (trigger) | trigger | Inmutabilidad de hogar/autor/alta y sello `updated_at`. |
| `sembrar_hogar(p_household)` | 03 | uuid | void | Carga configuración, conceptos deducibles y categorías por defecto sin duplicar ni pisar cambios (`ON CONFLICT DO NOTHING`). |
| `households_despues_de_crear()` | 03 | (trigger) | trigger | Siembra el hogar recién creado. |
| `guardar_conexion_mis_cargas(p_url, p_token)` | 04 | text, text | void | Crea, actualiza o (con token vacío) borra la conexión con Mis Cargas del propio hogar. |
| `estado_mis_cargas()` | 04 | — | tabla (conectado boolean, url text, ultima_sync timestamptz, ultima_ok boolean, ultimo_detalle text) | Estado de la conexión y de la última sincronización, sin exponer el token. |
| `hoy_argentina()` | 06 | — | date | Fecha actual en `America/Argentina/Buenos_Aires` (el servidor está en UTC). |
| `siguiente_vencimiento(p_fecha, p_frecuencia)` | 06 | date, text | date | Suma 1, 2, 3, 4, 6 o 12 meses según la frecuencia (por omisión, 1). Si el mes destino es más corto, queda en su último día. Espejo de `siguienteVencimiento()` en `src/lib/calculos.js`. |
| `cargar_fijos_vencidos_de(p_household)` | 06, reemplazada en 08 y en 11 | uuid | int | Genera los movimientos de los gastos fijos automáticos vencidos de un hogar (uno por período atrasado, tope 24), con medio de pago, resumen de tarjeta y reparto entre áreas; avanza `proximo_vencimiento`. Bloquea con `FOR UPDATE SKIP LOCKED` y usa el índice único para no duplicar. Devuelve cuántos períodos cargó. Desde 11, en un fijo repartido cada parte lleva el concepto deducible de su categoría y la persona queda en la parte de su área; si la cuenta es de otra moneda, se carga sin cuenta. |
| `cargar_fijos_vencidos()` | 06 | — | int | Lo anterior, para el hogar de quien llama. La invoca la app al abrir. |
| `cargar_fijos_vencidos_todos()` | 06 | — | int | Lo anterior, para todos los hogares. La invoca el cron diario. |
| `es_miembro_de_ruta(p_ruta)` | 06 | text | boolean | Autorización sobre objetos de Storage según el primer tramo de la ruta. |
| `resumen_de(p_fecha, p_cierre, p_vencimiento)` | 08 | date, smallint, smallint | text `aaaa-mm` | Resumen de tarjeta en que cae una compra (se nombra por el mes en que vence). Sin días cargados, el mes siguiente. Espejo de `resumenDe()` en `src/lib/cuentas.js`. |
| `ajustar_dia(p_fecha, p_dia)` | 08 | date, smallint | date | Lleva la fecha al día `p_dia` de su mes (o al último día si el mes es más corto). Con `p_dia` nulo, devuelve la fecha tal cual. |
| `vencimiento_de_resumen(p_resumen, p_dia)` | 08 | text, smallint | date | Día en que vence un resumen `aaaa-mm` (día 10 si no se indica). Espejo de `vencimientoDeResumen()`. |
| `saldos_cuentas()` | 08, reemplazada en 10 | — | tabla (cuenta_id uuid, saldo numeric, cheques_pendientes numeric) | Saldo de cada cuenta visible. **Efectivo/banco**: saldo inicial + ingresos − gastos (desde `fecha_inicial` hasta hoy; lo pagado con cheque, solo si está cobrado; en cuentas USD se usa `monto_original`) − transferencias salientes + entrantes + cheques de camiones cobrados. **Tarjeta**: deuda total, incluidas cuotas futuras (saldo inicial + consumos − devoluciones + pases salientes − pagos recibidos). `cheques_pendientes`: emitidos no debitados. Espejo de `calcularSaldos()`. |
| `version_esquema()` | 11 | — | int | Último script aplicado (11). 06 y 08 lo miran para no reinstalar versiones viejas de sus funciones si se vuelven a correr. |
| `resumenes_tarjetas(p_desde)` | 08 | text `aaaa-mm` | tabla (cuenta_id uuid, resumen text, total numeric, cantidad int) | Total neto (gastos − devoluciones) y cantidad de movimientos por tarjeta y resumen, desde un mes en adelante. |

No hay vistas (`CREATE VIEW`) en el esquema: los cálculos agregados se exponen como funciones que devuelven
tablas (`RETURNS TABLE`), invocables desde la app vía `rpc()`.

### 6.2 Tareas programadas (pg_cron, `07_cron.sql`)

| Job | Cron (UTC) | Hora Argentina | Acción |
|---|---|---|---|
| `cargar-fijos-vencidos` | `5 9 * * *` | 06:05 | `SELECT public.cargar_fijos_vencidos_todos()` |
| `recordatorios-diarios` | `0 12 * * *` | 09:00 | `net.http_post` (pg_net) a la Edge Function `recordatorios-diarios` con el encabezado `x-cron-secret`. |

---

## 7. Convenciones

- **Identificadores**: todas las PK son `uuid` generadas con `gen_random_uuid()`, salvo las tablas 1:1 con el
  hogar (`configuracion`, `mis_cargas_conexion`), cuya PK es `household_id`, y `household_members`, con PK
  compuesta `(household_id, user_id)`.
- **Montos**: `numeric(14,2)` en la base (nunca `float`, para evitar errores de redondeo como 0,1 + 0,2 ≠ 0,3).
  Excepciones: `movimientos.cotizacion` es `numeric(14,4)` (`configuracion.monotributo_tope` pasó a `numeric(14,2)` en 11).
  En la app, toda suma se hace en **centavos enteros** (`aCentavos(monto) = Math.round(monto * 100)` y
  `aPesos(centavos) = centavos / 100`, en `src/lib/calculos.js`) para que los totales cierren exactos. En
  `movimientos`, `monto` es siempre en pesos; el importe en dólares y la cotización se guardan aparte.
- **Fechas**: las fechas de calendario (pago, vencimiento, cobro) son `date`, no `timestamptz`, y **ninguna tiene
  `DEFAULT current_date`**: el servidor está en UTC y a las 22 h de Argentina ya es el día siguiente. La fecha la
  envía siempre la app con el día que ve el usuario; en el servidor se usa `hoy_argentina()`. Los instantes de
  auditoría (`created_at`, `updated_at`) son `timestamptz` con `DEFAULT now()`.
- **Meses**: los períodos mensuales (`resumen`, `mes_camiones`, `desde`/`hasta`) son `text` con formato `aaaa-mm`.
- **Dominios**: los enumerados son `text` con `CHECK (… IN (…))`, no tipos `ENUM` de PostgreSQL.
- **Nombres**: tablas y columnas en español, en minúscula y con guion bajo; booleanos como adjetivos (`activa`,
  `automatico`) y FKs con sufijo `_id`.
- **Scripts re-ejecutables**: `CREATE … IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS` antes de
  crear, y `ADD CONSTRAINT` protegidos con un chequeo en `pg_constraint`.
- **Datos de prueba**: `supabase/pruebas/cargar_datos_de_prueba.sql` carga datos inventados en un hogar real
  (identificado por el mail de un miembro). Todas las filas de prueba tienen un `id` que empieza con
  `da7a0000-` (p. ej. `da7a0000-0000-4000-8000-ffffffffffff`), lo que permite detectarlas
  (`id::text LIKE 'da7a0000-%'`) y borrarlas con `borrar_datos_de_prueba.sql` sin tocar los datos reales, las
  categorías, los perfiles ni lo sincronizado desde Mis Cargas. Ambos scripts corren dentro de una transacción.

---

## 8. Observaciones sobre el esquema y cómo se resolvieron

Al relevar los scripts para este documento aparecieron diez inconsistencias. Todas se corrigen en
`11_integridad.sql`, con su prueba en `supabase/tests/integridad_test.sql` ("INTEGRIDAD OK").

| # | Observación | Corrección |
|---|---|---|
| 1 | `por_cobrar.movimiento_id`, `comprobantes.movimiento_id` y `movimientos.perfil_id` eran FK simples: la base no impedía apuntar a un movimiento o perfil de otro hogar (la verificación de FK no pasa por RLS). | FK compuestas `(…, household_id)`; `movimientos` y `perfiles` suman `UNIQUE (id, household_id)`. |
| 2 | `perfiles` era único por usuario, no por hogar, y nada exigía que `user_id` fuera miembro del hogar. | `UNIQUE (household_id, nombre)` y trigger `perfiles_validar`. |
| 3 | El comentario de `pasos_omitidos` describía un objeto, pero el default y la app usan un arreglo. | Comentario corregido y CHECK de arreglo. |
| 4 | La carga automática de un fijo repartido no copiaba `persona_id` ni `concepto_deducible_id`; dos partes de la misma área se perdían en silencio; el JSON no se validaba. | `cargar_fijos_vencidos_de()` copia el concepto de cada categoría y la persona en la parte de su área (la app y el modo demo hacen lo mismo al pagar a mano); trigger `gastos_fijos_validar`. |
| 5 | Volver a correr 06 después de 08 reinstalaba una función con un `ON CONFLICT` sin índice; volver a correr 08 después de 10 reinstalaba `saldos_cuentas()` sin los cheques de camiones. | 06 y 08 crean esas funciones dentro de un bloque que no hace nada si un script posterior ya se aplicó (columna `gastos_fijos.reparto`, columna `cheques.de_camiones`, función `version_esquema()`). Probado: correr 03, 06, 08, 09 y 10 después de 11 deja las versiones nuevas. |
| 6 | Un movimiento en pesos imputado a una cuenta en dólares no movía el saldo y no daba error. | Trigger `movimientos_moneda_de_cuenta`; además, una cuenta con movimientos no puede cambiar de moneda. |
| 7 | `cheques.creado_por` y `transferencias.creado_por` se podían falsear al insertar y cambiar después. | Trigger `autoria_fija` (mismo criterio que `movimientos`). |
| 8 | Sin CHECK para los meses de `mis_cargas_sync`, los datos según el tipo de cuenta y el pago de tarjeta. | CHECK nuevos (sección 4.2) y trigger `transferencias_validar`. |
| 9 | `monotributo_tope` era `numeric(16,2)`. | Pasa a `numeric(14,2)`. |
| 10 | `categorias.clave` no era única y la app busca por área, tipo y clave. | Índice único parcial `categorias_clave_unica`; si un hogar tenía duplicadas, la clave queda en la más vieja. La siembra pasa a `ON CONFLICT DO NOTHING` sin destino para no chocar con el índice. |

Queda una observación de diseño, sin cambio: los CHECK marcados NOT VALID no revisan las filas anteriores a
11 (solo el historial de sincronizaciones y pagos de tarjeta viejos).
