-- =============================================================================
-- Prueba de 11_integridad.sql. Corre en el SQL Editor, termina en ROLLBACK y,
-- si sale bien, muestra "INTEGRIDAD OK".
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

-- Corre una sentencia y dice si la base la rechazó.
CREATE FUNCTION pg_temp.rechaza(sentencia text) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE sentencia;
  RETURN false;
EXCEPTION WHEN check_violation OR foreign_key_violation OR unique_violation OR insufficient_privilege THEN
  RETURN true;
END;
$$;

CREATE FUNCTION pg_temp.ser(usuario uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
  SELECT set_config('request.jwt.claim.sub', usuario::text, true);
$$;

-- Dos hogares: A (el que se prueba) y B (el de al lado).
INSERT INTO auth.users (id, email) VALUES
  ('11111111-0000-0000-0000-00000000000a', 'a@test'),
  ('11111111-0000-0000-0000-00000000000b', 'b@test');
INSERT INTO public.households (id, nombre) VALUES
  ('22222222-0000-0000-0000-00000000000a', 'A'),
  ('22222222-0000-0000-0000-00000000000b', 'B');
INSERT INTO public.household_members VALUES
  ('22222222-0000-0000-0000-00000000000a', '11111111-0000-0000-0000-00000000000a', 'A', now()),
  ('22222222-0000-0000-0000-00000000000b', '11111111-0000-0000-0000-00000000000b', 'B', now());

-- Datos del hogar B, cargados por B.
SET LOCAL ROLE authenticated;
SELECT pg_temp.ser('11111111-0000-0000-0000-00000000000b');
INSERT INTO public.perfiles (id, nombre) VALUES ('33333333-0000-0000-0000-00000000000b', 'Beto');
INSERT INTO public.movimientos (id, tipo, area, categoria_id, monto, fecha, creado_por)
SELECT '44444444-0000-0000-0000-00000000000b', 'gasto', 'casa', id, 100, public.hoy_argentina(), auth.uid()
  FROM public.categorias WHERE household_id = '22222222-0000-0000-0000-00000000000b'
   AND area = 'casa' AND tipo = 'gasto' AND clave = 'otros';

-- Ahora entra A.
SELECT pg_temp.ser('11111111-0000-0000-0000-00000000000a');
CREATE TEMP TABLE cat AS
  SELECT area, tipo, clave, id FROM public.categorias WHERE household_id = '22222222-0000-0000-0000-00000000000a';
GRANT ALL ON cat TO authenticated;

-- 1. Referencias a otro hogar
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, creado_por, perfil_id)
  SELECT 'gasto', 'casa', id, 10, public.hoy_argentina(), auth.uid(), '33333333-0000-0000-0000-00000000000b'
    FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros' $$), 'movimiento con perfil de otro hogar');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.por_cobrar (area, quien, monto, movimiento_id)
  VALUES ('estudio', 'X', 10, '44444444-0000-0000-0000-00000000000b') $$), 'por cobrar con movimiento de otro hogar');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.comprobantes (movimiento_id, ruta, tipo)
  VALUES ('44444444-0000-0000-0000-00000000000b', '22222222-0000-0000-0000-00000000000a/x/y.jpg', 'image/jpeg') $$),
  'comprobante de un movimiento de otro hogar');

-- 2. Personas de la cuenta compartida
INSERT INTO public.perfiles (id, nombre) VALUES ('33333333-0000-0000-0000-00000000000a', 'Pablo');
SELECT pg_temp.comprobar(pg_temp.rechaza($$ INSERT INTO public.perfiles (nombre) VALUES ('Pablo') $$), 'nombre repetido en el hogar');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.perfiles (nombre, user_id) VALUES ('Intruso', '11111111-0000-0000-0000-00000000000b') $$),
  'perfil de una cuenta que no es del hogar');
UPDATE public.perfiles SET user_id = '11111111-0000-0000-0000-00000000000b' WHERE id = '33333333-0000-0000-0000-00000000000a';
SELECT pg_temp.comprobar((SELECT user_id FROM public.perfiles WHERE id = '33333333-0000-0000-0000-00000000000a')
  = '11111111-0000-0000-0000-00000000000a', 'la cuenta del perfil no se cambia');

-- 3. Pasos omitidos
INSERT INTO public.configuracion DEFAULT VALUES ON CONFLICT DO NOTHING;
SELECT pg_temp.comprobar(pg_temp.rechaza($$ UPDATE public.configuracion SET pasos_omitidos = '{"cheques": true}' $$),
  'pasos omitidos como objeto');

