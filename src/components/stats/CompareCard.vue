<script setup lang="ts">
/**
 * 统计页「对比」卡片：当前周期与上一周期的指标对比（数值 / 变化百分比 / 上一周期值）。
 */
import { useI18n } from 'vue-i18n'
import CountUp from '@/components/common/CountUp.vue'
import { formatDuration, formatPercentChange } from '@/utils/format'
import type { ComparisonResult } from '@/services/stats'

defineProps<{ comparisons: ComparisonResult[]; rangeLabel: string }>()

const { t } = useI18n()

function formatMetricValue(key: string, value: number): string {
  if (key === 'sleepMs') return formatDuration(value)
  if (
    key === 'totalMilkAmount' ||
    key === 'breastMilkAmount' ||
    key === 'formulaAmount' ||
    key === 'pumpAmount'
  ) {
    return `${Math.round(value)} ml`
  }
  return t('common.times', { n: Math.round(value) })
}

function formatComparisonValue(c: ComparisonResult, value: number): string {
  return formatMetricValue(c.key, value)
}

/** 对比行文案：上一周期 → 当前周期（睡眠时长等长文本换行展示，title 挂完整文案） */
function compareChangeText(c: ComparisonResult): string {
  return `${formatComparisonValue(c, c.previous)} → ${formatComparisonValue(c, c.current)}`
}

/** 对比值格式化工厂：供 CountUp 滚动时逐帧格式化 */
function compareFormat(c: ComparisonResult): (n: number) => string {
  return (n: number) => formatComparisonValue(c, n)
}
</script>

<template>
  <div class="card overview-card">
    <span class="overview-sub">{{ t('stats.compareSub', { range: rangeLabel }) }}</span>
    <div class="compare-grid">
      <div v-for="c in comparisons" :key="c.key" class="compare-item">
        <p class="compare-label">{{ t(c.label) }}</p>
        <p class="compare-value"><CountUp :value="c.current" :format="compareFormat(c)" /></p>
        <div class="compare-change-row">
          <span class="compare-change" :class="c.change === null ? 'none' : c.change >= 0 ? 'up' : 'down'">
            {{ c.change === null ? '—' : formatPercentChange(c.change) }}
          </span>
          <span class="compare-prev" :title="compareChangeText(c)">{{ compareChangeText(c) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overview-card {
  margin-bottom: 10px;
  padding: 14px;
}

.overview-sub {
  display: block;
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: 10px;
}

.compare-head {
  margin-bottom: var(--space-3);
}

.compare-title {
  font-size: var(--fs-base);
  font-weight: 700;
  color: var(--text);
}

.compare-sub {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-top: 2px;
  display: block;
}

.compare-grid {
  display: grid;
  /* minmax(0,1fr) 防止长文案（如睡眠时长）把所在列撑宽导致三列不齐 */
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 400px) {
  .compare-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
}

.compare-item {
  min-width: 0;
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius);
  padding: 11px var(--space-2);
  text-align: center;
  transition: transform var(--dur-slow) var(--spring);
  box-shadow: var(--shadow-glass);
}

.compare-item:active {
  transform: scale(var(--tap-scale));
}

.compare-label {
  font-size: var(--fs-xs);
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compare-value {
  font-size: var(--fs-base);
  font-weight: 700;
  color: var(--text);
  margin-top: 3px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.compare-change-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  margin-top: var(--space-1);
  min-width: 0;
}

.compare-change {
  font-size: var(--fs-13);
  font-weight: 700;
}

.compare-change.up {
  color: var(--primary);
}

.compare-change.down {
  color: var(--accent-green);
}

.compare-change.none {
  color: var(--text-muted);
}

.compare-prev {
  font-size: var(--fs-2xs);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  max-width: 100%;
  /* 长文本（睡眠时长 前 → 后）自然换行，避免撑破网格列宽 */
  overflow-wrap: anywhere;
}

@media (max-width: 400px) {
  .compare-item {
    padding: var(--space-2) var(--space-1);
  }

  .compare-value {
    font-size: var(--fs-13);
  }

  .compare-prev {
    font-size: var(--fs-2xs);
  }
}
</style>
