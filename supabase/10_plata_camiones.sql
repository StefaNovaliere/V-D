-- =============================================================================
-- 10 · Dónde está la plata de los camiones
-- Lo que dejan los camiones llega de Mis Cargas y ya suma en el balance del
-- mes. Pero esa plata cae en las mismas cuentas de la familia (o en cheques,
-- o en efectivo), y la app no sabía dónde. Acá se anota: entró a tal cuenta,
-- nos dieron un cheque, pagamos algo del camión con tal cuenta o con un
-- cheque propio. Nada de esto es un gasto ni un ingreso nuevo (ya los cuenta
-- Mis Cargas): solo mueve el saldo de las cuentas.
-- Re-ejecutable.
-- =============================================================================

-- Pases con un solo lado: la plata viene de los camiones o va a los camiones.
--   cobro_camiones: entra a una cuenta (destino_id), sin origen.
--   pago_camiones:  sale de una cuenta (origen_id) para algo del camión, sin destino.
ALTER TABLE public.transferencias ALTER COLUMN origen_id DROP NOT NULL;
ALTER TABLE public.transferencias ALTER COLUMN destino_id DROP NOT NULL;

ALTER TABLE public.transferencias DROP CONSTRAINT IF EXISTS transferencias_tipo_check;
ALTER TABLE public.transferencias ADD CONSTRAINT transferencias_tipo_check
  CHECK (tipo IN ('transferencia', 'pago_tarjeta', 'cobro_camiones', 'pago_camiones'));

ALTER TABLE public.transferencias DROP CONSTRAINT IF EXISTS transferencias_lados_check;
ALTER TABLE public.transferencias ADD CONSTRAINT transferencias_lados_check CHECK (
  CASE tipo
    WHEN 'cobro_camiones' THEN origen_id IS NULL AND destino_id IS NOT NULL
    WHEN 'pago_camiones'  THEN origen_id IS NOT NULL AND destino_id IS NULL
    ELSE origen_id IS NOT NULL AND destino_id IS NOT NULL
  END
);

-- Cheques de los camiones: un cheque que les dieron por un flete, o uno
-- propio con el que pagaron algo del camión. No tienen gasto ni ingreso
-- atado (eso ya viene de Mis Cargas); mueven el saldo de la cuenta cuando
-- se cobran o se debitan.
ALTER TABLE public.cheques
  ADD COLUMN IF NOT EXISTS de_camiones boolean NOT NULL DEFAULT false;

-- Saldos: lo mismo que en 08_cuentas.sql, más los cheques de los camiones.
CREATE OR REPLACE FUNCTION public.saldos_cuentas()
RETURNS TABLE (cuenta_id uuid, saldo numeric, cheques_pendientes numeric)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT
    c.id,
    CASE WHEN c.tipo = 'tarjeta' THEN
      c.saldo_inicial
      + coalesce((SELECT sum(CASE WHEN m.tipo = 'gasto' THEN m.monto ELSE -m.monto END)
                    FROM movimientos m WHERE m.cuenta_id = c.id), 0)
      + coalesce((SELECT sum(t.monto) FROM transferencias t WHERE t.origen_id = c.id), 0)
      - coalesce((SELECT sum(t.monto_destino) FROM transferencias t WHERE t.destino_id = c.id), 0)
    ELSE
      c.saldo_inicial
      + coalesce((
          SELECT sum((CASE WHEN m.tipo = 'ingreso' THEN 1 ELSE -1 END)
                     * (CASE WHEN c.moneda = 'USD' THEN coalesce(m.monto_original, 0) ELSE m.monto END))
            FROM movimientos m
            LEFT JOIN cheques q ON q.id = m.cheque_id
           WHERE m.cuenta_id = c.id
             AND m.fecha >= c.fecha_inicial
             AND CASE WHEN m.cheque_id IS NULL THEN m.fecha <= public.hoy_argentina()
                      ELSE q.estado = 'cobrado' END), 0)
      - coalesce((SELECT sum(t.monto) FROM transferencias t
                   WHERE t.origen_id = c.id AND t.fecha >= c.fecha_inicial
                     AND t.fecha <= public.hoy_argentina()), 0)
      + coalesce((SELECT sum(t.monto_destino) FROM transferencias t
                   WHERE t.destino_id = c.id AND t.fecha >= c.fecha_inicial
                     AND t.fecha <= public.hoy_argentina()), 0)
      + coalesce((SELECT sum(CASE WHEN q.tipo = 'recibido' THEN q.monto ELSE -q.monto END)
                    FROM cheques q
                   WHERE q.de_camiones AND q.cuenta_id = c.id AND q.estado = 'cobrado'
                     AND coalesce(q.fecha_estado, q.fecha_pago) >= c.fecha_inicial), 0)
    END AS saldo,
    coalesce((SELECT sum(q.monto) FROM cheques q
               WHERE q.cuenta_id = c.id AND q.tipo = 'emitido' AND q.estado = 'pendiente'), 0)
      AS cheques_pendientes
  FROM cuentas c
$$;

REVOKE EXECUTE ON FUNCTION public.saldos_cuentas() FROM anon, public;
GRANT  EXECUTE ON FUNCTION public.saldos_cuentas() TO authenticated, service_role;

-- De qué mes de viajes es cada anotación ('aaaa-mm'). Un cheque a 45 días que
-- llega en enero puede ser de los viajes de diciembre: cuenta para diciembre.
-- Vacío en lo anotado antes de este cambio: se toma el mes de la fecha.
ALTER TABLE public.transferencias
  ADD COLUMN IF NOT EXISTS mes_camiones text CHECK (mes_camiones IS NULL OR mes_camiones ~ '^\d{4}-(0[1-9]|1[0-2])$');
ALTER TABLE public.cheques
  ADD COLUMN IF NOT EXISTS mes_camiones text CHECK (mes_camiones IS NULL OR mes_camiones ~ '^\d{4}-(0[1-9]|1[0-2])$');