-- 6. Una moneda por cuenta
INSERT INTO public.cuentas (id, tipo, nombre, moneda, fecha_inicial) VALUES
  ('55555555-0000-0000-0000-000000000001', 'banco',    'Galicia',   'ARS', public.hoy_argentina() - 30),
  ('55555555-0000-0000-0000-000000000002', 'efectivo', 'Dólares',   'USD', public.hoy_argentina() - 30);
INSERT INTO public.cuentas (id, tipo, nombre, fecha_inicial, limite, dia_cierre, dia_vencimiento) VALUES
  ('55555555-0000-0000-0000-000000000003', 'tarjeta', 'Visa', public.hoy_argentina() - 30, 1000000, 20, 5);
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, creado_por, cuenta_id)
  SELECT 'gasto', 'casa', id, 10, public.hoy_argentina(), auth.uid(), '55555555-0000-0000-0000-000000000002'
    FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros' $$), 'pesos en una cuenta en dólares');
-- En dólares a la cuenta en dólares, sí; y con tarjeta, en dólares también.
INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, creado_por, cuenta_id, moneda, monto_original, cotizacion)
SELECT 'gasto', 'casa', id, 10000, public.hoy_argentina(), auth.uid(), c, 'USD', 10, 1000
  FROM cat, unnest(ARRAY['55555555-0000-0000-0000-000000000002', '55555555-0000-0000-0000-000000000003']::uuid[]) AS c
 WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros';
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  UPDATE public.cuentas SET moneda = 'ARS' WHERE id = '55555555-0000-0000-0000-000000000002' $$),
  'cambiar la moneda de una cuenta con movimientos');
UPDATE public.cuentas SET nombre = 'Dólares del colchón' WHERE id = '55555555-0000-0000-0000-000000000002';

-- 7. Autoría de cheques y pases
INSERT INTO public.cheques (id, tipo, cuenta_id, monto, fecha_pago, creado_por)
VALUES ('66666666-0000-0000-0000-000000000001', 'emitido', '55555555-0000-0000-0000-000000000001', 50, public.hoy_argentina(),
        '11111111-0000-0000-0000-00000000000b');
SELECT pg_temp.comprobar((SELECT creado_por FROM public.cheques WHERE id = '66666666-0000-0000-0000-000000000001')
  = '11111111-0000-0000-0000-00000000000a', 'el cheque queda a nombre de quien lo cargó');
UPDATE public.cheques SET creado_por = NULL, nota = 'x' WHERE id = '66666666-0000-0000-0000-000000000001';
SELECT pg_temp.comprobar((SELECT creado_por FROM public.cheques WHERE id = '66666666-0000-0000-0000-000000000001')
  = '11111111-0000-0000-0000-00000000000a', 'la autoría del cheque no se cambia');

-- 8. Combinaciones
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.cuentas (tipo, nombre, fecha_inicial, limite) VALUES ('efectivo', 'Caja', public.hoy_argentina(), 5) $$),
  'límite en una cuenta que no es tarjeta');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.cuentas (tipo, nombre, fecha_inicial, descubierto) VALUES ('tarjeta', 'Master', public.hoy_argentina(), 5) $$),
  'descubierto en una tarjeta');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino)
  VALUES ('pago_tarjeta', public.hoy_argentina(), '55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000003', 10, 10) $$),
  'pago de tarjeta sin resumen');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino, resumen)
  VALUES ('pago_tarjeta', public.hoy_argentina(), '55555555-0000-0000-0000-000000000003', '55555555-0000-0000-0000-000000000001', 10, 10, '2026-01') $$),
  'pago de tarjeta hacia una cuenta');
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.transferencias (fecha, origen_id, destino_id, monto, monto_destino)
  VALUES (public.hoy_argentina(), '55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000003', 10, 10) $$),
  'transferencia común a una tarjeta');
INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino, resumen)
VALUES ('pago_tarjeta', public.hoy_argentina(), '55555555-0000-0000-0000-000000000001', '55555555-0000-0000-0000-000000000003', 10, 10, '2026-01');

-- 10. Clave única por área y tipo
SELECT pg_temp.comprobar(pg_temp.rechaza($$
  INSERT INTO public.categorias (area, tipo, nombre, clave) VALUES ('casa', 'gasto', 'Otras cosas', 'otros') $$),
  'clave repetida en la misma área y tipo');

RESET ROLE;

-- 4. Reparto de gastos fijos (y su carga automática)
INSERT INTO public.personas (id, household_id, area, nombre, rol, sueldo_mensual)
VALUES ('77777777-0000-0000-0000-000000000001', '22222222-0000-0000-0000-00000000000a', 'estudio', 'Graciela', 'Secretaria', 1000);

