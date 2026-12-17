-- =============================================================================
-- 11 · Integridad de los datos
-- Reglas que hasta ahora cuidaba solo la app y que pasan a cuidarse también
-- en la base, para que ningún dato quede mal aunque se cargue por otro lado
-- (el SQL Editor, una función, otra versión de la app):
--   1. Un movimiento, un comprobante o una "plata por cobrar" no pueden
--      apuntar a datos de otro hogar.
--   2. Los nombres de las personas que usan una cuenta compartida son únicos
--      en el hogar, y la cuenta tiene que ser del hogar.
--   3. Los pasos omitidos de la guía son una lista.
--   4. El reparto de un gasto fijo se valida (áreas distintas, categorías del
--      hogar y del área, porcentajes que suman 100) y la carga automática de
--      un gasto repartido guarda la persona y el concepto deducible.
--   5. Volver a correr un script viejo no pisa lo que cambió uno posterior.
--   6. Las cuentas son de una sola moneda: un movimiento en pesos no puede ir
--      a una cuenta en dólares (ni al revés).
--   7. Quién cargó un cheque o un pase lo pone la base y no se cambia.
--   8. Formatos y combinaciones: meses de Mis Cargas, datos según el tipo de
--      cuenta, pago de tarjeta hacia una tarjeta y con resumen.
--   9. El tope del monotributo usa la misma precisión que todos los montos.
--  10. La clave de una categoría es única dentro de su área y tipo.
-- Se corre después de 01–10. Re-ejecutable.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Referencias dentro del mismo hogar
-- Igual que el resto de las tablas: la referencia lleva el hogar, así la base
-- no acepta un id de otro hogar aunque alguien lo conozca.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_id_hogar_key') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_id_hogar_key UNIQUE (id, household_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'perfiles_id_hogar_key') THEN
    ALTER TABLE public.perfiles ADD CONSTRAINT perfiles_id_hogar_key UNIQUE (id, household_id);
  END IF;

  -- Si hubiera alguna referencia cruzada (no debería), se suelta antes de
  -- poner la regla, en vez de que el script falle.
  UPDATE public.por_cobrar p SET movimiento_id = NULL
   WHERE movimiento_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.movimientos m WHERE m.id = p.movimiento_id AND m.household_id = p.household_id);
  UPDATE public.movimientos m SET perfil_id = NULL
   WHERE perfil_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.perfiles f WHERE f.id = m.perfil_id AND f.household_id = m.household_id);
  DELETE FROM public.comprobantes c
   WHERE NOT EXISTS (SELECT 1 FROM public.movimientos m WHERE m.id = c.movimiento_id AND m.household_id = c.household_id);

  -- Las referencias simples de antes (06 y 09), con el nombre que les dio Postgres.
  FOR r IN
    SELECT conrelid::regclass AS tabla, conname
      FROM pg_constraint
     WHERE contype = 'f'
       AND (conrelid, conname) IN (('public.por_cobrar'::regclass, 'por_cobrar_movimiento_id_fkey'),
                                   ('public.comprobantes'::regclass, 'comprobantes_movimiento_id_fkey'),
                                   ('public.movimientos'::regclass, 'movimientos_perfil_id_fkey'))
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tabla, r.conname);
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'por_cobrar_movimiento_fk') THEN
    ALTER TABLE public.por_cobrar ADD CONSTRAINT por_cobrar_movimiento_fk
      FOREIGN KEY (movimiento_id, household_id)
      REFERENCES public.movimientos (id, household_id) ON DELETE SET NULL (movimiento_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comprobantes_movimiento_fk') THEN
    ALTER TABLE public.comprobantes ADD CONSTRAINT comprobantes_movimiento_fk
      FOREIGN KEY (movimiento_id, household_id)
      REFERENCES public.movimientos (id, household_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_perfil_fk') THEN
    ALTER TABLE public.movimientos ADD CONSTRAINT movimientos_perfil_fk
      FOREIGN KEY (perfil_id, household_id)
      REFERENCES public.perfiles (id, household_id) ON DELETE SET NULL (perfil_id);
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS movimientos_perfil ON public.movimientos (perfil_id) WHERE perfil_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS por_cobrar_movimiento ON public.por_cobrar (movimiento_id) WHERE movimiento_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Personas de una cuenta compartida
-- El nombre es único en el hogar ("Cargó Pablo" no puede ser dos personas) y
-- la cuenta a la que pertenecen tiene que ser miembro del hogar.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'perfiles_nombre_en_hogar_key') THEN
    IF EXISTS (SELECT 1 FROM public.perfiles GROUP BY household_id, lower(btrim(nombre)) HAVING count(*) > 1) THEN
      RAISE NOTICE 'Hay dos personas con el mismo nombre en un hogar: renombrá una en Ajustes y volvé a correr este script.';
    ELSE
      ALTER TABLE public.perfiles ADD CONSTRAINT perfiles_nombre_en_hogar_key UNIQUE (household_id, nombre);
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.perfiles_validar()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.household_id := OLD.household_id;
    NEW.user_id      := OLD.user_id;
    NEW.created_at   := OLD.created_at;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM household_members
                  WHERE household_id = NEW.household_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Esa cuenta no es de este hogar.' USING ERRCODE = 'check_violation';
  END IF;
  NEW.nombre := btrim(NEW.nombre);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS perfiles_validar ON public.perfiles;
CREATE TRIGGER perfiles_validar
  BEFORE INSERT OR UPDATE ON public.perfiles
  FOR EACH ROW EXECUTE FUNCTION public.perfiles_validar();

-- ---------------------------------------------------------------------------
-- 3. Pasos omitidos de la guía: una lista de claves, ["cheques", …].
-- ---------------------------------------------------------------------------
UPDATE public.configuracion SET pasos_omitidos = '[]'::jsonb WHERE jsonb_typeof(pasos_omitidos) <> 'array';
COMMENT ON COLUMN public.configuracion.pasos_omitidos IS
  'Pasos de la guía que marcaron como hechos o "no lo usamos": lista de claves, p. ej. ["cheques", "tarjetas"].';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'configuracion_pasos_omitidos_lista') THEN
    ALTER TABLE public.configuracion ADD CONSTRAINT configuracion_pasos_omitidos_lista
      CHECK (jsonb_typeof(pasos_omitidos) = 'array');
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Reparto de los gastos fijos
-- reparto: [{"area": "casa", "categoria_id": "…", "pct": 50}, …]
-- Las mismas reglas que repartoValido() en src/lib/cuentas.js, más que cada
-- categoría sea de gastos, del hogar y del área de su parte.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gastos_fijos_validar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_partes int;
  v_areas int;
  v_suma numeric;
  v_malas int;
