-- =============================================================================
-- 12 · Seguridad
-- Se corre después de 01–11. Re-ejecutable.
--
-- La dirección de Mis Cargas tiene que ser una Edge Function de Supabase.
-- La sincronización la llama desde el servidor con el token: si se pudiera
-- guardar cualquier dirección, ese servidor le pediría cosas a cualquier
-- sitio (y le mandaría el token). Va como regla de la tabla y no dentro de
-- guardar_conexion_mis_cargas(), para que rija aunque se vuelva a correr
-- 04_mis_cargas.sql.
-- =============================================================================

ALTER TABLE public.mis_cargas_conexion DROP CONSTRAINT IF EXISTS mis_cargas_conexion_url_check;
ALTER TABLE public.mis_cargas_conexion
  ADD CONSTRAINT mis_cargas_conexion_url_check
  CHECK (url ~ '^https://[a-z0-9]+\.supabase\.co/functions/v1/[A-Za-z0-9_-]+$')
  NOT VALID;

-- Las direcciones ya guardadas: si alguna no cumple, la regla igual vale para
-- lo nuevo y la sincronización la rechaza; se avisa para volver a cargarla.
DO $$
BEGIN
  ALTER TABLE public.mis_cargas_conexion VALIDATE CONSTRAINT mis_cargas_conexion_url_check;
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'Hay una dirección de Mis Cargas guardada que no es una Edge Function de Supabase: volvé a cargarla en Ajustes.';
END;
$$;
