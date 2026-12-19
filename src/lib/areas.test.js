import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AREA, AREAS, aplicarRubro, esEstudio, negocio, usaCamiones } from './areas.js'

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
