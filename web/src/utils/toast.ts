// 全局 toast helper：任何地方都能触发
export interface ToastAction {
  label: string
  run: () => void
}

export function toast(text: string, opts?: { action?: ToastAction; duration?: number }) {
  window.dispatchEvent(new CustomEvent('app:toast', { detail: { text, ...opts } }))
}
