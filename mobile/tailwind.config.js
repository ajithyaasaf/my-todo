/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        card: '#FFFFFF',
        border: '#E2E8F0',
        slateDeep: '#0F172A',
        slateMuted: '#64748B',
        indigoAccent: '#4F46E5',
      },
    },
  },
  plugins: [],
};
