-- =============================================================================
-- 14 · Un área más, solo para el hogar que la prende
-- Además de casa, negocio y camiones, un hogar puede llevar aparte los gastos
-- de otro lugar (por ejemplo, un departamento). Internamente se llama
-- "extra"; se prende poniéndole nombre en configuracion.nombre_area_extra.
-- Vacío = apagada: los hogares que no la usan no la ven. Es solo de gastos.
-- Para prenderla en un hogar: supabase/rubros/area_extra.sql. Re-ejecutable.
-- =============================================================================

ALTER TABLE public.configuracion
  ADD COLUMN IF NOT EXISTS nombre_area_extra text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'configuracion_nombre_area_extra_largo') THEN
    ALTER TABLE public.configuracion ADD CONSTRAINT configuracion_nombre_area_extra_largo
      CHECK (nombre_area_extra IS NULL OR length(btrim(nombre_area_extra)) BETWEEN 1 AND 30);
  END IF;
END;
$$;

COMMENT ON COLUMN public.configuracion.nombre_area_extra IS
  'Nombre del área extra (internamente, "extra"), solo de gastos. Vacío = el hogar no la usa.';

-- Las tablas que guardan un área aceptan también "extra". Sueldos y plata
-- por cobrar quedan como estaban: el área extra es solo de gastos.
ALTER TABLE public.categorias   DROP CONSTRAINT IF EXISTS categorias_area_check;
ALTER TABLE public.categorias   ADD  CONSTRAINT categorias_area_check
  CHECK (area IN ('casa', 'estudio', 'camiones', 'extra'));
ALTER TABLE public.movimientos  DROP CONSTRAINT IF EXISTS movimientos_area_check;
ALTER TABLE public.movimientos  ADD  CONSTRAINT movimientos_area_check
  CHECK (area IN ('casa', 'estudio', 'camiones', 'extra'));
ALTER TABLE public.gastos_fijos DROP CONSTRAINT IF EXISTS gastos_fijos_area_check;
ALTER TABLE public.gastos_fijos ADD  CONSTRAINT gastos_fijos_area_check
  CHECK (area IN ('casa', 'estudio', 'camiones', 'extra'));

-- En el área extra no hay ingresos.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'categorias_extra_solo_gastos') THEN
    ALTER TABLE public.categorias ADD CONSTRAINT categorias_extra_solo_gastos
      CHECK (area <> 'extra' OR tipo = 'gasto');
  END IF;
END;
$$;
