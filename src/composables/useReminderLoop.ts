/**
 * 全局提醒循环：挂载于 App.vue，任何路由/页面下到点检查提醒并发送系统通知。
 * 不再依赖 Dashboard 页面存在，用户停留在统计/记录/设置页时提醒依然生效。
 *
 * 调度方式：按「最近一次提醒到期时间」设定 setTimeout，到期再检查；
 * 记录 / 配置 / 稍后提醒变化时立即重算，避免固定 60 秒空转。
 */
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { checkReminders, nextReminderCheckAt, onRemindersChanged } from '@/utils/reminderScheduler'
import { canNotify, showReminderNotification, type ReminderNotification } from '@/services/notification'
import { useBabyStore } from '@/stores/baby'
import { useFeedingStore } from '@/stores/feeding'
import { useMedicationStore } from '@/stores/medication'
import { useVaccinationStore } from '@/stores/vaccination'
import { useDiaperStore } from '@/stores/diaper'
import { useSleepStore } from '@/stores/sleep'

/** 单次最长休眠：兜底防止时钟漂移 / 跨标签页改动导致错过检查 */
const MAX_SLEEP = 6 * 60 * 60_000
/** 单次最短休眠：任何边界条件下都不触发 0ms 忙等空转 */
const MIN_SLEEP = 1000
/** 通知权限不可用时的重试间隔（用户可能稍后在设置页授权） */
const NO_PERMISSION_RETRY = 5 * 60_000
/** 同一 tag 的通知冷却时间：避免重复弹出同一条提醒（与「稍后 15 分钟」对齐） */
const NOTIFY_COOLDOWN = 15 * 60_000

let timer: number | null = null
const lastSentAt = new Map<string, number>()

/** 同一 tag 在冷却期内只发一次；数据已恢复时再次命中会重新通知 */
function dueForNotify(hit: ReminderNotification, now: number): boolean {
  const last = lastSentAt.get(hit.tag)
  return last == null || now - last >= NOTIFY_COOLDOWN
}

export function useReminderLoop() {
  const babyStore = useBabyStore()
  const feedingStore = useFeedingStore()
  const medicationStore = useMedicationStore()
  const vaccinationStore = useVaccinationStore()
  const diaperStore = useDiaperStore()
  const sleepStore = useSleepStore()

  /** 各记录 store 首次从 IndexedDB 载入完成（首检时可能还是空数组） */
  const ready = computed(
    () =>
      !babyStore.babiesLoading &&
      !feedingStore.loading &&
      !medicationStore.loading &&
      !vaccinationStore.loading &&
      !diaperStore.loading &&
      !sleepStore.loading,
  )

  function currentContext() {
    return {
      now: Date.now(),
      baby: babyStore.activeBaby ?? null,
      feedings: feedingStore.feedings,
      medications: medicationStore.medications,
      vaccinations: vaccinationStore.vaccinations,
      diapers: diaperStore.diapers,
      sleeps: sleepStore.sleeps,
    }
  }

  function sendNotifications() {
    if (!canNotify()) return
    const now = Date.now()
    const hits = checkReminders({ ...currentContext(), now })
    // 移动端必须走 Service Worker 通知，点击行为由 SW 的 notificationclick 处理
    hits.forEach((h) => {
      if (!dueForNotify(h, now)) return
      lastSentAt.set(h.tag, now)
      void showReminderNotification(h)
    })
  }

  function clearTimer() {
    if (timer != null) {
      window.clearTimeout(timer)
      timer = null
    }
  }

  /** 按下一次到期时间安排唤醒；到期时间已过则立即执行 */
  function schedule() {
    clearTimer()
    if (!ready.value) return
    const now = Date.now()
    const next = canNotify() ? nextReminderCheckAt(currentContext()) : now + NO_PERMISSION_RETRY
    timer = window.setTimeout(run, Math.max(MIN_SLEEP, Math.min(next - now, MAX_SLEEP)))
  }

  function run() {
    timer = null
    sendNotifications()
    schedule()
  }

  // 记录 / 当前宝宝变化时立即重算：新增或修正记录可能让提醒立刻到期
  watch(
    [
      () => babyStore.activeBabyId,
      () => feedingStore.feedings,
      () => medicationStore.medications,
      () => vaccinationStore.vaccinations,
      () => diaperStore.diapers,
      () => sleepStore.sleeps,
    ],
    () => {
      if (ready.value) run()
    },
  )

  // store 首次载入完成时补检一次，避免首条提醒要等下一轮
  watch(ready, (isReady) => {
    if (isReady) run()
  })

  function onVisibilityChange() {
    if (document.visibilityState === 'visible') run()
  }

  function onStorageChange(e: StorageEvent) {
    if (e.key?.startsWith('babysitter.reminder')) run()
  }

  let offRemindersChanged: (() => void) | null = null

  onMounted(() => {
    offRemindersChanged = onRemindersChanged(run)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('storage', onStorageChange)
    if (ready.value) run()
  })

  onUnmounted(() => {
    offRemindersChanged?.()
    offRemindersChanged = null
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('storage', onStorageChange)
    clearTimer()
  })
}
