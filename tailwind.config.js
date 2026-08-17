/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        gray: {
          50: '#f6f7fb',
          100: '#eceef4',
          200: '#dbe0ea',
          300: '#c1c8d8',
          400: '#96a0b8',
          500: '#6c7690',
          600: '#4f5770',
          700: '#383e54',
          800: '#252a3d',
          900: '#171a28',
          950: '#0b0d16',
        },
        indigo: {
          50: '#f5f3ff',
          100: '#ede8ff',
          200: '#dcd3fe',
          300: '#c0aefd',
          400: '#9f7ffa',
          500: '#8354f5',
          600: '#6c2ee8',
          700: '#5920c4',
          800: '#481aa0',
          900: '#3c1a80',
          950: '#240f52',
        },
        violet: {
          50: '#fdf2f9',
          100: '#fce7f5',
          200: '#f9cfec',
          300: '#f4a3da',
          400: '#ea6cc0',
          500: '#da3fa6',
          600: '#bb2489',
          700: '#961d6f',
          800: '#7a1a5c',
          900: '#66194d',
          950: '#3a0a2b',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'blob-float': 'blobFloat 12s ease-in-out infinite',
        'blob-float-slow': 'blobFloat 18s ease-in-out infinite',
        'blob-float-slower': 'blobFloat 24s ease-in-out infinite reverse',
        'shimmer': 'shimmer 2.5s linear infinite',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        blobFloat: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(4%, 6%) scale(1.08)' },
          '66%': { transform: 'translate(-3%, -4%) scale(0.95)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
      },
      perspective: {
        '800': '800px',
        '1200': '1200px',
        '1600': '1600px',
      },
    },
  },
  plugins: [
    function ({ addUtilities }) {
      addUtilities({
        '.preserve-3d': { transformStyle: 'preserve-3d' },
        '.perspective-800': { perspective: '800px' },
        '.perspective-1200': { perspective: '1200px' },
        '.perspective-1600': { perspective: '1600px' },
        '.backface-hidden': { backfaceVisibility: 'hidden' },
      });
    },
  ],
};
