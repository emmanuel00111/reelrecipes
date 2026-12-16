/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      colors: {
        // Warm tomato: primary actions, brand
        brand: {
          50: '#fff5f0', 100: '#ffe6da', 200: '#ffc9b0', 300: '#ffa47c', 400: '#fb7b4a',
          500: '#ef5b26', 600: '#d9461a', 700: '#b43617', 800: '#8f2e19', 900: '#752917',
        },
        // Herb green: success, "easy", checklists
        herb: {
          50: '#f1f8f3', 100: '#dcefe2', 200: '#b9dfc6', 300: '#8bc8a2', 400: '#5aab7a',
          500: '#3a8f5e', 600: '#2b734a', 700: '#245c3d', 800: '#1f4a33', 900: '#1a3d2b',
        },
        // Warm neutrals
        ink: {
          50: '#faf8f5', 100: '#f3efe9', 200: '#e7e1d8', 300: '#d3cabd', 400: '#a89c8c',
          500: '#7d7264', 600: '#5f564b', 700: '#463f37', 800: '#2e2924', 900: '#1c1916',
        },
        cream: '#fbf8f3',
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,25,22,.04), 0 4px 16px -4px rgba(28,25,22,.08)',
        lift: '0 2px 4px rgba(28,25,22,.05), 0 16px 32px -8px rgba(28,25,22,.16)',
      },
      borderRadius: { '4xl': '2rem' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        'fade-up': 'fade-up .35s ease-out both',
        pop: 'pop .3s ease-out',
      },
    },
  },
  plugins: [],
}
