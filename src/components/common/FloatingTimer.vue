<script setup lang="ts">
/**
 * 悬浮记录球（多球模式）：每个活跃记录显示一个独立球。
 * - 点击：emit('open', timerId) 打开对应表单
 * - 纵向堆叠，独立拖拽
 * - 最多显示 3 个球
 */
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useActiveTimer } from '@/composables/useActiveTimer'
import { useSleepModal } from '@/composables/useSleepModal'
import { formatTime } from '@/utils/format'
import FloatingBall from '@/components/common/FloatingBall.vue'

defineProps<{ active: boolean }>()
const emit = defineEmits<{ open: [timerId: string] }>()

const { t } = useI18n()
const activeTimer = useActiveTimer()
const { sleepModalOpen } = useSleepModal()

const CONFIG: Record<string, { icon: string; labelKey: string; color: string; bg: string }> = {
  feeding: { icon: '🍼', labelKey: 'floatingTimer.kindFeeding', color: '#e8906c', bg: 'rgba(232, 144, 108, 0.12)' },
  sleep:   { icon: '😴', labelKey: 'floatingTimer.kindSleep',   color: '#7c6de8', bg: 'rgba(124, 109, 232, 0.12)' },
  pumping: { icon: '🎀', labelKey: 'floatingTimer.kindPumping', color: '#e86c9f', bg: 'rgba(232, 108, 159, 0.12)' },
}

const POS_KEY = 'floating_balls_pos'
const HEADER_BOTTOM = 70
const TABBAR_TOP_MARGIN = 96
const BALL_GAP = 8

function getBallWidth(): number {
  return window.innerWidth <= 375 ? 105 : 130
}

function loadPositions(): Record<string, { x: number; y: number }> {
  try {
    const raw = localStorage.getItem(POS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function savePositions(map: Record<string, { x: number; y: number }>) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(map))
  } catch {
    // 隐私模式或配额受限时忽略
  }
}

// —— 每个球的拖拽状态 ——
interface BallState {
  posX: number
  posY: number
  dragStartX: number
  dragStartY: number
  startDragX: number
  startDragY: number
  moved: boolean
}

const ballStates = ref<Map<string, BallState>>(new Map())
const draggingId = ref<string | null>(null)

function getBallState(id: string): BallState {
  if (!ballStates.value.has(id)) {
    const saved = loadPositions()[id]
    const bw = getBallWidth()
    const idx = activeTimer.records.value.findIndex((r) => r.id === id)
    ballStates.value.set(id, {
      posX: saved?.x ?? window.innerWidth - bw - 12,
      posY: saved?.y ?? HEADER_BOTTOM + idx * (56 + BALL_GAP),
      dragStartX: 0,
      dragStartY: 0,
      startDragX: 0,
      startDragY: 0,
      moved: false,
    })
  }
  return ballStates.value.get(id)!
}

function clampPos(s: BallState) {
  const maxY = window.innerHeight - TABBAR_TOP_MARGIN
  const bw = getBallWidth()
  s.posY = Math.min(Math.max(s.posY, HEADER_BOTTOM), maxY)
  s.posX = Math.min(Math.max(s.posX, 12), window.innerWidth - bw - 12)
}

function saveBallPos(id: string, s: BallState) {
  clampPos(s)
  const map = loadPositions()
  map[id] = { x: s.posX, y: s.posY }
  savePositions(map)
}

// 清理不存在的 ball state 与 localStorage 中过期的球位置
watch(
  () => activeTimer.records.value.map((r) => r.id).join(','),
  () => {
    const ids = new Set(activeTimer.records.value.map((r) => r.id))
    for (const key of ballStates.value.keys()) {
      if (!ids.has(key)) ballStates.value.delete(key)
    }
    const saved = loadPositions()
    let pruned = false
    for (const key of Object.keys(saved)) {
      if (!ids.has(key)) {
        delete saved[key]
        pruned = true
      }
    }
    if (pruned) savePositions(saved)
  },
)

