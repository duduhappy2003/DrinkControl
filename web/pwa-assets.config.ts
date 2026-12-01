// PWA 图标生成配置
// 用法：npx pwa-assets-generator（自动读取本文件）
// 说明：minimal-2023 默认 padding 0.3（30% 留白）且透明背景，
// 对「素笺一盏」这种全幅米白底的图标会露馅——这里统一改为品牌米白 + 自定义留白
import { defineConfig } from '@vite-pwa/assets-generator/config'
import { minimal2023Preset } from '@vite-pwa/assets-generator/presets/minimal-2023'

const cream = '#faf7f0'

export default defineConfig({
  images: ['pwa-logo.svg'],
  preset: {
    // 常规图标（favicon / 64 / 192 / 512）：零留白，米白铺满
    transparent: {
      ...minimal2023Preset.transparent,
      favicons: [], // favicon 用我们手写的 favicon.svg，不生成 .ico
      padding: 0,
      resizeOptions: { background: cream, mode: 'contain', type: 'png' },
    },
    // 遮罩图标（安卓自适应）：留 20% 安全区，米白铺满
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0.2,
      resizeOptions: { background: cream, mode: 'contain', type: 'png' },
    },
    // Apple 触控图标：留 20% 安全区（iOS 圆角裁切），米白铺满
    apple: {
      ...minimal2023Preset.apple,
      padding: 0.2,
      resizeOptions: { background: cream, mode: 'contain', type: 'png' },
    },
  },
})
