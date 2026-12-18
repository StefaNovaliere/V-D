import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leerEnlace } from './enlace.js'

test('una invitación pide elegir la contraseña', () => {
  assert.deepEqual(leerEnlace('#access_token=abc&expires_in=3600&type=invite'), { tipo: 'invite', error: null })
})

test('recuperar la contraseña también', () => {
  assert.deepEqual(leerEnlace('#access_token=abc&type=recovery'), { tipo: 'recovery', error: null })
})

test('un link vencido avisa y no abre nada', () => {
  const r = leerEnlace('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')
  assert.equal(r.tipo, null)
  assert.match(r.error, /venció/)
})

test('otros errores también avisan', () => {
  assert.match(leerEnlace('#error=server_error').error, /No se pudo abrir/)
})

test('sin link, nada', () => {
  assert.deepEqual(leerEnlace(''), { tipo: null, error: null })
  assert.deepEqual(leerEnlace('#/algo'), { tipo: null, error: null })
  // Un token sin tipo (o de otro tipo, como el alta por mail) no pide contraseña.
  assert.deepEqual(leerEnlace('#access_token=abc&type=signup'), { tipo: null, error: null })
})
