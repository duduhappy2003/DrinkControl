import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      // 静默更新：新版本发布后自动切换，不弹窗打扰用户（符合产品「无打扰」定位）
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'DrinkControl — 克制型饮酒记录',
        short_name: 'DrinkControl',
        description: '不评判、不施压，只忠实记录并呈现你的饮酒数据',
        lang: 'zh-CN',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fafaf9',
        theme_color: '#fafaf9',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // iOS 添加到主屏幕
        appleWebApp: {
          capable: true,
          title: 'DrinkControl',
          statusBarStyle: 'default',
        },
      },
      workbox: {
        // 预缓存所有前端静态资源：JS / CSS / HTML / 图标，实现离线打开
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // SPA 深链接（/stats 等）离线时回退到 index.html
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // /api/* 不缓存：云同步必须走网络，避免离线数据覆盖线上
        runtimeCaching: [],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: false,
      },
    },
  },
})
