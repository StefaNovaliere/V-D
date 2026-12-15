/** @type {import('tailwindcss').Config} */
// El aspecto es el de un libro de cuentas: papel, tinta negra, birome azul
// para lo que se puede tocar y rojo para lo que da en contra. Esquinas casi
// rectas y renglones punteados; nada de sombras ni de pastillas.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Libre Franklin Variable"', 'system-ui', 'sans-serif'],
        titulo: ['"Bitter Variable"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // El "blanco" de la app es el de una hoja, no el de la pantalla.
        white: '#fffdf7',
        fondo: '#efe9dc',
        relleno: '#e4dccb',
        borde: '#cdc4b0',
        tinta: '#1c1a17',
        suave: '#665f50',
        acento: { DEFAULT: '#1f3f8c', oscuro: '#162f6b', claro: '#e3e7f2' },
        positivo: '#27603f',
        negativo: '#a3271c',
        casa: { DEFAULT: '#4f6180', claro: '#e6e8ea' },
        estudio: { DEFAULT: '#7a4f73', claro: '#eee3ea' },
        camiones: { DEFAULT: '#a05f1c', claro: '#f1e6d2' },
      },
      borderRadius: {
        lg: '3px',
        xl: '4px',
        '2xl': '5px',
      },
    },
  },
  plugins: [],
}
