-- =============================================================================
-- 08 · Cuentas y medios de pago, tarjetas con cuotas, cheques, pases entre
-- cuentas, pesos y dólares, y reparto de un gasto entre áreas.
-- Se corre después de 01–07. Re-ejecutable.
--
-- Idea general: un movimiento sigue siendo "un gasto o un ingreso de un área".
-- Lo nuevo es que además puede decir CON QUÉ se pagó (cuenta_id) y, según el
-- medio, cuándo sale de verdad la plata:
--   · efectivo o banco: el día del movimiento;
--   · tarjeta: en el resumen que le toca (una fila por cuota);
--   · cheque: cuando se debita o se deposita.
-- `fecha` es siempre el día que cuenta para el mes; `fecha_compra` guarda el
-- día real de la compra o de la entrega del cheque cuando no coinciden.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Cuentas: efectivo, cuentas de banco y tarjetas de crédito.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cuentas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id    uuid NOT NULL DEFAULT public.mi_hogar()
                  REFERENCES public.households(id) ON DELETE CASCADE,
  tipo            text NOT NULL CHECK (tipo IN ('efectivo', 'banco', 'tarjeta')),
  nombre          text NOT NULL,
  banco           text,
  clase           text CHECK (clase IN ('cuenta_corriente', 'caja_ahorro')),
  moneda          text NOT NULL DEFAULT 'ARS' CHECK (moneda IN ('ARS', 'USD')),
  -- Efectivo y banco: la plata que había ese día. Tarjeta: la deuda que ya
  -- traía y no se cargó compra por compra.
  saldo_inicial   numeric(14,2) NOT NULL DEFAULT 0,
  -- Los movimientos anteriores a este día no tocan el saldo: ya están
  -- adentro del saldo inicial.
  fecha_inicial   date NOT NULL,
  -- Banco: hasta cuánto pueden girar en descubierto.
  descubierto     numeric(14,2) CHECK (descubierto IS NULL OR descubierto >= 0),
  -- Tarjeta
  limite          numeric(14,2) CHECK (limite IS NULL OR limite >= 0),
  dia_cierre      smallint CHECK (dia_cierre IS NULL OR dia_cierre BETWEEN 1 AND 31),
  dia_vencimiento smallint CHECK (dia_vencimiento IS NULL OR dia_vencimiento BETWEEN 1 AND 31),
  -- De qué cuenta suelen pagar el resumen (solo para sugerirla).
  cuenta_pago_id  uuid,
  activa          boolean NOT NULL DEFAULT true,
  orden           int NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, nombre),
  UNIQUE (id, household_id),
  CHECK (tipo <> 'tarjeta' OR moneda = 'ARS'),
  FOREIGN KEY (cuenta_pago_id, household_id)
    REFERENCES public.cuentas (id, household_id) ON DELETE SET NULL (cuenta_pago_id)
);

-- ---------------------------------------------------------------------------
-- Cheques: los que entregan (emitidos) y los que reciben.
--   pendiente → todavía no se debitó / no se cobró
--   cobrado   → emitido: se debitó de la cuenta · recibido: se depositó o cobró
--   anulado, rechazado, endosado (recibido que se le pasó a un tercero)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cheques (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  uuid NOT NULL DEFAULT public.mi_hogar()
                REFERENCES public.households(id) ON DELETE CASCADE,
  tipo          text NOT NULL CHECK (tipo IN ('emitido', 'recibido')),
  -- Emitido: la cuenta de la que sale. Recibido: dónde se depositó (o la
  -- caja de efectivo si se cobró por ventanilla); vacío mientras está en cartera.
  cuenta_id     uuid,
  -- Recibido: el banco del cheque.
  banco         text,
  numero        text,
  monto         numeric(14,2) NOT NULL CHECK (monto > 0),
  fecha_emision date,
  fecha_pago    date NOT NULL,
  -- A quién se le dio o quién lo entregó.
  contraparte   text,
  estado        text NOT NULL DEFAULT 'pendiente'
                CHECK (estado IN ('pendiente', 'cobrado', 'anulado', 'rechazado', 'endosado')),
  fecha_estado  date,
  nota          text,
  creado_por    uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, household_id),
  FOREIGN KEY (cuenta_id, household_id)
    REFERENCES public.cuentas (id, household_id) ON DELETE SET NULL (cuenta_id)
);

