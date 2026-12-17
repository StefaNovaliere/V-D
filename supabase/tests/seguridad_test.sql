-- =============================================================================
-- Prueba de 12_seguridad.sql. Corre en el SQL Editor, termina en ROLLBACK y si
-- sale bien muestra "SEGURIDAD OK".
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

INSERT INTO auth.users (id, email) VALUES ('5e5e5e5e-0000-0000-0000-000000000001', 'seguridad@test');
INSERT INTO public.households (id, nombre) VALUES ('5e5e5e5e-1111-0000-0000-000000000000', 'Prueba seguridad');
INSERT INTO public.household_members (household_id, user_id, nombre)
VALUES ('5e5e5e5e-1111-0000-0000-000000000000', '5e5e5e5e-0000-0000-0000-000000000001', 'Ana');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"5e5e5e5e-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '5e5e5e5e-0000-0000-0000-000000000001', true);

-- La dirección de la Edge Function de Mis Cargas se acepta
SELECT public.guardar_conexion_mis_cargas('https://abcdefghij0123456789.supabase.co/functions/v1/ingreso-mensual', 'mc_x');
SELECT pg_temp.comprobar((SELECT conectado FROM public.estado_mis_cargas()), 'acepta la Edge Function de Mis Cargas');

-- Cualquier otra, no
DO $$
DECLARE
  u text;
BEGIN
  FOREACH u IN ARRAY ARRAY[
    'https://sitio-cualquiera.com/api',
    'https://abc.supabase.co.otro-sitio.com/functions/v1/x',
    'https://abc.supabase.co/functions/v1/x?redirigir=https://otro',
    'https://abc.supabase.co/rest/v1/tabla'
  ] LOOP
    BEGIN
      PERFORM public.guardar_conexion_mis_cargas(u, 'mc_x');
      RAISE EXCEPTION 'FALLÓ: se aceptó %', u;
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END LOOP;
END;
$$;

RESET ROLE;
SELECT 'SEGURIDAD OK' AS resultado;
ROLLBACK;
