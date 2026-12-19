-- =============================================================================
-- Prueba de 13_rubro.sql. Igual que las otras: corre en el SQL Editor,
-- termina en ROLLBACK y si sale bien muestra "RUBRO OK".
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

CREATE FUNCTION pg_temp.ser(usuario uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
  SELECT set_config('request.jwt.claim.sub', usuario::text, true);
$$;

INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'rubro-a@test'),
  ('bbbbbbbb-0000-0000-0000-0000000000b1', 'rubro-b@test');
INSERT INTO public.households (id, nombre) VALUES
  ('aaaaaaaa-1111-0000-0000-0000000000a1', 'A'), ('bbbbbbbb-1111-0000-0000-0000000000b1', 'B');
INSERT INTO public.household_members VALUES
  ('aaaaaaaa-1111-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'A', now()),
  ('bbbbbbbb-1111-0000-0000-0000000000b1', 'bbbbbbbb-0000-0000-0000-0000000000b1', 'B', now());

-- Un hogar nuevo arranca como siempre: sin nombre propio y con camiones.
SELECT pg_temp.comprobar(
  (SELECT nombre_negocio IS NULL AND usa_camiones FROM public.configuracion
    WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1'),
  'un hogar nuevo queda como Estudio, con camiones');

-- Cada hogar cambia lo suyo y no ve ni toca lo del otro.
SET LOCAL ROLE authenticated;
SELECT pg_temp.ser('aaaaaaaa-0000-0000-0000-0000000000a1');
UPDATE public.configuracion SET nombre_negocio = 'Peluquería', usa_camiones = false;
SELECT pg_temp.comprobar((SELECT count(*) FROM public.configuracion) = 1, 'A ve solo su configuración');
SELECT pg_temp.ser('bbbbbbbb-0000-0000-0000-0000000000b1');
SELECT pg_temp.comprobar(
  (SELECT nombre_negocio IS NULL AND usa_camiones FROM public.configuracion), 'lo de A no cambia lo de B');
RESET ROLE;
SELECT pg_temp.comprobar(
  (SELECT nombre_negocio = 'Peluquería' AND NOT usa_camiones FROM public.configuracion
    WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1'),
  'A quedó como peluquería');

-- Un nombre vacío no vale (la app mostraría un área sin nombre).
DO $$
BEGIN
  UPDATE public.configuracion SET nombre_negocio = '  ' WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1';
  RAISE EXCEPTION 'FALLÓ: aceptó un nombre vacío';
EXCEPTION WHEN check_violation THEN NULL;
END;
$$;

-- Una categoría renombrada (con su clave) no se duplica al volver a sembrar.
UPDATE public.categorias SET nombre = 'Cortes y servicios'
 WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1' AND area = 'estudio' AND clave = 'honorarios';
SELECT public.sembrar_hogar('aaaaaaaa-1111-0000-0000-0000000000a1');
SELECT pg_temp.comprobar(
  (SELECT count(*) FROM public.categorias WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1'
      AND area = 'estudio' AND tipo = 'ingreso' AND clave = 'honorarios') = 1
  AND NOT EXISTS (SELECT 1 FROM public.categorias WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000a1'
      AND nombre = 'Honorarios'),
  'volver a sembrar no trae de vuelta "Honorarios"');

SELECT 'RUBRO OK' AS resultado;
ROLLBACK;
