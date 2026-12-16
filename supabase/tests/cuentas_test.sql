-- =============================================================================
-- Prueba de 08_cuentas.sql. Igual que las otras: corre en el SQL Editor,
-- termina en ROLLBACK y si sale bien muestra "CUENTAS OK".
-- El caso de los saldos es el mismo que el de src/lib/cuentas.test.js.
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

CREATE FUNCTION pg_temp.ser(usuario uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
  SELECT set_config('request.jwt.claim.sub', usuario::text, true);
$$;

INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'cuentas-a@test'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'cuentas-b@test');
INSERT INTO public.households (id, nombre) VALUES
  ('aaaaaaaa-1111-0000-0000-00000000000a', 'A'), ('bbbbbbbb-1111-0000-0000-00000000000b', 'B');
INSERT INTO public.household_members VALUES
  ('aaaaaaaa-1111-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 'A', now()),
  ('bbbbbbbb-1111-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', 'B', now());

-- En qué resumen cae una compra
SELECT pg_temp.comprobar(public.resumen_de('2026-12-14', 25::smallint, 8::smallint) = '2027-01', 'cierra 25, vence 8: compra del 14');
SELECT pg_temp.comprobar(public.resumen_de('2026-12-25', 25::smallint, 8::smallint) = '2027-01', 'compra el día del cierre');
SELECT pg_temp.comprobar(public.resumen_de('2026-12-26', 25::smallint, 8::smallint) = '2027-02', 'compra después del cierre');
SELECT pg_temp.comprobar(public.resumen_de('2026-12-03', 5::smallint, 15::smallint) = '2026-12', 'cierra 5, vence 15: mismo mes');
SELECT pg_temp.comprobar(public.resumen_de('2026-12-06', 5::smallint, 15::smallint) = '2027-01', 'cierra 5, vence 15: después del cierre');
SELECT pg_temp.comprobar(public.resumen_de('2026-12-14', NULL, NULL) = '2027-01', 'sin días cargados: el mes siguiente');
SELECT pg_temp.comprobar(public.resumen_de('2027-01-31', 25::smallint, 8::smallint) = '2027-03', 'fin de mes no se pasa de largo');

SET LOCAL ROLE authenticated;
SELECT pg_temp.ser('aaaaaaaa-0000-0000-0000-00000000000a');

-- Cuentas de A. "Hoy" es el día 0; la fecha inicial de banco y caja, 5 días antes.
INSERT INTO public.cuentas (id, tipo, nombre, moneda, saldo_inicial, fecha_inicial, limite, dia_cierre, dia_vencimiento) VALUES
  ('aaaaaaaa-2222-0000-0000-000000000001', 'tarjeta',  'Visa',     'ARS', 0,       public.hoy_argentina() - 14, 2000000, 25, 8),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'banco',    'Nación',   'ARS', 1000000, public.hoy_argentina() - 5,  NULL, NULL, NULL),
  ('aaaaaaaa-2222-0000-0000-000000000003', 'efectivo', 'Efectivo', 'ARS', 50000,   public.hoy_argentina() - 5,  NULL, NULL, NULL),
  ('aaaaaaaa-2222-0000-0000-000000000004', 'banco',    'Caja USD', 'USD', 1000,    public.hoy_argentina() - 5,  NULL, NULL, NULL);

INSERT INTO public.cheques (id, tipo, cuenta_id, monto, estado, fecha_pago, contraparte) VALUES
  ('aaaaaaaa-3333-0000-0000-000000000001', 'emitido',  'aaaaaaaa-2222-0000-0000-000000000002', 200000, 'pendiente', public.hoy_argentina() + 5, NULL),
  ('aaaaaaaa-3333-0000-0000-000000000002', 'emitido',  'aaaaaaaa-2222-0000-0000-000000000002', 80000,  'cobrado',   public.hoy_argentina() - 3, NULL),
  ('aaaaaaaa-3333-0000-0000-000000000003', 'recibido', NULL,                                   300000, 'pendiente', public.hoy_argentina() + 13, 'Gómez');

INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, cuenta_id, cheque_id, moneda, monto_original, cotizacion, resumen)
SELECT v.tipo, c.area, c.id, v.monto, public.hoy_argentina() + v.dias, v.cuenta::uuid, v.cheque::uuid,
       v.moneda, v.original, v.cotizacion, v.resumen
  FROM (VALUES
    ('gasto',   100000::numeric, -3,  'aaaaaaaa-2222-0000-0000-000000000002', NULL, 'ARS', NULL::numeric, NULL::numeric, NULL),
    ('ingreso', 500000,          -2,  'aaaaaaaa-2222-0000-0000-000000000002', NULL, 'ARS', NULL, NULL, NULL),
    ('gasto',   999999,          -10, 'aaaaaaaa-2222-0000-0000-000000000002', NULL, 'ARS', NULL, NULL, NULL),
    ('gasto',   40000,           15,  'aaaaaaaa-2222-0000-0000-000000000002', NULL, 'ARS', NULL, NULL, NULL),
    ('gasto',   200000,          5,   'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-3333-0000-0000-000000000001', 'ARS', NULL, NULL, NULL),
    ('gasto',   80000,           -3,  'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-3333-0000-0000-000000000002', 'ARS', NULL, NULL, NULL),
    ('gasto',   20000,           -1,  'aaaaaaaa-2222-0000-0000-000000000003', NULL, 'ARS', NULL, NULL, NULL),
    ('gasto',   150000,          -1,  'aaaaaaaa-2222-0000-0000-000000000004', NULL, 'USD', 100, 1500, NULL),
    ('gasto',   30000,           24,  'aaaaaaaa-2222-0000-0000-000000000001', NULL, 'ARS', NULL, NULL, '2027-01'),
    ('gasto',   30000,           55,  'aaaaaaaa-2222-0000-0000-000000000001', NULL, 'ARS', NULL, NULL, '2027-02'),
    ('gasto',   30000,           83,  'aaaaaaaa-2222-0000-0000-000000000001', NULL, 'ARS', NULL, NULL, '2027-03'),
    ('gasto',   50000,           -7,  'aaaaaaaa-2222-0000-0000-000000000001', NULL, 'ARS', NULL, NULL, '2026-12')
  ) AS v(tipo, monto, dias, cuenta, cheque, moneda, original, cotizacion, resumen)
  -- La casa no tiene ingresos: el ingreso va al estudio.
  JOIN public.categorias c ON c.area = CASE v.tipo WHEN 'gasto' THEN 'casa' ELSE 'estudio' END AND c.clave = CASE v.tipo WHEN 'gasto' THEN 'supermercado' ELSE 'otros' END AND c.tipo = v.tipo;

