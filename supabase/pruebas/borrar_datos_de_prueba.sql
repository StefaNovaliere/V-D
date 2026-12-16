-- =============================================================================
-- Borra los DATOS DE PRUEBA que cargó cargar_datos_de_prueba.sql: todo lo que
-- tiene un id que empieza con da7a0000, y lo que se cargó en la app usando
-- esas cuentas, tarjetas, cheques o gastos fijos (por ejemplo, si pagaron un
-- resumen de la "Visa Galicia" de prueba).
--
-- 1. Cambiá el mail de abajo. 2. Pegalo en el SQL Editor y tocá Run.
-- No toca lo que cargaron con sus propias cuentas, ni las categorías, ni los
-- perfiles, ni lo que llega de Mis Cargas.
-- =============================================================================
BEGIN;

CREATE TEMP TABLE _ctx ON COMMIT DROP AS
SELECT m.household_id AS hogar
FROM public.household_members m
JOIN auth.users u ON u.id = m.user_id
WHERE lower(u.email) = lower('PONÉ_ACÁ_EL_MAIL');
ALTER TABLE _ctx ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF (SELECT count(*) FROM _ctx) <> 1 THEN
    RAISE EXCEPTION 'No encontré un hogar para ese mail. ¿Cambiaste PONÉ_ACÁ_EL_MAIL?';
  END IF;
END $$;

CREATE TEMP TABLE _prueba ON COMMIT DROP AS
SELECT id FROM public.cuentas
WHERE household_id = (SELECT hogar FROM _ctx) AND id::text LIKE 'da7a0000-%';
ALTER TABLE _prueba ENABLE ROW LEVEL SECURITY;

DELETE FROM public.movimientos
WHERE household_id = (SELECT hogar FROM _ctx)
  AND (id::text LIKE 'da7a0000-%'
       OR cuenta_id IN (SELECT id FROM _prueba)
       OR gasto_fijo_id::text LIKE 'da7a0000-%'
       OR cheque_id::text LIKE 'da7a0000-%'
       OR persona_id::text LIKE 'da7a0000-%');
DELETE FROM public.transferencias
WHERE household_id = (SELECT hogar FROM _ctx)
  AND (id::text LIKE 'da7a0000-%' OR origen_id IN (SELECT id FROM _prueba) OR destino_id IN (SELECT id FROM _prueba));
DELETE FROM public.cheques
WHERE household_id = (SELECT hogar FROM _ctx) AND (id::text LIKE 'da7a0000-%' OR cuenta_id IN (SELECT id FROM _prueba));
DELETE FROM public.por_cobrar WHERE household_id = (SELECT hogar FROM _ctx) AND id::text LIKE 'da7a0000-%';
DELETE FROM public.gastos_fijos
WHERE household_id = (SELECT hogar FROM _ctx) AND (id::text LIKE 'da7a0000-%' OR persona_id::text LIKE 'da7a0000-%');
DELETE FROM public.personas WHERE household_id = (SELECT hogar FROM _ctx) AND id::text LIKE 'da7a0000-%';
-- Las tarjetas antes que los bancos con los que se pagan.
DELETE FROM public.cuentas WHERE id IN (SELECT id FROM _prueba) AND tipo = 'tarjeta';
DELETE FROM public.cuentas WHERE id IN (SELECT id FROM _prueba);

SELECT 'DATOS DE PRUEBA BORRADOS' AS resultado;
COMMIT;
