import { onUnmounted, ref, type Ref } from 'vue'

const sharedNow = ref(Date.now())
let timer: number | null = null
let subscribers = 0

/**
 * 共享分钟级当前时间戳：
 * 多个视图同时订阅时只维护一个全局定时器，最后一个订阅者卸载时自动清理。
 */
export function useNow(intervalMs = 60_000): Ref<number> {
  if (subscribers === 0) {
    sharedNow.value = Date.now()
    if (typeof window !== 'undefined') {
      timer = window.setInterval(() => {
        sharedNow.value = Date.now()
      }, intervalMs)
    }
  }
  subscribers++

  onUnmounted(() => {
    subscribers = Math.max(0, subscribers - 1)
    if (subscribers === 0 && timer !== null && typeof window !== 'undefined') {
      window.clearInterval(timer)
      timer = null
    }
  })

  return sharedNow
}
