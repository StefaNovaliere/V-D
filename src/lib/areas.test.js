import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AREA, AREAS, AREAS_DE_CARGA, aplicarRubro, areasEnLista, conArticulo, esEstudio, esSoloGastos, negocio, usaCamiones } from './areas.js'
import { otrasAreas } from './cuentas.js'

test('sin configuración queda como siempre: Estudio, Camiones y Casa', () => {
  aplicarRubro(null)
  assert.deepEqual(AREAS, ['estudio', 'camiones', 'casa'])
  assert.equal(AREA.estudio.nombre, 'Estudio')
  assert.equal(usaCamiones(), true)
  assert.equal(esEstudio(), true)
  assert.equal(negocio(), 'el estudio')
  assert.equal(negocio('de'), 'del estudio')
  assert.equal(negocio('a'), 'al estudio')
})

test('una peluquería sin camiones', () => {
  aplicarRubro({ nombre_negocio: ' Peluquería ', usa_camiones: false })
  assert.deepEqual(AREAS, ['estudio', 'casa'])
  assert.equal(AREA.estudio.nombre, 'Peluquería')
  assert.equal(usaCamiones(), false)
  assert.equal(esEstudio(), false)
  assert.equal(negocio(), 'la peluquería')
  assert.equal(negocio('de'), 'de la peluquería')
  assert.equal(negocio('a'), 'a la peluquería')
})

test('al salir (o con otro hogar) vuelve a lo de siempre', () => {
  aplicarRubro({ nombre_negocio: 'Peluquería', usa_camiones: false })
  aplicarRubro({ nombre_negocio: null, usa_camiones: true })
  assert.deepEqual(AREAS, ['estudio', 'camiones', 'casa'])
  assert.equal(AREA.estudio.nombre, 'Estudio')
  aplicarRubro({ nombre_negocio: '   ' })
  assert.equal(AREA.estudio.nombre, 'Estudio')
  aplicarRubro(null)
})

test('el área extra aparece solo si el hogar le pone nombre', () => {
  aplicarRubro({ nombre_negocio: 'Peluquería', usa_camiones: false, nombre_area_extra: 'Departamento' })
  assert.deepEqual(AREAS, ['estudio', 'casa', 'extra'])
  assert.deepEqual(AREAS_DE_CARGA, ['casa', 'estudio', 'extra'])
  assert.deepEqual(areasEnLista(), ['casa', 'estudio', 'extra'])
  assert.equal(AREA.extra.nombre, 'Departamento')
  assert.equal(conArticulo('extra', 'de'), 'del departamento')
  assert.equal(conArticulo('casa', 'a'), 'a la casa')
  assert.equal(esSoloGastos('extra'), true)
  assert.deepEqual(otrasAreas('casa'), ['estudio', 'extra'])
  assert.deepEqual(otrasAreas('extra'), ['casa', 'estudio'])
  assert.deepEqual(otrasAreas('camiones'), [])
  aplicarRubro(null)
  assert.deepEqual(AREAS, ['estudio', 'camiones', 'casa'])
  assert.deepEqual(AREAS_DE_CARGA, ['casa', 'estudio'])
  assert.deepEqual(otrasAreas('casa'), ['estudio'])
})
