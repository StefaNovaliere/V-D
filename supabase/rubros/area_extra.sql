-- =============================================================================
-- Área extra: un lugar más, solo de gastos (por ejemplo, un departamento)
-- Prende el área en el hogar de un mail, con el nombre que elijas, y le carga
-- categorías para arrancar. Toca SOLO ese hogar.
--
-- Antes: 14_area_extra.sql corrido, y el mail invitado y con su hogar creado.
-- Cambiá el mail y el nombre y correlo en el SQL Editor. Es re-ejecutable:
-- no duplica categorías ni pisa las que hayan cambiado desde la app.
-- Para apagarla: UPDATE public.configuracion SET nombre_area_extra = NULL …
-- (lo cargado queda guardado y vuelve a verse si se prende otra vez).
-- =============================================================================

DO $$
DECLARE
  v_email  constant text := 'mail@ejemplo.com';   -- ← el mail de la cuenta
  v_nombre constant text := 'Departamento';        -- ← cómo se llama el área
  v_hogar uuid;
BEGIN
  SELECT m.household_id INTO v_hogar
    FROM public.household_members m JOIN auth.users u ON u.id = m.user_id
   WHERE lower(u.email) = lower(v_email);
  IF v_hogar IS NULL THEN
    RAISE EXCEPTION '% no está en ningún hogar. Primero invitalo y creale el hogar.', v_email;
  END IF;

  UPDATE public.configuracion SET nombre_area_extra = v_nombre WHERE household_id = v_hogar;

  INSERT INTO public.categorias (household_id, area, tipo, nombre, clave, orden) VALUES
    (v_hogar, 'extra', 'gasto', 'Alquiler',                 'alquiler',       1),
    (v_hogar, 'extra', 'gasto', 'Expensas',                 'expensas',       2),
    (v_hogar, 'extra', 'gasto', 'Luz',                      'luz',            3),
    (v_hogar, 'extra', 'gasto', 'Agua y gas',               'agua_gas',       4),
    (v_hogar, 'extra', 'gasto', 'Internet',                 'internet',       5),
    (v_hogar, 'extra', 'gasto', 'ABL e impuestos',          'impuestos',      6),
    (v_hogar, 'extra', 'gasto', 'Mantenimiento y arreglos', 'mantenimiento',  7),
    (v_hogar, 'extra', 'gasto', 'Seguro',                   'seguro',         8),
    (v_hogar, 'extra', 'gasto', 'Intereses y cargos de tarjeta', 'cargos_tarjeta', 90),
    (v_hogar, 'extra', 'gasto', 'Otros',                    'otros',          99)
  ON CONFLICT DO NOTHING;

  RAISE NOTICE 'Listo: el hogar % tiene el área %.', v_hogar, v_nombre;
END;
$$;
