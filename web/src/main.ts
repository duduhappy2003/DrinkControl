import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { registerSW } from 'virtual:pwa-register'
import './assets/main.css'

// PWA 自动更新：除了页面加载时的常规检查外，
// 回到前台/每 60 分钟也主动检查一次，避免安卓上 PWA 常驻后台一直跑旧版本
registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return
    setInterval(
      () => {
        void registration.update()
      },
      60 * 60 * 1000,
    )
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void registration.update()
    })
  },
})

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
