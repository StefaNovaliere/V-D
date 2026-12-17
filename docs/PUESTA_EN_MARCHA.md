# Puesta en marcha: lo que hay que hacer a mano

## 1. Decidir con la clienta (antes de tocar Mis Cargas)

- [ ] ¿El ingreso limpio de los camiones va **con o sin IVA**? Hoy se trae el
      saldo del dueño de Mis Cargas, que lo incluye.
- [ ] Un mes en que un camión dio negativo, ¿se carga como gasto? Así está
      hecho.
- [ ] Repasar las interpretaciones del alcance del README: "repetir",
      "+ Nueva", filtros, editar y borrar, recuperar contraseña.

## 2. Supabase de esta app (proyecto nuevo, separado del de Mis Cargas)

- [ ] Crear el proyecto (región São Paulo, la más cercana).
- [ ] Authentication → Sign In / Providers → **desactivar "Allow new users to
      sign up"**. Las cuentas las creás vos; así nadie se registra solo.
- [ ] Authentication → Users → Add user (con "Auto Confirm User"), una para
      cada uno.
- [ ] SQL Editor: correr `supabase/01_esquema.sql`, `02_rls.sql`,
      `03_datos_iniciales.sql` y `04_mis_cargas.sql`, en ese orden.
- [ ] Editar los dos emails y los nombres en `05_crear_hogar.sql` y correrlo.
- [ ] Correr `supabase/tests/rls_test.sql`: tiene que mostrar `RLS OK`.
- [ ] Desplegar la Edge Function, con la CLI de Supabase:
      ```bash
      supabase login
      supabase link --project-ref <ref-del-proyecto-nuevo>
      supabase functions deploy sincronizar-mis-cargas
      ```
- [ ] Copiar la Project URL y la anon key (Settings → API).

## 3. Vercel

- [ ] Mergear la rama `claude/loving-wozniak-6jwo1o` a `main`.
- [ ] Importar el repo `V-D` en Vercel (framework Vite).
- [ ] Environment Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- [ ] Deploy. Entrar con las dos cuentas desde el celular y la computadora.

## 4. Mis Cargas

- [ ] Pasarle `docs/mis-cargas/PROMPT_SESION_MIS_CARGAS.md` a la sesión del
      repositorio de Mis Cargas y revisar lo que haga.
- [ ] En el Supabase **de Mis Cargas**: correr
      `supabase/integracion_app_familiar.sql`.
- [ ] Desplegar el endpoint: `supabase functions deploy ingreso-mensual --no-verify-jwt`
      (con la CLI linkeada al proyecto de Mis Cargas).
- [ ] Desplegar Mis Cargas (Vercel) para que aparezca la sección nueva en
      Ajustes.

## 5. Conectar las dos apps

- [ ] En Mis Cargas, **con la cuenta que tiene los camiones**: Ajustes →
      "Token para la app familiar" → Generar token. Copiar el token y la
      dirección del endpoint.
- [ ] En Cuentas de la familia: Ajustes → Mis Cargas → pegar la dirección y el
      token → Conectar. La app trae los últimos 6 meses.
- [ ] Comparar Camiones → Ingreso limpio con el resumen mensual de Mis Cargas:
      tienen que dar lo mismo, patente por patente.

## 6. Entrega a la familia

- [ ] Pasarles el link y sus contraseñas.
- [ ] Instalarla en los dos celulares: en Android, Chrome → "Agregar a la
      pantalla principal"; en iPhone, Safari → Compartir → "Agregar a
      inicio".
- [ ] Cargar juntos las personas con sueldo, los gastos fijos con sus
      vencimientos y, si corresponde, la categoría y el tope del monotributo.

---

# Mejoras (segunda tanda)

Gastos fijos automáticos, avisos al celular, comprobantes, resumen anual,
inflación, proyección de fin de mes, plata por cobrar y carga rápida. Lo que
hay que hacer a mano, en orden:

## A. Supabase de esta app

- [ ] SQL Editor: correr `supabase/06_mejoras.sql`. Crea el bucket
      `comprobantes` de Storage con sus permisos.
- [ ] Opcional: correr `supabase/tests/mejoras_test.sql`; tiene que mostrar
      `MEJORAS OK`.
