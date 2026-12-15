// Las tres áreas son fijas. El orden es el del boceto aprobado.
export const AREAS = ['estudio', 'camiones', 'casa']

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