BEGIN
  IF NEW.reparto IS NULL OR NEW.reparto = 'null'::jsonb THEN
    NEW.reparto := NULL;
    RETURN NEW;
  END IF;
  IF jsonb_typeof(NEW.reparto) <> 'array' OR jsonb_array_length(NEW.reparto) < 2 THEN
    RAISE EXCEPTION 'El reparto tiene que tener al menos dos áreas.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*), count(DISTINCT e ->> 'area'), sum((e ->> 'pct')::numeric)
    INTO v_partes, v_areas, v_suma
    FROM jsonb_array_elements(NEW.reparto) AS e;
  IF v_areas <> v_partes THEN
    RAISE EXCEPTION 'En el reparto cada área va una sola vez.' USING ERRCODE = 'check_violation';
  END IF;
  IF abs(coalesce(v_suma, 0) - 100) > 0.001 THEN
    RAISE EXCEPTION 'Los porcentajes del reparto tienen que sumar 100.' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO v_malas
    FROM jsonb_array_elements(NEW.reparto) AS e
   WHERE NOT ((e ->> 'pct')::numeric > 0)
      OR NOT EXISTS (SELECT 1 FROM categorias c
                      WHERE c.id::text = e ->> 'categoria_id'
                        AND c.household_id = NEW.household_id
                        AND c.area = e ->> 'area'
                        AND c.tipo = 'gasto');
  IF v_malas > 0 THEN
    RAISE EXCEPTION 'Cada parte del reparto necesita un porcentaje y una categoría de gastos de su área.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS gastos_fijos_validar ON public.gastos_fijos;
