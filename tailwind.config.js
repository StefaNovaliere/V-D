/** @type {import('tailwindcss').Config} */
// Estilo de planilla: página blanca, grises neutros, una sola tipografía y un
// solo azul. Las secciones se separan con título y filete, no con cajas.
// El color siempre significa algo: azul se puede tocar o está elegido, verde
// es plata que entra, rojo es un resultado en contra.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      // Cuatro tamaños y nada más: dato chico, texto, título y la cifra principal.
      fontSize: {
        chico: ['13px', '18px'],
        base: ['16px', '22px'],
        titulo: ['20px', '26px'],
        cifra: ['28px', '34px'],
      },
      colors: {
        banda: '#f4f5f6',
        fondo: '#f4f5f6',
        relleno: '#f4f5f6',
        borde: '#e3e5e8',
        control: '#c4c8cd',
        tinta: '#16181b',
        suave: '#5b6168',
        acento: { DEFAULT: '#1a4f9c', oscuro: '#143d7a', claro: '#e8eef8' },
        positivo: '#1d6b3f',
        negativo: '#b3261e',
        aviso: '#8a5a00',
      },
      borderRadius: {
        lg: '4px',
        xl: '4px',
        '2xl': '4px',
      },
    },
  },
  plugins: [],
}
