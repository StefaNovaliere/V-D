-- =============================================================================
-- 15 · Pagar en partes
-- Un gasto pagado con varios medios (mitad transferencia, otra parte con
-- cheque, el resto con tarjeta) se guarda como un movimiento por medio, y
-- todos comparten pago_id. Así cada cuenta, cada cheque y cada resumen de
-- tarjeta siguen funcionando como siempre, y la app sabe que son un solo
-- gasto para mostrarlo junto y borrarlo entero. Re-ejecutable.
-- =============================================================================

ALTER TABLE public.movimientos
  ADD COLUMN IF NOT EXISTS pago_id uuid;

CREATE INDEX IF NOT EXISTS movimientos_pago ON public.movimientos (pago_id) WHERE pago_id IS NOT NULL;

COMMENT ON COLUMN public.movimientos.pago_id IS
  'Partes de un mismo gasto pagado con varios medios: todas comparten este id.';