SELECT pg_temp.comprobar(pg_temp.rechaza(format($$
  INSERT INTO public.gastos_fijos (household_id, area, categoria_id, concepto, monto, proximo_vencimiento, reparto)
  VALUES ('22222222-0000-0000-0000-00000000000a', 'casa', %L, 'Luz', 100, public.hoy_argentina(),
          jsonb_build_array(jsonb_build_object('area', 'casa', 'categoria_id', %L, 'pct', 50),
                            jsonb_build_object('area', 'casa', 'categoria_id', %L, 'pct', 50))) $$,
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros'))), 'reparto con la misma área dos veces');
SELECT pg_temp.comprobar(pg_temp.rechaza(format($$
  INSERT INTO public.gastos_fijos (household_id, area, categoria_id, concepto, monto, proximo_vencimiento, reparto)
  VALUES ('22222222-0000-0000-0000-00000000000a', 'casa', %L, 'Luz', 100, public.hoy_argentina(),
          jsonb_build_array(jsonb_build_object('area', 'casa', 'categoria_id', %L, 'pct', 60),
                            jsonb_build_object('area', 'estudio', 'categoria_id', %L, 'pct', 50))) $$,
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'estudio' AND tipo = 'gasto' AND clave = 'luz'))), 'reparto que suma 110');
SELECT pg_temp.comprobar(pg_temp.rechaza(format($$
  INSERT INTO public.gastos_fijos (household_id, area, categoria_id, concepto, monto, proximo_vencimiento, reparto)
  VALUES ('22222222-0000-0000-0000-00000000000a', 'casa', %L, 'Luz', 100, public.hoy_argentina(),
          jsonb_build_array(jsonb_build_object('area', 'casa', 'categoria_id', %L, 'pct', 50),
                            jsonb_build_object('area', 'estudio', 'categoria_id', %L, 'pct', 50))) $$,
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'luz'),
  (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros'))), 'categoría de otra área en el reparto');

-- Un sueldo del estudio repartido 70 / 30 con la casa, automático, que venció hoy.
INSERT INTO public.gastos_fijos (id, household_id, area, categoria_id, concepto, monto, proximo_vencimiento,
                                 automatico, persona_id, cuenta_id, reparto)
VALUES ('88888888-0000-0000-0000-000000000001', '22222222-0000-0000-0000-00000000000a', 'estudio',
        (SELECT id FROM cat WHERE area = 'estudio' AND tipo = 'gasto' AND clave = 'sueldo'),
        'Sueldo Graciela', 1000, public.hoy_argentina(), true, '77777777-0000-0000-0000-000000000001',
        '55555555-0000-0000-0000-000000000002',  -- la de dólares: se carga sin cuenta
        jsonb_build_array(
          jsonb_build_object('area', 'estudio', 'categoria_id', (SELECT id FROM cat WHERE area = 'estudio' AND tipo = 'gasto' AND clave = 'sueldo'), 'pct', 70),
          jsonb_build_object('area', 'casa',    'categoria_id', (SELECT id FROM cat WHERE area = 'casa' AND tipo = 'gasto' AND clave = 'otros'), 'pct', 30)));
SELECT pg_temp.comprobar(public.cargar_fijos_vencidos_de('22222222-0000-0000-0000-00000000000a') = 1, 'se carga el fijo repartido');
SELECT pg_temp.comprobar((SELECT count(*) = 2 AND sum(monto) = 1000 AND bool_and(cuenta_id IS NULL)
                            FROM public.movimientos WHERE gasto_fijo_id = '88888888-0000-0000-0000-000000000001'),
  'dos partes que suman el total, sin la cuenta en dólares');
SELECT pg_temp.comprobar((SELECT persona_id FROM public.movimientos
                           WHERE gasto_fijo_id = '88888888-0000-0000-0000-000000000001' AND area = 'estudio')
  = '77777777-0000-0000-0000-000000000001', 'la persona queda en la parte de su área');
SELECT pg_temp.comprobar((SELECT persona_id IS NULL FROM public.movimientos
                           WHERE gasto_fijo_id = '88888888-0000-0000-0000-000000000001' AND area = 'casa'),
  'la otra parte no lleva la persona');

-- 5. La marca de versión está, y 06 / 08 la miran.
SELECT pg_temp.comprobar(public.version_esquema() >= 11, 'versión del esquema');

-- 9. Precisión del tope
SELECT pg_temp.comprobar((SELECT numeric_precision = 14 FROM information_schema.columns
                           WHERE table_name = 'configuracion' AND column_name = 'monotributo_tope'), 'monotributo_tope numeric(14,2)');

SELECT 'INTEGRIDAD OK' AS resultado;
ROLLBACK;