function clampAllBalls() {
  for (const r of activeTimer.records.value) {
    clampPos(getBallState(r.id))
  }
}

onMounted(() => {
  clampAllBalls()
  window.addEventListener('resize', clampAllBalls)
})

// —— 统一拖拽逻辑 ——
let moveRaf: number | null = null
let pendingX = 0
let pendingY = 0

function dragStart(id: string, clientX: number, clientY: number) {
  draggingId.value = id
  const s = getBallState(id)
  s.moved = false
  s.dragStartX = clientX
  s.dragStartY = clientY
  s.startDragX = s.posX
  s.startDragY = s.posY
}

function applyDragMove(clientX: number, clientY: number) {
  const id = draggingId.value
  if (!id) return
  const s = getBallState(id)
  const dx = clientX - s.dragStartX
  const dy = clientY - s.dragStartY
  if (Math.abs(dx) > 5 || Math.abs(dy) > 5) s.moved = true
  if (s.moved) {
    s.posX = s.startDragX + dx
    s.posY = s.startDragY + dy
    clampPos(s)
  }
}

/** 拖拽移动按帧合并：一次 rAF 至多一次响应式更新，避免 touchmove/mousemove 高频触发重渲染 */
function dragMove(clientX: number, clientY: number) {
  if (!draggingId.value) return
  pendingX = clientX
  pendingY = clientY
  if (moveRaf != null) return
  moveRaf = requestAnimationFrame(() => {
    moveRaf = null
    applyDragMove(pendingX, pendingY)
  })
}

function flushDragMove() {
  if (moveRaf == null) return
  cancelAnimationFrame(moveRaf)
  moveRaf = null
  applyDragMove(pendingX, pendingY)
}

function dragEnd() {
  const id = draggingId.value
  if (id) {
    flushDragMove()
    saveBallPos(id, getBallState(id))
    draggingId.value = null
  }
}

// 鼠标事件
function onMouseDown(id: string, e: MouseEvent) {
  dragStart(id, e.clientX, e.clientY)
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}
function onMouseMove(e: MouseEvent) { dragMove(e.clientX, e.clientY) }
function onMouseUp() {
  dragEnd()
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
}

// 触摸事件
function onTouchStart(id: string, e: TouchEvent) {
  dragStart(id, e.touches[0].clientX, e.touches[0].clientY)
}
function onTouchMove(e: TouchEvent) { dragMove(e.touches[0].clientX, e.touches[0].clientY) }
function onTouchEnd() { dragEnd() }

onUnmounted(() => {
  window.removeEventListener('resize', clampAllBalls)
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
  if (moveRaf != null) cancelAnimationFrame(moveRaf)
})

function onOpen(id: string) {
  if (!getBallState(id).moved) emit('open', id)
}
</script>

<template>
  <template v-for="rec in activeTimer.records.value" :key="rec.id">
    <!-- appear：每条计划各自挂载一个 Transition，属于「首次渲染」，不加 appear 则入场动画会被 Vue 跳过 -->
    <Transition name="float" appear>
      <FloatingBall
        v-if="active && !sleepModalOpen"
        :icon="CONFIG[rec.kind]?.icon ?? '⏱️'"
        :label="CONFIG[rec.kind] ? t(CONFIG[rec.kind].labelKey) : rec.kind"
        :time="formatTime(rec.startTime)"
        :pos-x="getBallState(rec.id).posX"
        :pos-y="getBallState(rec.id).posY"
        :color="CONFIG[rec.kind]?.color ?? '#e8906c'"
        :bg="CONFIG[rec.kind]?.bg ?? 'rgba(232,144,108,0.12)'"
        :dragging="draggingId === rec.id"
        @touchstart="onTouchStart(rec.id, $event)"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
        @mousedown="onMouseDown(rec.id, $event)"
        @select="onOpen(rec.id)"
      />
    </Transition>
  </template>
</template>
