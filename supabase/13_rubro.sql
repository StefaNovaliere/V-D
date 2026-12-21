-- =============================================================================
-- 13 · El rubro de cada hogar
-- La app nació para un estudio, unos camiones y una casa. Con esto cada hogar
-- puede llamar a su negocio como quiera ("Peluquería") y apagar Camiones (y
-- con eso Mis Cargas). Los valores por defecto dejan todo como estaba: un
-- hogar que no cambia nada sigue viendo Estudio, Camiones y Casa.
-- Para configurar un hogar: supabase/rubros/. Re-ejecutable.
-- =============================================================================

ALTER TABLE public.configuracion
  ADD COLUMN IF NOT EXISTS nombre_negocio text,
  ADD COLUMN IF NOT EXISTS usa_camiones   boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'configuracion_nombre_negocio_largo') THEN
    ALTER TABLE public.configuracion ADD CONSTRAINT configuracion_nombre_negocio_largo
      CHECK (nombre_negocio IS NULL OR length(btrim(nombre_negocio)) BETWEEN 1 AND 30);
  END IF;
END;
$$;

COMMENT ON COLUMN public.configuracion.nombre_negocio IS
  'Cómo se llama el área del negocio (internamente, "estudio"). Vacío = "Estudio".';
COMMENT ON COLUMN public.configuracion.usa_camiones IS
  'Si el hogar tiene camiones. En false la app no muestra Camiones ni Mis Cargas.';
