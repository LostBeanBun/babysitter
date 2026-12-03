<script setup lang="ts">
/**
 * 今日照护单行：图标 + 类别、主数值、提示与补充信息，整行可点击新增记录。
 */
defineProps<{
  icon: string
  /** 图标底色：喂养 / 睡眠 / 尿布 */
  tone: 'feed' | 'sleep' | 'diaper'
  label: string
  value: string
  hint: string
  /** 传入 undefined 时不渲染补充行 */
  meta?: string
  /** 计时进行中：主数值用主题色 */
  live?: boolean
  /** 超过参考间隔：主数值用警示色 */
  attention?: boolean
}>()

const emit = defineEmits<{ select: [] }>()
</script>

<template>
  <button type="button" class="care-row" @click="emit('select')">
    <span class="care-lead">
      <span class="care-icon" :class="`care-icon--${tone}`" aria-hidden="true">{{ icon }}</span>
      <span class="care-label">{{ label }}</span>
    </span>
    <span class="care-body">
      <span
        class="care-value"
        :class="{
          'care-value--live': live,
          'care-value--attention': attention,
        }"
        >{{ value }}</span
      >
      <span class="care-hint">{{ hint }}</span>
      <span v-if="meta !== undefined" class="care-meta">{{ meta }}</span>
    </span>
    <span class="care-chevron" aria-hidden="true">›</span>
  </button>
</template>

<style scoped>
.care-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 16px;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 68px;
  padding: 10px 0;
  border: 0;
  border-top: 1px solid var(--glass-border);
  background: transparent;
  text-align: left;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background var(--dur-base) ease;
}

.care-row:first-child {
  border-top: 0;
}

/* 左侧组合：图标在上、类别名在下，整体居中 */
.care-lead {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.care-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 12px;
  font-size: var(--fs-18);
}

.care-icon--feed {
  background: rgba(242, 162, 140, 0.16);
}

.care-icon--sleep {
  background: rgba(143, 185, 216, 0.18);
}

.care-icon--diaper {
  background: rgba(154, 143, 200, 0.18);
}

.care-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}

/* 类别名：图标下方的居中说明 */
.care-label {
  color: var(--text-secondary);
  font-size: var(--fs-xs);
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

/* 核心数值（距上次多久 / 进行中）：全行最突出 */
.care-value {
  overflow: hidden;
  color: var(--text);
  font-size: var(--fs-16);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 正在喂 / 正在睡：计时进行中，用主题色提示关注 */
.care-value--live {
  color: var(--primary-dark);
}

/* 超参考间隔：喂养超月龄间隔、清醒超窗口、换尿布超提醒间隔，用警示色提示 */
.care-value--attention {
  color: var(--danger);
}

.care-hint {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: var(--fs-sm);
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.care-meta {
  color: var(--text-muted);
  font-size: var(--fs-xs);
  line-height: 1.35;
}

.care-chevron {
  color: var(--text-muted);
  font-size: var(--fs-lg);
  line-height: 1;
}

@media (hover: hover) {
  .care-row:hover {
    background: var(--surface-2);
  }
}

@media (prefers-reduced-motion: reduce) {
  .care-row {
    transition: none;
  }
}
</style>