INSERT INTO public.transferencias (tipo, fecha, origen_id, destino_id, monto, monto_destino, resumen) VALUES
  ('transferencia', public.hoy_argentina() - 2, 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-2222-0000-0000-000000000003', 30000, 30000, NULL),
  ('transferencia', public.hoy_argentina() - 1, 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-2222-0000-0000-000000000004', 150000, 100, NULL),
  -- Pago parcial de la tarjeta, anterior a la fecha inicial del banco.
  ('pago_tarjeta',  public.hoy_argentina() - 7, 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-2222-0000-0000-000000000001', 20000, 20000, '2026-12');

SELECT pg_temp.comprobar((SELECT saldo = 1140000 AND cheques_pendientes = 200000 FROM public.saldos_cuentas() WHERE cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000002'),
  'saldo del banco: ' || (SELECT saldo::text FROM public.saldos_cuentas() WHERE cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000002'));
SELECT pg_temp.comprobar((SELECT saldo = 60000 FROM public.saldos_cuentas() WHERE cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000003'), 'saldo del efectivo');
SELECT pg_temp.comprobar((SELECT saldo = 1000 FROM public.saldos_cuentas() WHERE cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000004'), 'saldo en dólares');
SELECT pg_temp.comprobar((SELECT saldo = 120000 FROM public.saldos_cuentas() WHERE cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000001'), 'deuda de la tarjeta');
SELECT pg_temp.comprobar((SELECT total = 30000 AND cantidad = 1 FROM public.resumenes_tarjetas('2026-01') WHERE resumen = '2027-01'), 'total del resumen de enero');
SELECT pg_temp.comprobar((SELECT count(*) = 4 FROM public.resumenes_tarjetas('2026-01')), 'un total por resumen');
SELECT pg_temp.comprobar((SELECT count(*) = 3 FROM public.resumenes_tarjetas('2027-01')), 'resúmenes desde un mes');

-- Reglas de la base
DO $$ BEGIN
  INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, moneda)
  SELECT 'gasto', 'casa', id, 10, public.hoy_argentina(), 'USD' FROM public.categorias WHERE area = 'casa' AND clave = 'supermercado';
  RAISE EXCEPTION 'FALLÓ: dejó cargar dólares sin cotización';
EXCEPTION WHEN check_violation THEN NULL; END $$;
DO $$ BEGIN
  INSERT INTO public.cuentas (tipo, nombre, moneda, fecha_inicial) VALUES ('tarjeta', 'Visa USD', 'USD', public.hoy_argentina());
  RAISE EXCEPTION 'FALLÓ: dejó crear una tarjeta en dólares';
EXCEPTION WHEN check_violation THEN NULL; END $$;
DO $$ BEGIN
  INSERT INTO public.transferencias (fecha, origen_id, destino_id, monto, monto_destino)
  VALUES (public.hoy_argentina(), 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-2222-0000-0000-000000000002', 1, 1);
  RAISE EXCEPTION 'FALLÓ: dejó pasar plata de una cuenta a sí misma';
EXCEPTION WHEN check_violation THEN NULL; END $$;

-- Borrar un cheque borra su gasto.
DELETE FROM public.cheques WHERE id = 'aaaaaaaa-3333-0000-0000-000000000001';
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.movimientos WHERE monto = 200000), 'borrar el cheque borra el gasto');

-- Gasto fijo automático repartido entre casa y estudio, pagado con la tarjeta:
-- venció hace 40 días, así que carga 2 períodos de 2 filas cada uno.
INSERT INTO public.gastos_fijos (id, area, categoria_id, concepto, monto, frecuencia, proximo_vencimiento, automatico, cuenta_id, reparto)
SELECT 'aaaaaaaa-5555-0000-0000-00000000000a', 'casa', ca.id, 'Internet', 65001, 'mensual',
       public.hoy_argentina() - 40, true, 'aaaaaaaa-2222-0000-0000-000000000001',
       jsonb_build_array(
         jsonb_build_object('area', 'casa', 'categoria_id', ca.id, 'pct', 50),
         jsonb_build_object('area', 'estudio', 'categoria_id', es.id, 'pct', 50))
  FROM public.categorias ca, public.categorias es
 WHERE ca.area = 'casa' AND ca.clave = 'internet' AND es.area = 'estudio' AND es.clave = 'internet';

SELECT pg_temp.comprobar(public.cargar_fijos_vencidos() = 2, 'carga los 2 períodos vencidos del gasto repartido');
SELECT pg_temp.comprobar(public.cargar_fijos_vencidos() = 0, 'volver a correrlo no duplica');
SELECT pg_temp.comprobar(
  (SELECT count(*) = 4 AND count(DISTINCT grupo_id) = 2 AND sum(monto) = 130002
          AND bool_and(cuenta_id = 'aaaaaaaa-2222-0000-0000-000000000001' AND resumen IS NOT NULL)
     FROM public.movimientos WHERE gasto_fijo_id = 'aaaaaaaa-5555-0000-0000-00000000000a'),
  'el gasto repartido carga una fila por área, con su tarjeta y su resumen, y suma exacto');
SELECT pg_temp.comprobar(
  (SELECT count(*) = 2 AND sum(monto) = 65001 FROM public.movimientos
    WHERE gasto_fijo_id = 'aaaaaaaa-5555-0000-0000-00000000000a' AND area = 'estudio'),
  'la mitad del estudio queda en el estudio');

-- B no ve nada de A
SELECT pg_temp.ser('bbbbbbbb-0000-0000-0000-00000000000b');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.cuentas), 'B no ve las cuentas de A');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.cheques), 'B no ve los cheques de A');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.transferencias), 'B no ve los pases de A');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.saldos_cuentas()), 'B no ve los saldos de A');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM public.resumenes_tarjetas('2000-01')), 'B no ve los resúmenes de A');
DO $$ BEGIN
  INSERT INTO public.cuentas (household_id, tipo, nombre, fecha_inicial)
  VALUES ('aaaaaaaa-1111-0000-0000-00000000000a', 'efectivo', 'Intruso', public.hoy_argentina());
  RAISE EXCEPTION 'FALLÓ: B pudo crear una cuenta en el hogar de A';
EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN
  -- Una cuenta de A no se puede usar en un movimiento de B.
  INSERT INTO public.movimientos (tipo, area, categoria_id, monto, fecha, cuenta_id)
  SELECT 'gasto', 'casa', id, 10, public.hoy_argentina(), 'aaaaaaaa-2222-0000-0000-000000000002'
    FROM public.categorias WHERE area = 'casa' AND clave = 'supermercado';
  RAISE EXCEPTION 'FALLÓ: B pudo usar una cuenta de A';
EXCEPTION WHEN foreign_key_violation THEN NULL; END $$;

RESET ROLE;
SELECT 'CUENTAS OK' AS resultado;
ROLLBACK;
