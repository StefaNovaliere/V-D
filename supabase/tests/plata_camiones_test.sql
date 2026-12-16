-- =============================================================================
-- Prueba de 10_plata_camiones.sql. Corre en el SQL Editor, termina en ROLLBACK
-- y si sale bien muestra "PLATA CAMIONES OK". Mismo caso que el de
-- src/lib/cuentas.test.js ("plata de los camiones").
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

CREATE FUNCTION pg_temp.ser(usuario uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
  SELECT set_config('request.jwt.claim.sub', usuario::text, true);
$$;

INSERT INTO auth.users (id, email) VALUES ('cccccccc-0000-0000-0000-00000000000c', 'camiones@test');
INSERT INTO public.households (id, nombre) VALUES ('cccccccc-1111-0000-0000-00000000000c', 'C');
INSERT INTO public.household_members VALUES
  ('cccccccc-1111-0000-0000-00000000000c', 'cccccccc-0000-0000-0000-00000000000c', 'C', now());

SET LOCAL ROLE authenticated;
SELECT pg_temp.ser('cccccccc-0000-0000-0000-00000000000c');

INSERT INTO public.cuentas (id, tipo, nombre, moneda, saldo_inicial, fecha_inicial) VALUES
  ('cccccccc-2222-0000-0000-000000000001', 'banco',    'Galicia',  'ARS', 100000, public.hoy_argentina() - 30),
  ('cccccccc-2222-0000-0000-000000000002', 'efectivo', 'Efectivo', 'ARS', 0,      public.hoy_argentina() - 30);

-- Entró por transferencia al banco y salió efectivo para algo del camión.
INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino) VALUES
  ('cobro_camiones', public.hoy_argentina() - 10, NULL, 'cccccccc-2222-0000-0000-000000000001', 500000, 500000),
  ('pago_camiones',  public.hoy_argentina() - 2,  'cccccccc-2222-0000-0000-000000000002', NULL, 100000, 100000);

-- Cheques de los camiones: uno cambiado por efectivo, uno en cartera, uno propio debitado.
INSERT INTO public.cheques (tipo, de_camiones, estado, cuenta_id, monto, fecha_pago, fecha_estado) VALUES
  ('recibido', true, 'cobrado',   'cccccccc-2222-0000-0000-000000000002', 700000, public.hoy_argentina() + 20, public.hoy_argentina() - 5),
  ('recibido', true, 'pendiente', NULL,                                   300000, public.hoy_argentina() + 30, NULL),
  ('emitido',  true, 'cobrado',   'cccccccc-2222-0000-0000-000000000001', 50000,  public.hoy_argentina() - 3,  public.hoy_argentina() - 3);

SELECT pg_temp.comprobar((SELECT saldo FROM public.saldos_cuentas() WHERE cuenta_id = 'cccccccc-2222-0000-0000-000000000001') = 550000, 'banco: inicial + cobro − cheque propio');
SELECT pg_temp.comprobar((SELECT saldo FROM public.saldos_cuentas() WHERE cuenta_id = 'cccccccc-2222-0000-0000-000000000002') = 600000, 'efectivo: cheque cambiado − pago');

-- Un pase común sigue necesitando los dos lados, y uno de camiones solo uno.
DO $$ BEGIN
  INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino)
    VALUES ('transferencia', public.hoy_argentina(), NULL, 'cccccccc-2222-0000-0000-000000000001', 1, 1);
  RAISE EXCEPTION 'FALLÓ: aceptó un pase común sin origen';
EXCEPTION WHEN check_violation THEN NULL; END $$;
DO $$ BEGIN
  INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino)
    VALUES ('cobro_camiones', public.hoy_argentina(), 'cccccccc-2222-0000-0000-000000000002', 'cccccccc-2222-0000-0000-000000000001', 1, 1);
  RAISE EXCEPTION 'FALLÓ: aceptó un cobro de camiones con origen';
EXCEPTION WHEN check_violation THEN NULL; END $$;

SELECT 'PLATA CAMIONES OK';
ROLLBACK;