CREATE TRIGGER gastos_fijos_validar
  BEFORE INSERT OR UPDATE OF reparto, household_id ON public.gastos_fijos
  FOR EACH ROW EXECUTE FUNCTION public.gastos_fijos_validar();

-- Gastos fijos automáticos. Reemplaza la versión de 08_cuentas.sql:
--   · en un gasto repartido, cada parte lleva el concepto deducible de su
--     categoría, y la persona (el sueldo de alguien) queda en la parte de su
--     área, igual que cuando se paga a mano desde la app;
--   · si la cuenta elegida es de otra moneda, se carga sin cuenta en vez de
--     frenar la carga de todo el hogar.
CREATE OR REPLACE FUNCTION public.cargar_fijos_vencidos_de(p_household uuid)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  g record;
  p record;
  v_cuenta record;
  v_cuenta_id uuid;
  v_area_persona text;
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
    SELECT tipo, moneda, dia_cierre, dia_vencimiento INTO v_cuenta FROM cuentas WHERE id = g.cuenta_id;
    v_cuenta_id := CASE WHEN v_cuenta.tipo = 'tarjeta' OR v_cuenta.moneda = 'ARS' THEN g.cuenta_id END;
    -- Sin cuenta usable, el registro queda con todo en null (no es tarjeta).
    SELECT tipo, moneda, dia_cierre, dia_vencimiento INTO v_cuenta FROM cuentas WHERE id = v_cuenta_id;
    SELECT area INTO v_area_persona FROM personas WHERE id = g.persona_id;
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
                NULL, 'fijo', g.persona_id, g.id, g.patente, v_deducible, v_vence, v_cuenta_id, v_resumen, v_compra)
        ON CONFLICT (gasto_fijo_id, periodo, area) WHERE gasto_fijo_id IS NOT NULL AND periodo IS NOT NULL
        DO NOTHING;
        IF FOUND THEN v_nuevo := true; END IF;
      ELSE
        v_grupo := gen_random_uuid();
        v_resto := g.monto;
        FOR p IN
          SELECT e.value ->> 'area' AS area, (e.value ->> 'categoria_id')::uuid AS categoria_id,
                 (e.value ->> 'pct')::numeric AS pct, e.ordinality AS n, c.concepto_deducible_id
            FROM jsonb_array_elements(g.reparto) WITH ORDINALITY AS e
            LEFT JOIN categorias c ON c.id = (e.value ->> 'categoria_id')::uuid
           ORDER BY e.ordinality
        LOOP
          -- La última parte se lleva el resto, para que la suma dé exacta.
          v_monto := CASE WHEN p.n = v_partes THEN v_resto ELSE round(g.monto * p.pct / 100, 2) END;
          v_resto := v_resto - v_monto;
          CONTINUE WHEN v_monto <= 0;
          INSERT INTO movimientos (household_id, tipo, area, categoria_id, monto, fecha, nota,
                                   creado_por, origen, persona_id, gasto_fijo_id, patente,
                                   concepto_deducible_id, periodo, cuenta_id, resumen, grupo_id, fecha_compra)
          VALUES (g.household_id, 'gasto', p.area, p.categoria_id, v_monto, v_fecha, g.concepto,
                  NULL, 'fijo', CASE WHEN p.area = v_area_persona THEN g.persona_id END, g.id,
                  CASE WHEN p.area = 'camiones' THEN g.patente END, p.concepto_deducible_id, v_vence,
                  v_cuenta_id, v_resumen, v_grupo, v_compra)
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

