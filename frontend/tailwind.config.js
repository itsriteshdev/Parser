/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#FFF4EB',
          100: '#FFE4CC',
          200: '#FFCBA4',
          300: '#FFAB6E',
          400: '#FF8C3A',
          500: '#FF6B00',
          600: '#E05E00',
          700: '#CC5500',
          800: '#A34400',
          900: '#7A3300',
          DEFAULT: '#FF6B00',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          alt:    '#FFF4EB',
          muted:  '#F9FAFB',
          dark:   '#111827',
        },
        ink: {
          DEFAULT: '#1F2937',
          muted:   '#6B7280',
          subtle:  '#9CA3AF',
          inverted:'#F9FAFB',
        },
        border: {
          DEFAULT: '#E5E7EB',
          accent:  '#FFCBA4',
          dark:    '#374151',
        },
        severity: {
          error:   '#EF4444',
          warn:    '#F59E0B',
          info:    '#3B82F6',
          success: '#10B981',
          debug:   '#8B5CF6',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'sans-serif'],
        mono:    ['"Fira Code"', 'monospace'],
      },
      boxShadow: {
        'card':       '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.10), 0 2px 4px rgba(0,0,0,0.06)',
        'orange':     '0 4px 14px rgba(255,107,0,0.25)',
        'orange-lg':  '0 8px 24px rgba(255,107,0,0.35)',
        'glow':       '0 0 20px rgba(255,107,0,0.15)',
      },
      animation: {
        'fade-in':      'fadeIn 0.3s ease-out',
        'fade-in-up':   'fadeInUp 0.4s ease-out',
        'slide-in':     'slideIn 0.3s ease-out',
        'pulse-slow':   'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'bounce-slow':  'bounce 2s infinite',
        'spin-slow':    'spin 2s linear infinite',
        'shimmer':      'shimmer 1.5s infinite',
        'progress':     'progress 1s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%':   { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          '0%':   { opacity: '0', transform: 'translateX(-10px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        progress: {
          '0%':   { width: '0%' },
          '100%': { width: 'var(--progress-width, 100%)' },
        },
      },
      backgroundImage: {
        'gradient-orange': 'linear-gradient(135deg, #FF6B00 0%, #FF8C3A 100%)',
        'gradient-hero':   'linear-gradient(135deg, #FF6B00 0%, #FF8C3A 50%, #FFB347 100%)',
        'gradient-subtle': 'linear-gradient(135deg, #FFF4EB 0%, #FFFFFF 100%)',
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