- [ ] Redesplegar `sincronizar-mis-cargas` (cambió: ahora también trae lo que
      deben los dadores). En el editor: abrir la función, pegar el código
      nuevo de `supabase/functions/sincronizar-mis-cargas/index.ts`, Deploy.

## B. Avisos al celular

- [ ] Generar las claves, en cualquier compu con Node:
      `npx web-push generate-vapid-keys`. Da una Public Key y una Private Key.
- [ ] Inventar un secreto largo para el cron (por ejemplo, con un generador de
      contraseñas).
- [ ] Edge Functions → Secrets, cargar:
      `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
      `VAPID_SUBJECT` (`mailto:` + tu email) y `CRON_SECRET` (el secreto).
- [ ] Crear la función `recordatorios-diarios` (Via Editor) con el código de
      `supabase/functions/recordatorios-diarios/index.ts` y **desactivar**
      "Enforce JWT verification" (la protege el secreto del cron).
- [ ] Vercel → Environment Variables: `VITE_VAPID_PUBLIC_KEY` = la Public Key
      (la misma de arriba). Redeploy.
- [ ] En `supabase/07_cron.sql` reemplazar los dos `CAMBIAR` (URL del proyecto
      y el secreto) y correrlo en el SQL Editor. Comprobar con
      `SELECT jobname, schedule FROM cron.job;` que hay dos tareas.
- [ ] En cada celular: Ajustes → "Avisos al celular" → activar. En iPhone,
      primero instalar la app en la pantalla de inicio y abrirla desde el ícono.

## C. Mis Cargas (lo que deben los dadores)

- [ ] Pasarle `docs/mis-cargas/PROMPT_2_POR_COBRAR.md` a la sesión de Mis
      Cargas y revisar lo que haga.
- [ ] En el Supabase de Mis Cargas: correr `supabase/integracion_app_familiar_2.sql`.
- [ ] Redesplegar `ingreso-mensual` (sigue **sin** verificación de JWT).
- [ ] En la app familiar: Camiones → Actualizar. En "Por cobrar" aparece lo que
      deben los dadores.

## D. Nada que configurar

Resumen anual, proyección de fin de mes, carga rápida y plata por cobrar del
estudio andan solos. La comparación con inflación usa el IPC del INDEC a
través de `/api/ipc` (está en `vercel.json`); si la API no responde, esa línea
simplemente no aparece.

# Cuentas, tarjetas, cheques y dólares (tercera tanda)

Lo que pidieron en la reunión: cuentas de banco y efectivo con saldo, tarjetas
con límite, cuotas y resúmenes, cheques propios y recibidos, reparto de un
gasto entre áreas, pesos y dólares, buscador y filtros, y la guía de primeros
pasos para que ellos carguen sus datos.

## E. Supabase de esta app

- [ ] SQL Editor: correr `supabase/03_datos_iniciales.sql` de nuevo (agrega
      categorías nuevas; no toca las que ya están).
- [ ] SQL Editor: correr `supabase/08_cuentas.sql`.
- [ ] Opcional: correr `supabase/tests/cuentas_test.sql`; tiene que mostrar
      `CUENTAS OK` (termina en `ROLLBACK`, no deja nada).
- [ ] Redesplegar `recordatorios-diarios` (ahora también avisa resúmenes de
      tarjeta y cheques), con "Enforce JWT verification" desactivado.
- [ ] Vercel: deploy de la rama. No hay variables nuevas.

## F. Primer uso (lo hacen ellos)

Al entrar aparece arriba **Primeros pasos**. Ahí cargan, a su ritmo y sin que
nadie más vea esos datos: efectivo y cuentas de banco con el saldo de hoy,
tarjetas (límite, día de cierre y de vencimiento), las cuotas que ya venían
pagando, los cheques dando vueltas, si usan dólares, categorías, gastos fijos,
sueldos, Mis Cargas y avisos. Cada paso se puede saltear ("no lo usamos") y la
guía queda siempre en Ajustes.

Para arrancar el año de cero no hay que borrar nada: el hogar nuevo ya nace
vacío. En el modo demostración, Ajustes → "Empezar de cero, como el primer
día" muestra cómo lo van a ver.

## G. Mis Cargas

- [ ] Pasarle `docs/mis-cargas/CONTRATO.md` a la sesión de Mis Cargas para que
      confirme que la llave y el endpoint que ya existen lo cumplen.
- [ ] El dueño de los camiones genera la llave en Mis Cargas y la pega en
      Ajustes → Mis Cargas (o desde el paso "Conectar Mis Cargas" de la guía).

## H. Detalle de los camiones desde Mis Cargas

La app ya no trae solo "lo que dejó cada camión": si Mis Cargas manda el
detalle, entra cada flete y cada descuento como un movimiento de Camiones.

- [ ] SQL Editor: correr `supabase/03_datos_iniciales.sql` otra vez (agrega
      Fletes, Comisión del chofer, Comisión del transporte y Peajes).
- [ ] Redesplegar `sincronizar-mis-cargas` con el código nuevo de
      `supabase/functions/sincronizar-mis-cargas/index.ts`.
- [ ] Mis Cargas: pasarle `docs/mis-cargas/CONTRATO.md` a esa sesión para que
      amplíe `ingreso-mensual`. Hasta que eso esté, la app sigue mostrando un
      número por camión; cuando esté, alcanza con tocar "Actualizar" en
      Camiones y el detalle reemplaza a ese número.
- Los movimientos que llegan de Mis Cargas no tienen medio de pago: suman al
  resultado de los camiones, pero no mueven el saldo de ninguna cuenta.

## I. Lo que quedó apagado

No lo pidieron, así que no se ve, pero el código sigue ahí: monotributo,
deducibles, resumen anual, inflación, plata por cobrar, comprobantes y carpeta
para el contador. Se prenden de a uno en `src/lib/funciones.js`.

# Entrar con una contraseña y elegir quién sos

Para que no tengan que escribir un email. Por debajo cada persona sigue
teniendo su cuenta (por eso cada movimiento queda a su nombre), pero con una
dirección interna inventada que nunca ven.

- [ ] Supabase → Authentication → Users → Add user → Create new user, una vez
      por persona, con "Auto Confirm User" marcado:
      - Email: una dirección interna, por ejemplo `ana@cuentas.familia` y
        `pablo@cuentas.familia`. No hace falta que exista: nunca se le manda nada.
      - Password: **la misma para los dos** (larga; es la única llave de la app).
- [ ] SQL Editor: correr `supabase/05_crear_hogar.sql` con esos dos emails y los
      nombres que se van a ver ("Ana", "Pablo"). Si el hogar ya existe con
      otros usuarios, poné uno de los emails viejos en la lista para que los
      sume a ese mismo hogar en vez de crear otro.
- [ ] Vercel → Environment Variables (Production):
      `VITE_PERFILES` = `Ana:ana@cuentas.familia,Pablo:pablo@cuentas.familia`
      y volver a desplegar.
- Para cambiar la contraseña: Authentication → Users → cada usuario →
  "Reset password" no sirve (no hay mail real); usar "Update user" y poner la
  nueva en los dos.
- Si cada uno prefiere su propia contraseña, también funciona: al elegir el
  nombre entra solo quien puso la suya.

# Correcciones después de la prueba a fondo

- [ ] **Antes de publicar esta versión**, SQL Editor: correr de nuevo
      `supabase/08_cuentas.sql`. Agrega la columna `dia_del_mes` a los gastos
      fijos y corrige la función que los carga solos. Sin este paso, guardar
      un gasto fijo da error.
- Los camiones ya no se cargan a mano en esta app: todo lo de los camiones
  llega desde Mis Cargas. Al cargar un gasto o un vencimiento solo se elige
  Casa o Estudio.

# Una sola cuenta para la pareja, y cada uno elige quién es

La forma recomendada de que entren los clientes. Reemplaza a la de
`VITE_PERFILES` de más arriba (que sigue funcionando, pero no hace falta).

- [ ] SQL Editor: correr `supabase/09_perfiles.sql`.
- [ ] Authentication → Users → Add user: crear la cuenta con el mail real de
      uno de ellos y una contraseña, con "Auto Confirm User".
- [ ] SQL Editor: correr `supabase/05_crear_hogar.sql` con ese mail (y el tuyo
      en la misma lista, para que quede en el mismo hogar que ya existe).
- [ ] Entrar a la app con esa cuenta → Ajustes → "Quiénes usan esta cuenta" →
      agregar los dos nombres (por ejemplo, "Ana" y "Pablo").
- Desde ahí, en cada celular donde entren con esa cuenta la app pregunta una
  vez "¿Quién sos?" y lo que carguen queda a ese nombre. Se cambia desde
  Ajustes → "Cambiar de persona en este dispositivo".
- Tu cuenta no tiene nombres cargados, así que a vos no te pregunta nada y no
  aparecés en esa lista.

# Dónde está la plata de los camiones

Lo que dejan los camiones (de Mis Cargas) ya suma en el balance, pero la plata
cae en las mismas cuentas de la familia, casi siempre en cheques a 30-45 días.
En Camiones → "Dónde está la plata de los camiones" anotan a qué cuenta entró
o de cuál salió (transferencia, efectivo o cheque). Eso mueve solo los saldos:
no es un gasto ni un ingreso nuevo.

- [ ] SQL Editor: correr `supabase/10_plata_camiones.sql` ANTES de publicar
      esta versión. (Desde `11_integridad.sql`, volver a correr `08_cuentas.sql`
      ya no pisa los saldos de este script.)
- [ ] Prueba opcional: `supabase/tests/plata_camiones_test.sql` tiene que
      terminar en "PLATA CAMIONES OK".
- Un cheque de los camiones se maneja en Cheques como cualquier otro: si lo
  depositan, eligen el banco; si lo cambian por efectivo, eligen Efectivo; si
  lo entregan a otro, "Lo entregamos a un tercero".
- "Falta anotar" compara lo que dejaron los camiones desde que cargaron los
  saldos con lo que anotaron. Que no dé cero no es un error: puede ser plata
  que todavía no les pagaron.

# Integridad de los datos

Reglas que hasta ahora cuidaba solo la app y que pasan a cuidarse también en
la base (detalle en `docs/diseno/modelo-de-datos.md`, sección 8): referencias
siempre dentro del mismo hogar, nombres de la cuenta compartida únicos,
reparto de gastos fijos validado, una moneda por cuenta, autoría de cheques y
pases fija, datos según el tipo de cuenta y pago de tarjeta con resumen.

- [ ] SQL Editor: correr `supabase/11_integridad.sql` (después de 01–10). Se
      puede correr más de una vez.
- [ ] Si muestra el aviso "Hay dos personas con el mismo nombre en un hogar",
      renombrar una en Ajustes y volver a correrlo.
- [ ] Prueba opcional: `supabase/tests/integridad_test.sql` tiene que terminar
      en "INTEGRIDAD OK".
- Desde este script, volver a correr cualquiera de los anteriores no pisa las
  versiones nuevas de las funciones.
- [ ] Volver a desplegar la función de avisos, que ahora avisa del resumen de
      tarjeta el mismo monto "a pagar" que muestra la app (con lo que quedó
      sin pagar del resumen anterior):
      `supabase functions deploy recordatorios-diarios --no-verify-jwt`

# Seguridad

- [ ] SQL Editor: correr `supabase/12_seguridad.sql` (después de 01–11). La
      dirección de Mis Cargas solo puede ser una Edge Function de Supabase.
      Si avisa que hay una dirección guardada que no cumple, volver a cargarla
      en Ajustes → Mis Cargas.
- [ ] Prueba opcional: `supabase/tests/seguridad_test.sql` tiene que terminar
      en "SEGURIDAD OK".
- [ ] Volver a desplegar `sincronizar-mis-cargas` (rechaza direcciones que no
      sean de Supabase y no sigue redirecciones).
- [ ] Vercel: el deploy de esta versión publica las cabeceras de seguridad de
      `vercel.json`. Después de publicar, entrar y comprobar que la app carga,
      sincroniza Mis Cargas y guarda un gasto: si algo quedara bloqueado, la
      consola del navegador lo dice ("Content Security Policy").
- [ ] Supabase → Authentication → Sign In / Providers: "Allow new users to sign
      up" desactivado.
- [ ] Verificación en dos pasos en las cuentas de GitHub, Vercel y Supabase (y
      en el mail con el que se entra a cada una).
