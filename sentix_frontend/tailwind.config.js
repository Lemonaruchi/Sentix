/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class', // <--- TAMBAHKAN BARIS INI (Jangan lupa koma di akhir)
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}