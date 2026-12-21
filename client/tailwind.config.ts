import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        navy: {
          50: '#F0F5FA',
          100: '#DAE6F2',
          200: '#B5CDE5',
          300: '#84ADD4',
          400: '#4E86BC',
          500: '#2E68A0',
          600: '#1E4D7B',
          700: '#163A5C',
          800: '#12314F',
          900: '#0F2942',
          950: '#091A2B'
        },
        clinical: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E'
        }
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 41, 66, 0.06), 0 1px 2px -1px rgba(15, 41, 66, 0.04)',
        'card-hover': '0 4px 12px -2px rgba(15, 41, 66, 0.08), 0 2px 4px -2px rgba(15, 41, 66, 0.04)',
        modal: '0 20px 25px -5px rgba(15, 41, 66, 0.14), 0 8px 10px -6px rgba(15, 41, 66, 0.08)'
      }
    }
  },
  plugins: []
};

export default config;
