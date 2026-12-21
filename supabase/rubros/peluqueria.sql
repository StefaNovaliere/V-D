-- =============================================================================
-- Rubro: peluquería
-- Convierte el hogar de un mail en el de una peluquería: el área del negocio
-- se llama "Peluquería", no hay Camiones ni Mis Cargas, y las categorías del
-- negocio pasan a ser las de una peluquería. Toca SOLO ese hogar.
--
-- Antes: 13_rubro.sql corrido, y el mail invitado y con su hogar creado.
-- Cambiá el mail y correlo en el SQL Editor. Es re-ejecutable y no pisa las
-- categorías que ya hayan renombrado desde la app.
-- =============================================================================

DO $$
DECLARE
  v_email  constant text := 'mail@ejemplo.com';   -- ← el mail de la cuenta
  v_nombre constant text := 'Peluquería';          -- ← cómo se llama el negocio
  v_hogar uuid;
BEGIN
  SELECT m.household_id INTO v_hogar
    FROM public.household_members m JOIN auth.users u ON u.id = m.user_id
   WHERE lower(u.email) = lower(v_email);
  IF v_hogar IS NULL THEN
    RAISE EXCEPTION '% no está en ningún hogar. Primero invitalo y creale el hogar.', v_email;
  END IF;

  UPDATE public.configuracion SET nombre_negocio = v_nombre, usa_camiones = false
   WHERE household_id = v_hogar;

  -- Las del estudio que sirven, con nombre de peluquería. Se mantiene la clave
  -- (así la app las sigue reconociendo y volver a sembrar no las duplica) y se
  -- cambia solo si todavía tienen el nombre de fábrica.
  UPDATE public.categorias c SET nombre = n.nuevo
    FROM (VALUES
      ('ingreso', 'honorarios', 'Honorarios',           'Cortes y servicios'),
      ('gasto',   'sueldo',     'Sueldo secretaria',    'Sueldo empleada'),
      ('gasto',   'aguinaldo',  'Aguinaldo secretaria', 'Aguinaldo empleada'),
      ('gasto',   'alquiler',   'Alquiler oficina',     'Alquiler del local'),
      ('gasto',   'insumos',    'Papelería e insumos',  'Productos e insumos')
    ) AS n(tipo, clave, viejo, nuevo)
   WHERE c.household_id = v_hogar AND c.area = 'estudio'
     AND c.tipo = n.tipo AND c.clave = n.clave AND c.nombre = n.viejo;

  -- Las que no tienen que ver con una peluquería: se esconden (no se borran,
  -- y desde Categorías se pueden volver a mostrar).
  UPDATE public.categorias SET activa = false
   WHERE household_id = v_hogar AND area = 'estudio'
     AND clave IN ('matricula', 'combustible');

  -- Las que faltan.
  INSERT INTO public.categorias (household_id, area, tipo, nombre, clave, orden, cuenta_monotributo) VALUES
    (v_hogar, 'estudio', 'ingreso', 'Venta de productos',      'venta_productos', 2, true),
    (v_hogar, 'estudio', 'gasto',   'Agua y gas',              'agua_gas',        9, false),
    (v_hogar, 'estudio', 'gasto',   'Equipos y mantenimiento', 'equipos',         11, false)
  ON CONFLICT DO NOTHING;
  UPDATE public.categorias SET orden = 3
   WHERE household_id = v_hogar AND area = 'estudio' AND tipo = 'ingreso' AND clave = 'otros' AND orden < 3;

  RAISE NOTICE 'Listo: el hogar % ahora es una peluquería.', v_hogar;
END;
$$;
