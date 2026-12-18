// Los mails de Supabase (invitación y "olvidé la contraseña") traen un link
// que vuelve a la app con los datos después del #:
//
//   #access_token=…&type=invite      → primera vez: elegir la contraseña
//   #access_token=…&type=recovery    → olvidó la contraseña: elegir una nueva
//   #error=access_denied&error_code=otp_expired&…  → el link venció o ya se usó
//
// La librería de Supabase lee el token y abre la sesión sola, pero no avisa
// si era una invitación; por eso el tipo se lee acá, antes de crearla.

export function leerEnlace(hash) {
  const params = new URLSearchParams(String(hash ?? '').replace(/^#/, ''))
  if (params.get('error') || params.get('error_code')) {
    const codigo = params.get('error_code') ?? params.get('error')
    return {
      tipo: null,
      error: codigo === 'otp_expired'
        ? 'El link del mail venció o ya se usó. Pedí uno nuevo con "¿Te olvidaste la contraseña?".'
        : 'No se pudo abrir el link del mail. Pedí uno nuevo con "¿Te olvidaste la contraseña?".',
    }
  }
  const tipo = params.get('type')
  if (params.get('access_token') && (tipo === 'invite' || tipo === 'recovery')) return { tipo, error: null }
  return { tipo: null, error: null }
}
