-- =============================================================================
-- 09 · Varias personas con una sola cuenta
-- Para cuando la familia entra con un único mail y contraseña: después de
-- entrar, cada uno elige quién es ("Joel" o "Laura") y lo que carga queda a
-- su nombre. Los nombres se agregan desde Ajustes, con esa cuenta abierta.
-- Las cuentas que no tienen nombres cargados siguen funcionando como siempre.
-- Re-ejecutable.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.perfiles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL DEFAULT public.mi_hogar()
               REFERENCES public.households(id) ON DELETE CASCADE,
  -- La cuenta (mail) con la que entran las personas de este grupo.
  user_id      uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre       text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 1 AND 40),
  orden        int  NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, nombre)
);
CREATE INDEX IF NOT EXISTS perfiles_hogar ON public.perfiles (household_id);

ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "miembros del hogar" ON public.perfiles;
CREATE POLICY "miembros del hogar" ON public.perfiles
  FOR ALL TO authenticated
  USING (public.es_miembro(household_id))
  WITH CHECK (public.es_miembro(household_id));

-- Quién cargó cada movimiento, cuando la cuenta es compartida. Si se borra el
-- nombre, el movimiento queda y vuelve a mostrarse el de la cuenta.
ALTER TABLE public.movimientos
  ADD COLUMN IF NOT EXISTS perfil_id uuid REFERENCES public.perfiles(id) ON DELETE SET NULL;
