/** @type {import('tailwindcss').Config} */
// Estilo de planilla: página clara, grises cálidos, una sola tipografía y un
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
      // Tonos cálidos y tranquilos: nada de negro puro ni de blanco de
      // hospital. La página es un blanco apenas tibio; los campos y los
      // botones, blancos, para que se note dónde se escribe y dónde se toca.
      colors: {
        papel: '#fbfaf7',
        banda: '#f3f1ec',
        fondo: '#f3f1ec',
        relleno: '#f3f1ec',
        borde: '#e8e4db',
        control: '#cfc9bd',
        tinta: '#2b2925',
        suave: '#6b665d',
        acento: { DEFAULT: '#33658a', oscuro: '#28526f', claro: '#e8f0f5' },
        positivo: '#3a7652',
        negativo: '#b04e37',
        aviso: '#8f630c',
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
