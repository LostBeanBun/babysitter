<script setup lang="ts">
/**
 * 月报月份切换：上一月 / 当前月份标签 / 下一月（当月禁用）+ 回到本月。
 */
import { useI18n } from 'vue-i18n'

defineProps<{
  /** 已格式化的月份标签（如「2026年12月」） */
  monthLabel: string
  /** 当前是否为本月：为本月时下一月按钮禁用并隐藏「回到本月」 */
  isCurrentMonth: boolean
}>()

const emit = defineEmits<{ prev: []; next: []; back: [] }>()

const { t } = useI18n()
</script>

<template>
  <div class="month-switch">
    <button
      class="month-nav"
      type="button"
      :aria-label="t('stats.monthly.prevMonth')"
      @click="emit('prev')"
    >
      ‹
    </button>
    <span class="month-label">{{ monthLabel }}</span>
    <button
      class="month-nav"
      type="button"
      :aria-label="t('stats.monthly.nextMonth')"
      :disabled="isCurrentMonth"
      @click="emit('next')"
    >
      ›
    </button>
    <button v-if="!isCurrentMonth" class="month-back" type="button" @click="emit('back')">
      {{ t('stats.monthly.backToCurrent') }}
    </button>
  </div>
</template>

<style scoped>
.month-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.month-nav {
  position: relative;
  width: 32px;
  height: 32px;
  min-height: 0; /* 避免全局 button min-height:44px 拉伸成椭圆，用 ::after 保证 44px 触控热区 */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--glass-border);
  background: var(--surface-translucent);
  color: var(--text);
  font-size: var(--fs-lg);
  line-height: 1;
  cursor: pointer;
}

.month-nav::after {
  content: '';
  position: absolute;
  inset: -6px;
}

.month-nav:disabled {
  opacity: 0.35;
  cursor: default;
}

.month-label {
  font-size: var(--fs-base);
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.month-back {
  margin-left: auto;
  border: none;
  background: none;
  padding: 4px 6px;
  color: var(--primary);
  font-size: var(--fs-xs);
  font-weight: 600;
  cursor: pointer;
}
</style>
