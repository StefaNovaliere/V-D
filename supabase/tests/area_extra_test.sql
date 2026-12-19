-- =============================================================================
-- Prueba de 14_area_extra.sql. Igual que las otras: corre en el SQL Editor,
-- termina en ROLLBACK y si sale bien muestra "AREA EXTRA OK".
-- =============================================================================
BEGIN;

CREATE FUNCTION pg_temp.comprobar(ok boolean, que text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALLÓ: %', que; END IF; END; $$;

INSERT INTO auth.users (id, email) VALUES ('aaaaaaaa-0000-0000-0000-0000000000e1', 'extra-a@test');
INSERT INTO public.households (id, nombre) VALUES ('aaaaaaaa-1111-0000-0000-0000000000e1', 'A');
INSERT INTO public.household_members VALUES
  ('aaaaaaaa-1111-0000-0000-0000000000e1', 'aaaaaaaa-0000-0000-0000-0000000000e1', 'A', now());

SELECT pg_temp.comprobar(
  (SELECT nombre_area_extra IS NULL FROM public.configuracion WHERE household_id = 'aaaaaaaa-1111-0000-0000-0000000000e1'),
  'un hogar nuevo no tiene área extra');

-- Una categoría, un gasto y un gasto fijo en el área extra.
INSERT INTO public.categorias (id, household_id, area, tipo, nombre, clave)
VALUES ('aaaaaaaa-2222-0000-0000-0000000000e1', 'aaaaaaaa-1111-0000-0000-0000000000e1', 'extra', 'gasto', 'Expensas', 'expensas');
INSERT INTO public.movimientos (household_id, tipo, area, categoria_id, monto, fecha)
VALUES ('aaaaaaaa-1111-0000-0000-0000000000e1', 'gasto', 'extra', 'aaaaaaaa-2222-0000-0000-0000000000e1', 1000, current_date);
INSERT INTO public.gastos_fijos (household_id, area, categoria_id, concepto, monto, frecuencia, proximo_vencimiento)
VALUES ('aaaaaaaa-1111-0000-0000-0000000000e1', 'extra', 'aaaaaaaa-2222-0000-0000-0000000000e1', 'Expensas', 1000, 'mensual', current_date + 10);
SELECT pg_temp.comprobar(
  (SELECT count(*) FROM public.movimientos WHERE area = 'extra' AND household_id = 'aaaaaaaa-1111-0000-0000-0000000000e1') = 1,
  'se guarda un gasto del área extra');

-- Ingresos en el área extra, no.
DO $$
BEGIN
  INSERT INTO public.categorias (household_id, area, tipo, nombre)
  VALUES ('aaaaaaaa-1111-0000-0000-0000000000e1', 'extra', 'ingreso', 'Alquiler cobrado');
  RAISE EXCEPTION 'FALLÓ: aceptó un ingreso en el área extra';
EXCEPTION WHEN check_violation THEN NULL;
END;
$$;

-- Un área que no existe, tampoco.
DO $$
BEGIN
  INSERT INTO public.categorias (household_id, area, tipo, nombre)
  VALUES ('aaaaaaaa-1111-0000-0000-0000000000e1', 'quinta', 'gasto', 'Pileta');
  RAISE EXCEPTION 'FALLÓ: aceptó un área inventada';
EXCEPTION WHEN check_violation THEN NULL;
END;
$$;

SELECT 'AREA EXTRA OK' AS resultado;
ROLLBACK;
