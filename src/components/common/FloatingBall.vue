<script setup lang="ts">
/**
 * 悬浮计时球：图标、类别、开始时间与呼吸波纹，位置由父级计算。
 * 拖拽相关手势原样抛出，交互逻辑仍由 FloatingTimer 统一处理。
 */
defineProps<{
  icon: string
  label: string
  /** 已格式化的开始时间 */
  time: string
  posX: number
  posY: number
  color: string
  bg: string
  /** 拖拽中：关闭毛玻璃降低每帧重绘开销 */
  dragging?: boolean
  /** 离场幽灵：播放缩小淡出（React 端使用） */
  leaving?: boolean
}>()

const emit = defineEmits<{
  touchstart: [event: TouchEvent]
  touchmove: [event: TouchEvent]
  touchend: [event: TouchEvent]
  mousedown: [event: MouseEvent]
  select: []
}>()
</script>

<template>
  <div
    class="floating-ball"
    :class="{ dragging, leaving }"
    role="button"
    tabindex="0"
    :aria-label="`${label} ${time}`"
    :style="{
      top: posY + 'px',
      left: posX + 'px',
      '--ball-color': color,
      '--ball-bg': bg,
    }"
    @touchstart.passive="emit('touchstart', $event)"
    @touchmove.passive="emit('touchmove', $event)"
    @touchend="emit('touchend', $event)"
    @touchcancel="emit('touchend', $event)"
    @mousedown="emit('mousedown', $event)"
    @click="emit('select')"
    @keydown.enter.prevent="emit('select')"
    @keydown.space.prevent="emit('select')"
  >
    <span class="fb-icon">{{ icon }}</span>
    <div class="fb-body">
      <span class="fb-label">{{ label }}</span>
      <span class="fb-time">{{ time }}</span>
    </div>
    <div class="fb-pulse" />
  </div>
</template>

<style scoped>
.floating-ball {
  position: fixed;
  z-index: var(--z-float);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-xl);
  background: var(--surface);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-glass), 0 0 16px var(--ball-bg);
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  transition:
    transform var(--dur-slow) var(--spring),
    box-shadow var(--dur-slow) var(--ease-out);
}

.floating-ball:active {
  transform: scale(var(--tap-scale));
}

/* 拖拽中关闭毛玻璃：移动的 backdrop-filter 每帧都要重算模糊，代价高且视觉上被位移掩盖 */
.floating-ball.dragging {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.fb-icon {
  font-size: var(--fs-xl);
  flex-shrink: 0;
  line-height: 1;
}

.fb-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.fb-label {
  font-size: var(--fs-2xs);
  font-weight: 600;
  color: var(--text-muted);
  line-height: 1;
}

.fb-time {
  font-size: var(--fs-16);
  font-weight: 700;
  color: var(--ball-color);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.fb-pulse {
  position: absolute;
  inset: -3px;
  border-radius: calc(var(--radius-xl) + 3px);
  border: 2px solid var(--ball-color);
  opacity: 0;
  animation: pulse-ring 2s ease-out infinite;
  pointer-events: none;
}

@keyframes pulse-ring {
  0% {
    opacity: 0.5;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(1.15);
  }
}

/* 纯透明度版本：无位移无缩放，供「减少动态效果」环境使用 */
@keyframes pulse-ring-soft {
  0% {
    opacity: 0.45;
  }
  100% {
    opacity: 0;
  }
}

.float-enter-active {
  transition:
    opacity var(--dur-enter) var(--spring),
    transform var(--dur-enter) var(--spring);
}
.float-leave-active {
  transition:
    opacity var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}
.float-enter-from {
  opacity: 0;
  transform: scale(0.7);
}
.float-leave-to {
  opacity: 0;
  transform: scale(0.7);
}

/* 系统开了「减少动态效果」（如 Windows 关闭动画效果）时，main.css 的全局
   兜底会把动画压成 0.01ms，波纹会直接不可见、球出现也是瞬移。这里为悬浮球
   保留纯透明度的淡入淡出与呼吸波纹：不含位移/缩放，契合减少动态偏好，
   同时继续提示「计时进行中」。 */
@media (prefers-reduced-motion: reduce) {
  .fb-pulse {
    animation: pulse-ring-soft 2.4s ease-out infinite !important;
  }
  .float-enter-active {
    transition: opacity var(--dur-slow) linear !important;
  }
  .float-leave-active {
    transition: opacity var(--dur-base) linear !important;
  }
  .float-enter-from,
  .float-leave-to {
    transform: none !important;
  }
}

@media (max-width: 375px) {
  .floating-ball {
    padding: 6px 10px;
    gap: 6px;
  }
  .fb-icon {
    font-size: var(--fs-18);
  }
  .fb-time {
    font-size: var(--fs-14);
  }
  .fb-label {
    font-size: var(--fs-2xs);
  }
}
</style>