REVOKE EXECUTE ON FUNCTION public.cargar_fijos_vencidos_de(uuid) FROM anon, authenticated, public;
GRANT  EXECUTE ON FUNCTION public.cargar_fijos_vencidos_de(uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Volver a correr un script viejo
-- 06_mejoras.sql y 08_cuentas.sql ya no reinstalan sus versiones de
-- cargar_fijos_vencidos_de() y saldos_cuentas() si un script posterior las
-- reemplazó. Para saberlo miran esta marca.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.version_esquema()
RETURNS int
LANGUAGE sql IMMUTABLE
AS $$ SELECT 11 $$;
GRANT EXECUTE ON FUNCTION public.version_esquema() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Una moneda por cuenta
-- Un movimiento va en la moneda de su cuenta. Las tarjetas son en pesos y
-- aceptan compras en dólares (se pagan en pesos). Si la cuenta ya tiene
-- movimientos o pases, no se le cambia la moneda.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.movimientos_moneda_de_cuenta()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_cuenta record;
BEGIN
  IF NEW.cuenta_id IS NULL THEN RETURN NEW; END IF;
  SELECT tipo, moneda, nombre INTO v_cuenta FROM cuentas WHERE id = NEW.cuenta_id;
  IF v_cuenta.tipo <> 'tarjeta' AND v_cuenta.moneda <> NEW.moneda THEN
    RAISE EXCEPTION '"%" es una cuenta en %: el movimiento tiene que ir en esa moneda.',
      v_cuenta.nombre, CASE v_cuenta.moneda WHEN 'USD' THEN 'dólares' ELSE 'pesos' END
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS movimientos_moneda_de_cuenta ON public.movimientos;
CREATE TRIGGER movimientos_moneda_de_cuenta
  BEFORE INSERT OR UPDATE OF cuenta_id, moneda ON public.movimientos
  FOR EACH ROW EXECUTE FUNCTION public.movimientos_moneda_de_cuenta();

CREATE OR REPLACE FUNCTION public.cuentas_antes_de_actualizar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.household_id := OLD.household_id;
  NEW.created_at   := OLD.created_at;
  IF NEW.moneda <> OLD.moneda AND (
       EXISTS (SELECT 1 FROM movimientos WHERE cuenta_id = OLD.id)
    OR EXISTS (SELECT 1 FROM transferencias WHERE OLD.id IN (origen_id, destino_id))
    OR EXISTS (SELECT 1 FROM cheques WHERE cuenta_id = OLD.id)) THEN
    RAISE EXCEPTION 'La cuenta ya tiene movimientos: no se le puede cambiar la moneda.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cuentas_antes_de_actualizar ON public.cuentas;
CREATE TRIGGER cuentas_antes_de_actualizar
  BEFORE UPDATE ON public.cuentas
  FOR EACH ROW EXECUTE FUNCTION public.cuentas_antes_de_actualizar();

-- ---------------------------------------------------------------------------
-- 7. Quién cargó un cheque o un pase
-- Como en los movimientos: lo pone la base con el usuario que entró y después
-- no se cambia. Desde el SQL Editor o una función (sin usuario) se respeta lo
-- que venga.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.autoria_fija()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN NEW.creado_por := auth.uid(); END IF;
  ELSE
    NEW.household_id := OLD.household_id;
    NEW.creado_por   := OLD.creado_por;
    NEW.created_at   := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cheques_autoria ON public.cheques;
CREATE TRIGGER cheques_autoria
  BEFORE INSERT OR UPDATE ON public.cheques
  FOR EACH ROW EXECUTE FUNCTION public.autoria_fija();

DROP TRIGGER IF EXISTS transferencias_autoria ON public.transferencias;
CREATE TRIGGER transferencias_autoria
  BEFORE INSERT OR UPDATE ON public.transferencias
  FOR EACH ROW EXECUTE FUNCTION public.autoria_fija();

-- ---------------------------------------------------------------------------
-- 8. Formatos y combinaciones
-- ---------------------------------------------------------------------------
-- Datos que solo tienen sentido en un tipo de cuenta. Primero se limpian los
-- que hubieran quedado de más (la app ya los guarda así).
UPDATE public.cuentas SET clase = NULL, descubierto = NULL
 WHERE tipo <> 'banco' AND (clase IS NOT NULL OR descubierto IS NOT NULL);
UPDATE public.cuentas SET limite = NULL, dia_cierre = NULL, dia_vencimiento = NULL
 WHERE tipo <> 'tarjeta' AND (limite IS NOT NULL OR dia_cierre IS NOT NULL OR dia_vencimiento IS NOT NULL);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cuentas_datos_de_banco') THEN
    ALTER TABLE public.cuentas ADD CONSTRAINT cuentas_datos_de_banco
      CHECK (tipo = 'banco' OR (clase IS NULL AND descubierto IS NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cuentas_datos_de_tarjeta') THEN
    ALTER TABLE public.cuentas ADD CONSTRAINT cuentas_datos_de_tarjeta
      CHECK (tipo = 'tarjeta' OR (limite IS NULL AND dia_cierre IS NULL AND dia_vencimiento IS NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mis_cargas_sync_meses') THEN
    ALTER TABLE public.mis_cargas_sync ADD CONSTRAINT mis_cargas_sync_meses CHECK (
      desde ~ '^\d{4}-(0[1-9]|1[0-2])$' AND hasta ~ '^\d{4}-(0[1-9]|1[0-2])$' AND desde <= hasta
    ) NOT VALID;  -- el historial viejo queda como está; lo nuevo se controla
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transferencias_pago_tarjeta_con_resumen') THEN
    ALTER TABLE public.transferencias ADD CONSTRAINT transferencias_pago_tarjeta_con_resumen
      CHECK (tipo <> 'pago_tarjeta' OR resumen IS NOT NULL) NOT VALID;
  END IF;
END;
$$;

-- Qué cuentas puede tocar cada tipo de pase. Mira otra tabla, por eso es un
-- trigger y no un CHECK.
--   pago_tarjeta:   de una cuenta (no tarjeta) a una tarjeta.
--   transferencia:  entre cuentas que no son tarjetas.
--   cobro_camiones / pago_camiones: una cuenta que no es tarjeta.
CREATE OR REPLACE FUNCTION public.transferencias_validar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_origen text;
  v_destino text;
BEGIN
  SELECT tipo INTO v_origen FROM cuentas WHERE id = NEW.origen_id;
  SELECT tipo INTO v_destino FROM cuentas WHERE id = NEW.destino_id;
  IF NEW.tipo = 'pago_tarjeta' THEN
    IF v_destino IS DISTINCT FROM 'tarjeta' OR v_origen = 'tarjeta' THEN
      RAISE EXCEPTION 'El pago de un resumen va de una cuenta a una tarjeta.' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF v_origen = 'tarjeta' OR v_destino = 'tarjeta' THEN
    RAISE EXCEPTION 'Con una tarjeta solo se anota el pago del resumen.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS transferencias_validar ON public.transferencias;
CREATE TRIGGER transferencias_validar
  BEFORE INSERT OR UPDATE OF tipo, origen_id, destino_id ON public.transferencias
  FOR EACH ROW EXECUTE FUNCTION public.transferencias_validar();

-- ---------------------------------------------------------------------------
-- 9. Tope del monotributo: misma precisión que todos los montos.
-- ---------------------------------------------------------------------------
ALTER TABLE public.configuracion ALTER COLUMN monotributo_tope TYPE numeric(14,2);

-- ---------------------------------------------------------------------------
-- 10. Clave de categoría única en su área y tipo
-- La app busca "la categoría Otros de la casa" o "la de sueldo del estudio"
-- por área, tipo y clave. Si un hogar renombró una categoría sembrada y
-- después se volvió a sembrar, puede haber dos con la misma clave: se deja la
-- clave en la más vieja y la otra queda como una categoría común.
-- ---------------------------------------------------------------------------
UPDATE public.categorias c SET clave = NULL
 WHERE c.clave IS NOT NULL
   AND EXISTS (SELECT 1 FROM public.categorias o
                WHERE o.household_id = c.household_id AND o.area = c.area AND o.tipo = c.tipo
                  AND o.clave = c.clave
                  AND (o.created_at, o.id) < (c.created_at, c.id));

CREATE UNIQUE INDEX IF NOT EXISTS categorias_clave_unica
  ON public.categorias (household_id, area, tipo, clave) WHERE clave IS NOT NULL;

-- Sembrar de nuevo (08 lo hace) no tiene que chocar con ese índice: la
-- siembra saltea cualquier categoría que ya esté, por nombre o por clave.
DO $$
DECLARE
  v_def text := pg_get_functiondef('public.sembrar_hogar(uuid)'::regprocedure);
BEGIN
  IF position('ON CONFLICT (household_id, area, tipo, nombre) DO NOTHING' IN v_def) > 0 THEN
    EXECUTE replace(v_def, 'ON CONFLICT (household_id, area, tipo, nombre) DO NOTHING', 'ON CONFLICT DO NOTHING');
  END IF;
END;
$$;
