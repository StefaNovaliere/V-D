// Parte 4: conectar Mis Cargas, la app de los camiones.
export default {
  id: '04f-guia-mis-cargas',
  parte: 4,
  titulo: 'Primeros pasos: conectar Mis Cargas',
  desde: '04e-guia-sueldos',
  async correr(t) {
    await t.ir('/primeros-pasos')
    await t.comenzar()
    await t.mostrar('css=ol > li:nth-child(9)', 'Paso 9: conectar Mis Cargas, la app de los camiones. Así lo de los camiones llega solo.')
    await t.tocar('Ir a conectar', 'Tocá "Ir a conectar".', { despues: 2200 })
    await t.mostrar('css=#mis-cargas p', 'En Mis Cargas: Ajustes → "Token para la app familiar". Ahí se genera el código.')
    await t.escribir('css=#mis-cargas input[placeholder^="https://"]', 'https://ejemplo.supabase.co/functions/v1/ingreso-mensual', 'Pegá la dirección que da Mis Cargas…')
    await t.escribir('css=#mis-cargas input[placeholder="Código de conexión"]', 'codigo-de-ejemplo', '…y el código de conexión.')
    await t.tocar('css=#mis-cargas button[type=submit]', 'Tocá "Conectar".', { despues: 2600 })
    await t.mostrar('css=#mis-cargas', 'Conectada. Se actualiza sola al abrir la app. Este botón trae otra vez los últimos 6 meses.')
  },
}
