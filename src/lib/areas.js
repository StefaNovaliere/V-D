// Las áreas del hogar, en el orden del boceto aprobado. Son tres, pero cada
// hogar puede cambiarle el nombre al negocio y apagar Camiones (ver
// aplicarRubro, abajo): por eso es una lista que se ajusta al abrir la app.
const TODAS = ['estudio', 'camiones', 'casa']
export const AREAS = [...TODAS]

// Las áreas en las que se carga a mano. Lo de los camiones no se carga acá:
// llega todo desde Mis Cargas, para no anotar lo mismo en dos lugares.
export const AREAS_DE_CARGA = ['casa', 'estudio']

// Dónde se puede cargar un ingreso a mano: solo en el estudio. La casa no
// tiene ingresos, solo gastos, y lo que dejan los camiones llega de Mis Cargas.
export const AREAS_CON_INGRESOS = ['estudio']

// Clases completas (Tailwind no ve clases armadas con template strings).
export const AREA = {
  casa: {
    nombre: 'Casa',
    punto: 'hidden',
    texto: 'text-tinta',
    fondo: 'bg-banda',
    color: '#5a6b85',
  },
  estudio: {
    nombre: 'Estudio',
    punto: 'hidden',
    texto: 'text-tinta',
    fondo: 'bg-banda',
    color: '#7a5577',
  },
  camiones: {
    nombre: 'Camiones',
    punto: 'hidden',
    texto: 'text-tinta',
    fondo: 'bg-banda',
    color: '#a86a2c',
  },
}

const NEGOCIO_POR_DEFECTO = 'Estudio'

/**
 * Ajusta las áreas a lo que eligió el hogar (configuracion.nombre_negocio y
 * configuracion.usa_camiones, de 13_rubro.sql). Sin esas columnas, o sin
 * configuración, queda como siempre: Estudio, Camiones y Casa. Se llama al
 * abrir la app con la configuración del hogar, y con null al salir.
 */
export function aplicarRubro(configuracion) {
  const nombre = typeof configuracion?.nombre_negocio === 'string' ? configuracion.nombre_negocio.trim() : ''
  AREA.estudio.nombre = nombre || NEGOCIO_POR_DEFECTO
  const areas = configuracion?.usa_camiones === false ? TODAS.filter((a) => a !== 'camiones') : TODAS
  AREAS.splice(0, AREAS.length, ...areas)
}

/** Si este hogar tiene camiones (y por lo tanto Mis Cargas). */
export const usaCamiones = () => AREAS.includes('camiones')

/** Si el negocio es el estudio de siempre (para los textos pensados para él). */
export const esEstudio = () => AREA.estudio.nombre === NEGOCIO_POR_DEFECTO

/**
 * El negocio con su artículo, para armar frases: negocio() → "el estudio" o
 * "la peluquería"; negocio('de') → "del estudio" o "de la peluquería";
 * negocio('a') → "al estudio" o "a la peluquería". Si el nombre termina en
 * "a" se toma como femenino.
 */
export function negocio(preposicion = '') {
  const nombre = AREA.estudio.nombre.toLowerCase()
  const femenino = /a$/.test(nombre)
  if (preposicion === 'de') return femenino ? `de la ${nombre}` : `del ${nombre}`
  if (preposicion === 'a') return femenino ? `a la ${nombre}` : `al ${nombre}`
  return `${femenino ? 'la' : 'el'} ${nombre}`
}

export const ORIGEN = {
  manual: 'Cargado a mano',
  fijo: 'Gasto fijo',
  mis_cargas: 'Desde Mis Cargas',
}

export const FRECUENCIAS = [
  { valor: 'mensual', nombre: 'Todos los meses', meses: 1 },
  { valor: 'bimestral', nombre: 'Cada 2 meses', meses: 2 },
  { valor: 'trimestral', nombre: 'Cada 3 meses', meses: 3 },
  { valor: 'cuatrimestral', nombre: 'Cada 4 meses', meses: 4 },
  { valor: 'semestral', nombre: 'Cada 6 meses', meses: 6 },
  { valor: 'anual', nombre: 'Una vez por año', meses: 12 },
]

export function mesesDeFrecuencia(valor) {
  return FRECUENCIAS.find((f) => f.valor === valor)?.meses ?? 1
}

// Atajos del calendario impositivo (regalo 4). Solo completan nombre, área y
// categoría: la fecha y el monto los carga la familia, porque cambian.
export const ATAJOS_IMPOSITIVOS = [
  { concepto: 'Monotributo', area: 'estudio', clave: 'monotributo' },
  { concepto: 'Aportes casas particulares', area: 'casa', clave: 'aportes_cp' },
]
