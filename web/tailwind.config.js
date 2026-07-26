/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // 新个人主义色板：低饱和背景 + 高对比强调色
        ink: {
          DEFAULT: '#0a0a0a',
          soft: '#171717',
          muted: '#525252',
          faint: '#a3a3a3',
        },
        paper: {
          DEFAULT: '#fafaf9',
          soft: '#f5f5f4',
          card: '#ffffff',
        },
        accent: {
          DEFAULT: '#e11d48', // 强调红（对应"警戒"色调，但主要用作视觉锚点）
          soft: '#fecdd3',
        },
        // 三大指标各自的色带
        units: '#dc2626',
        kcal: '#ea580c',
        cost: '#0891b2',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        display: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"PingFang SC"',
          'sans-serif',
        ],
      },
      fontSize: {
        // 新个人主义：大字重
        display: ['4rem', { lineHeight: '1', letterSpacing: '-0.04em', fontWeight: '800' }],
        hero: ['3rem', { lineHeight: '1', letterSpacing: '-0.03em', fontWeight: '800' }],
        title: ['1.75rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      borderRadius: {
        card: '1.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.04), 0 1px 3px rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [],
}