CREATE INDEX IF NOT EXISTS cheques_pendientes ON public.cheques (household_id, fecha_pago)
  WHERE estado = 'pendiente';

-- ---------------------------------------------------------------------------
-- Pases entre cuentas: transferencias, extracciones, depósitos, compra o
-- venta de dólares y pago del resumen de la tarjeta. No son gastos ni
-- ingresos: la plata cambia de lugar, no sale de la familia.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transferencias (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  uuid NOT NULL DEFAULT public.mi_hogar()
                REFERENCES public.households(id) ON DELETE CASCADE,
  tipo          text NOT NULL DEFAULT 'transferencia'
                CHECK (tipo IN ('transferencia', 'pago_tarjeta')),
  fecha         date NOT NULL,
  origen_id     uuid NOT NULL,
  destino_id    uuid NOT NULL,
  -- En la moneda de la cuenta de origen.
  monto         numeric(14,2) NOT NULL CHECK (monto > 0),
  -- En la moneda de la cuenta de destino (distinto de `monto` solo si se
  -- cambian pesos por dólares o al revés).
  monto_destino numeric(14,2) NOT NULL CHECK (monto_destino > 0),
  -- pago_tarjeta: qué resumen se pagó ('aaaa-mm').
  resumen       text CHECK (resumen IS NULL OR resumen ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  nota          text,
  creado_por    uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (origen_id <> destino_id),
  FOREIGN KEY (origen_id, household_id)
    REFERENCES public.cuentas (id, household_id) ON DELETE CASCADE,
  FOREIGN KEY (destino_id, household_id)
    REFERENCES public.cuentas (id, household_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS transferencias_origen ON public.transferencias (origen_id);
CREATE INDEX IF NOT EXISTS transferencias_destino ON public.transferencias (destino_id);

-- ---------------------------------------------------------------------------
-- Movimientos: con qué se pagó, en qué moneda, cuotas, cheque y reparto.
-- ---------------------------------------------------------------------------
ALTER TABLE public.movimientos
  ADD COLUMN IF NOT EXISTS cuenta_id      uuid,
  -- `monto` va SIEMPRE en pesos, que es en lo que se arma el resumen. Si el
  -- movimiento fue en dólares, acá queda el original y la cotización usada.
  ADD COLUMN IF NOT EXISTS moneda         text NOT NULL DEFAULT 'ARS',
  ADD COLUMN IF NOT EXISTS monto_original numeric(14,2),
  ADD COLUMN IF NOT EXISTS cotizacion     numeric(14,4),
  ADD COLUMN IF NOT EXISTS fecha_compra   date,
  -- Tarjeta: en qué resumen cae ('aaaa-mm', el mes en que vence).
  ADD COLUMN IF NOT EXISTS resumen        text,
  -- Compra en cuotas: todas las cuotas comparten compra_id.
  ADD COLUMN IF NOT EXISTS compra_id      uuid,
  ADD COLUMN IF NOT EXISTS cuota_numero   smallint,
  ADD COLUMN IF NOT EXISTS cuotas_total   smallint,
  -- Gasto repartido entre áreas: todas las partes comparten grupo_id.
  ADD COLUMN IF NOT EXISTS grupo_id       uuid,
  ADD COLUMN IF NOT EXISTS cheque_id      uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_cuenta_fk') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_cuenta_fk
      FOREIGN KEY (cuenta_id, household_id)
      REFERENCES public.cuentas (id, household_id) ON DELETE SET NULL (cuenta_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_cheque_fk') THEN
    -- Borrar un cheque borra el gasto o el ingreso que representaba.
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_cheque_fk
      FOREIGN KEY (cheque_id, household_id)
      REFERENCES public.cheques (id, household_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_moneda_ok') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_moneda_ok CHECK (
      (moneda = 'ARS' AND monto_original IS NULL AND cotizacion IS NULL)
      -- Los IS NOT NULL van explícitos: un CHECK que da NULL se acepta.
      OR (moneda = 'USD' AND monto_original IS NOT NULL AND cotizacion IS NOT NULL
          AND monto_original > 0 AND cotizacion > 0)
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_resumen_ok') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_resumen_ok
      CHECK (resumen IS NULL OR resumen ~ '^\d{4}-(0[1-9]|1[0-2])$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_cuotas_ok') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_cuotas_ok CHECK (
      (cuota_numero IS NULL AND cuotas_total IS NULL)
      OR (cuota_numero IS NOT NULL AND cuotas_total IS NOT NULL
          AND cuota_numero BETWEEN 1 AND cuotas_total AND cuotas_total <= 120)
    );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS movimientos_cuenta ON public.movimientos (cuenta_id, fecha) WHERE cuenta_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimientos_resumen ON public.movimientos (cuenta_id, resumen) WHERE resumen IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimientos_compra ON public.movimientos (compra_id) WHERE compra_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimientos_grupo ON public.movimientos (grupo_id) WHERE grupo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimientos_cheque ON public.movimientos (cheque_id) WHERE cheque_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Gastos fijos: con qué se pagan y, si corresponde, cómo se reparten.
-- reparto: [{"area": "casa", "categoria_id": "…", "pct": 50}, …] (suma 100).
-- ---------------------------------------------------------------------------
ALTER TABLE public.gastos_fijos
  ADD COLUMN IF NOT EXISTS cuenta_id uuid,
  ADD COLUMN IF NOT EXISTS reparto   jsonb;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'gastos_fijos_cuenta_fk') THEN
    ALTER TABLE public.gastos_fijos ADD CONSTRAINT gastos_fijos_cuenta_fk
      FOREIGN KEY (cuenta_id, household_id)
      REFERENCES public.cuentas (id, household_id) ON DELETE SET NULL (cuenta_id);
  END IF;
END;
$$;

-- Un gasto fijo repartido carga una fila por área: el "un pago por período"
-- pasa a ser por área.
DROP INDEX IF EXISTS public.movimientos_un_pago_por_periodo;
CREATE UNIQUE INDEX movimientos_un_pago_por_periodo
  ON public.movimientos (gasto_fijo_id, periodo, area)
  WHERE gasto_fijo_id IS NOT NULL AND periodo IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Configuración: dólares y la guía de primeros pasos.
-- ---------------------------------------------------------------------------
ALTER TABLE public.configuracion
  ADD COLUMN IF NOT EXISTS usa_dolares      boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cotizacion_usd   numeric(14,2) CHECK (cotizacion_usd IS NULL OR cotizacion_usd > 0),
  -- Pasos que marcaron como hechos o "no lo usamos": ["cheques", …]
  ADD COLUMN IF NOT EXISTS pasos_omitidos   jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS guia_cerrada     boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- Seguridad por filas
-- ---------------------------------------------------------------------------
ALTER TABLE public.cuentas        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cheques        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transferencias ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cuentas', 'cheques', 'transferencias']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "miembros del hogar" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "miembros del hogar" ON public.%I
         FOR ALL TO authenticated
         USING (public.es_miembro(household_id))
         WITH CHECK (public.es_miembro(household_id))', t);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- En qué resumen cae una compra con tarjeta. Mismo cálculo que resumenDe()
-- en src/lib/cuentas.js. El resumen se nombra por el mes en que VENCE.
--   · cierra el día de cierre del mes de la compra (o del siguiente si la
--     compra fue después del cierre);
--   · vence ese mismo mes si el día de vencimiento es posterior al de cierre,
--     y si no, el mes siguiente.
-- Sin días cargados: el mes siguiente al de la compra.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resumen_de(p_fecha date, p_cierre smallint, p_vencimiento smallint)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT to_char(
    date_trunc('month', p_fecha)
      + make_interval(months =>
          CASE WHEN p_cierre IS NULL OR p_vencimiento IS NULL THEN 1
               ELSE (CASE WHEN extract(day FROM p_fecha) <= p_cierre THEN 0 ELSE 1 END)
                  + (CASE WHEN p_vencimiento > p_cierre THEN 0 ELSE 1 END)
          END),
    'YYYY-MM')
$$;

-- ---------------------------------------------------------------------------
-- Saldos. Mismo cálculo que calcularSaldos() en src/lib/cuentas.js.
--   · Efectivo y banco: saldo inicial + lo que entró − lo que salió, desde la
--     fecha inicial hasta hoy. Lo pagado con cheque cuenta recién cuando el
--     cheque está cobrado.
--   · Tarjeta: la deuda total, cuotas futuras incluidas (es lo que le resta
--     al límite): deuda inicial + consumos − devoluciones − pagos.
-- `cheques_pendientes`: cheques emitidos de esa cuenta que todavía no se
-- debitaron.
-- Corre con los permisos de quien llama: la RLS deja ver solo el propio hogar.
-- ---------------------------------------------------------------------------
-- 10_plata_camiones.sql la reemplaza (suma los cheques de los camiones): si ya se corrió, no se vuelve a esta versión.
DO $guarda$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'cheques' AND column_name = 'de_camiones') THEN RETURN; END IF;
  EXECUTE $fn$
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
    END AS saldo,
    coalesce((SELECT sum(q.monto) FROM cheques q
               WHERE q.cuenta_id = c.id AND q.tipo = 'emitido' AND q.estado = 'pendiente'), 0)
      AS cheques_pendientes
  FROM cuentas c
$$;
  $fn$;
END;
$guarda$;

-- Cuánto suma cada resumen de cada tarjeta, desde un mes en adelante.
CREATE OR REPLACE FUNCTION public.resumenes_tarjetas(p_desde text)
RETURNS TABLE (cuenta_id uuid, resumen text, total numeric, cantidad int)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT m.cuenta_id, m.resumen,
         sum(CASE WHEN m.tipo = 'gasto' THEN m.monto ELSE -m.monto END),
         count(*)::int
    FROM movimientos m
    JOIN cuentas c ON c.id = m.cuenta_id AND c.tipo = 'tarjeta'
   WHERE m.resumen IS NOT NULL AND m.resumen >= p_desde
   GROUP BY m.cuenta_id, m.resumen
$$;

REVOKE EXECUTE ON FUNCTION public.saldos_cuentas() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.resumenes_tarjetas(text) FROM anon, public;
GRANT  EXECUTE ON FUNCTION public.saldos_cuentas() TO authenticated, service_role;
GRANT  EXECUTE ON FUNCTION public.resumenes_tarjetas(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Gastos fijos automáticos, ahora con medio de pago y reparto entre áreas.
-- Reemplaza la versión de 06_mejoras.sql.
-- ---------------------------------------------------------------------------
-- El día del mes en que vence de verdad. Sin esto, un vencimiento del 31 pasa
-- a ser del 28 después de febrero y no vuelve más al 31.
ALTER TABLE public.gastos_fijos
  ADD COLUMN IF NOT EXISTS dia_del_mes smallint CHECK (dia_del_mes BETWEEN 1 AND 31);

CREATE OR REPLACE FUNCTION public.ajustar_dia(p_fecha date, p_dia smallint)
RETURNS date
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE WHEN p_dia IS NULL THEN p_fecha
    ELSE (date_trunc('month', p_fecha)
          + make_interval(days => LEAST(p_dia::int,
              extract(day FROM (date_trunc('month', p_fecha) + interval '1 month - 1 day'))::int) - 1))::date
  END
$$;

-- El día en que vence un resumen de tarjeta ('aaaa-mm'). Igual que
-- vencimientoDeResumen() en src/lib/cuentas.js.
CREATE OR REPLACE FUNCTION public.vencimiento_de_resumen(p_resumen text, p_dia smallint)
RETURNS date
LANGUAGE sql IMMUTABLE
AS $$
  SELECT public.ajustar_dia(to_date(p_resumen || '-01', 'YYYY-MM-DD'), COALESCE(p_dia, 10::smallint))
$$;

-- 11_integridad.sql la reemplaza: si ya se corrió, no se vuelve a esta versión.
DO $guarda$
BEGIN
  IF to_regprocedure('public.version_esquema()') IS NOT NULL THEN RETURN; END IF;
  EXECUTE $fn$
CREATE OR REPLACE FUNCTION public.cargar_fijos_vencidos_de(p_household uuid)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g record;
  p record;
  v_cuenta record;
  v_hoy date := public.hoy_argentina();
  v_vence date;
  v_cargados int := 0;
  v_vueltas int;
  v_deducible uuid;
  v_resumen text;
  v_fecha date;
  v_compra date;
  v_grupo uuid;
  v_partes int;
  v_resto numeric(14,2);
  v_monto numeric(14,2);
  v_nuevo boolean;
BEGIN
  FOR g IN
    SELECT * FROM gastos_fijos
     WHERE household_id = p_household AND activo AND automatico AND monto > 0
       AND proximo_vencimiento <= v_hoy
     FOR UPDATE SKIP LOCKED  -- si otro proceso lo está cargando, lo deja
  LOOP
    SELECT tipo, dia_cierre, dia_vencimiento INTO v_cuenta FROM cuentas WHERE id = g.cuenta_id;
    v_partes := CASE WHEN jsonb_typeof(g.reparto) = 'array' THEN jsonb_array_length(g.reparto) ELSE 0 END;
    v_vence := g.proximo_vencimiento;
    v_vueltas := 0;
    WHILE v_vence <= v_hoy AND v_vueltas < 24 LOOP
      v_resumen := CASE WHEN v_cuenta.tipo = 'tarjeta'
                        THEN public.resumen_de(v_vence, v_cuenta.dia_cierre, v_cuenta.dia_vencimiento) END;
      -- Con tarjeta el gasto cuenta el día en que vence el resumen, como
      -- cualquier otra compra con tarjeta.
      v_fecha := CASE WHEN v_resumen IS NULL THEN v_vence
                      ELSE public.vencimiento_de_resumen(v_resumen, v_cuenta.dia_vencimiento) END;
      v_compra := CASE WHEN v_resumen IS NULL THEN NULL ELSE v_vence END;
      v_nuevo := false;
      IF v_partes < 2 THEN
        SELECT concepto_deducible_id INTO v_deducible FROM categorias WHERE id = g.categoria_id;
        INSERT INTO movimientos (household_id, tipo, area, categoria_id, monto, fecha, nota,
                                 creado_por, origen, persona_id, gasto_fijo_id, patente,
                                 concepto_deducible_id, periodo, cuenta_id, resumen, fecha_compra)
        VALUES (g.household_id, 'gasto', g.area, g.categoria_id, g.monto, v_fecha, g.concepto,
                NULL, 'fijo', g.persona_id, g.id, g.patente, v_deducible, v_vence, g.cuenta_id, v_resumen, v_compra)
        ON CONFLICT (gasto_fijo_id, periodo, area) WHERE gasto_fijo_id IS NOT NULL AND periodo IS NOT NULL
        DO NOTHING;
        IF FOUND THEN v_nuevo := true; END IF;
      ELSE
        v_grupo := gen_random_uuid();
        v_resto := g.monto;
        FOR p IN
          SELECT e.value ->> 'area' AS area, (e.value ->> 'categoria_id')::uuid AS categoria_id,
                 (e.value ->> 'pct')::numeric AS pct, e.ordinality AS n
            FROM jsonb_array_elements(g.reparto) WITH ORDINALITY AS e
           ORDER BY e.ordinality
        LOOP
          -- La última parte se lleva el resto, para que la suma dé exacta.
          v_monto := CASE WHEN p.n = v_partes THEN v_resto ELSE round(g.monto * p.pct / 100, 2) END;
          v_resto := v_resto - v_monto;
          CONTINUE WHEN v_monto <= 0;
          INSERT INTO movimientos (household_id, tipo, area, categoria_id, monto, fecha, nota,
                                   creado_por, origen, gasto_fijo_id, patente, periodo,
                                   cuenta_id, resumen, grupo_id, fecha_compra)
          VALUES (g.household_id, 'gasto', p.area, p.categoria_id, v_monto, v_fecha, g.concepto,
                  NULL, 'fijo', g.id, CASE WHEN p.area = 'camiones' THEN g.patente END, v_vence,
                  g.cuenta_id, v_resumen, v_grupo, v_compra)
          ON CONFLICT (gasto_fijo_id, periodo, area) WHERE gasto_fijo_id IS NOT NULL AND periodo IS NOT NULL
          DO NOTHING;
          IF FOUND THEN v_nuevo := true; END IF;
        END LOOP;
      END IF;
      IF v_nuevo THEN v_cargados := v_cargados + 1; END IF;
      v_vence := public.ajustar_dia(public.siguiente_vencimiento(v_vence, g.frecuencia), g.dia_del_mes);
      v_vueltas := v_vueltas + 1;
    END LOOP;
    UPDATE gastos_fijos SET proximo_vencimiento = v_vence WHERE id = g.id;
  END LOOP;
  RETURN v_cargados;
END;
$$;
  $fn$;
END;
$guarda$;

REVOKE EXECUTE ON FUNCTION public.cargar_fijos_vencidos_de(uuid) FROM anon, authenticated, public;
GRANT  EXECUTE ON FUNCTION public.cargar_fijos_vencidos_de(uuid) TO service_role;

-- Categorías nuevas (ver 03_datos_iniciales.sql) en los hogares que ya existían.
SELECT public.sembrar_hogar(id) FROM public.households;
