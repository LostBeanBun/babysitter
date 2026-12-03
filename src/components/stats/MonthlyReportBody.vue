<script setup lang="ts">
/**
 * 月报正文：月度指标汇总、上月日均对比、照护小结、成长速度与打印入口。
 * 数据由 `MonthlyCard` 计算后传入，这里只负责展示与格式化。
 */
import { useI18n } from 'vue-i18n'
import CountUp from '@/components/common/CountUp.vue'
import type { GrowthVelocityItem, MonthlyMetricRow } from '@/services/monthlyReport'
import { formatDuration, formatPercentChange, formatAmount } from '@/utils/format'

defineProps<{
  /** 当月天数（已至少为 1），用于说明与日均换算口径 */
  monthDays: number
  /** 汇总指标（数值 + 格式化函数 + 副标题） */
  summaryItems: { label: string; num: number; format: (n: number) => string; sub: string }[]
  /** 与上月的日均对比行 */
  rows: MonthlyMetricRow[]
  /** 上个月份标签（如「2026 年 11 月」） */
  previousLabel: string
  /** 照护小结（图标 + 文案） */
  careRows: { key: string; icon: string; text: string }[]
  /** 最近两次测量的成长速度 */
  velocity: GrowthVelocityItem[]
}>()

const { t } = useI18n()

/** 日均值：次数保留一位小数，避免低频指标被取整成 0 */
function formatDailyMetricValue(key: string, value: number): string {
  if (key === 'sleepMs') return formatDuration(value)
  if (
    key === 'totalMilkAmount' ||
    key === 'breastMilkAmount' ||
    key === 'formulaAmount' ||
    key === 'pumpAmount'
  ) {
    return formatAmount(value)
  }
  return t('common.times', { n: value.toFixed(1) })
}

function formatVelocity(v: GrowthVelocityItem): string {
  if (v.rate == null) return '—'
  return v.rateUnit === 'g/week'
    ? t('stats.monthly.rateWeight', { value: Math.round(v.rate) })
    : t('stats.monthly.rateLength', { value: v.rate.toFixed(1) })
}

function handlePrint() {
  window.print()
}
</script>

<template>
  <span class="overview-sub">{{ t('stats.monthly.sub', { days: monthDays }) }}</span>
  <div class="summary-grid">
    <div v-for="s in summaryItems" :key="s.label" class="summary-item">
      <p class="summary-label">{{ s.label }}</p>
      <p class="summary-value"><CountUp :value="s.num" :format="s.format" /></p>
      <p class="summary-sub">{{ s.sub }}</p>
    </div>
  </div>

  <p class="section-title">{{ t('stats.monthly.compareTitle', { previous: previousLabel }) }}</p>
  <ul class="month-rows">
    <li v-for="row in rows" :key="row.key" class="month-row">
      <span class="month-row-label">{{ t(row.label) }}</span>
      <span class="month-row-daily">{{ formatDailyMetricValue(row.key, row.currentDaily) }}</span>
      <span
        class="month-row-change"
        :class="row.change === null ? 'none' : row.change >= 0 ? 'up' : 'down'"
      >
        {{ row.change === null ? '—' : formatPercentChange(row.change) }}
      </span>
      <span class="month-row-prev">
        {{ t('stats.monthly.previousDaily', { value: formatDailyMetricValue(row.key, row.previousDaily) }) }}
      </span>
    </li>
  </ul>

  <p class="section-title">{{ t('stats.monthly.careTitle') }}</p>
  <ul v-if="careRows.length" class="care-list">
    <li v-for="row in careRows" :key="row.key" class="care-item">
      <span class="care-icon" aria-hidden="true">{{ row.icon }}</span>
      <span>{{ row.text }}</span>
    </li>
  </ul>
  <p v-else class="note-text">{{ t('stats.monthly.noInsight') }}</p>

  <template v-if="velocity.length">
    <p class="section-title">{{ t('stats.monthly.growthTitle') }}</p>
    <ul class="velocity-list">
      <li v-for="v in velocity" :key="v.field" class="velocity-item">
        <span class="velocity-label">{{ t(v.labelKey) }}</span>
        <span class="velocity-value">{{ formatVelocity(v) }}</span>
        <span class="velocity-sub">
          {{ t('stats.monthly.percentile', { value: v.percentile == null ? '—' : Math.round(v.percentile) }) }}
          <template v-if="v.percentileDelta != null">
            {{ v.percentileDelta >= 0 ? '+' : '' }}{{ Math.round(v.percentileDelta) }}
          </template>
        </span>
      </li>
    </ul>
  </template>

  <button class="btn btn-outline btn-block report-btn" type="button" @click="handlePrint">
    {{ t('stats.monthly.print') }}
  </button>
  <p class="note-text print-hint">{{ t('stats.monthly.printHint') }}</p>
</template>

<style scoped>
.overview-sub {
  display: block;
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: 10px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

@media (max-width: 400px) {
  .summary-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }
}

.summary-item {
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius);
  padding: 9px var(--space-2);
  text-align: center;
  transition: transform var(--dur-slow) var(--spring);
  box-shadow: var(--shadow-glass);
}

.summary-item:active {
  transform: scale(var(--tap-scale));
}

.summary-label {
  font-size: var(--fs-xs);
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.summary-value {
  font-size: var(--fs-base);
  font-weight: 700;
  color: var(--text);
  margin-top: 3px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.summary-sub {
  font-size: var(--fs-2xs);
  color: var(--text-muted);
  margin-top: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.report-btn {
  margin-top: 12px;
}

.note-text {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin: var(--space-3) var(--space-1) var(--space-1);
  line-height: 1.6;
}

/* —— 月报 —— */
.month-rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.month-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  grid-template-areas:
    'label daily change'
    'label prev prev';
  align-items: center;
  gap: 2px 8px;
  padding: 8px 10px;
  border-radius: var(--radius);
  background: var(--surface-translucent);
  border: 1px solid var(--glass-border);
}

.month-row-label {
  grid-area: label;
  min-width: 0;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.month-row-daily {
  grid-area: daily;
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.month-row-change {
  grid-area: change;
  min-width: 52px;
  text-align: right;
  font-size: var(--fs-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.month-row-change.up {
  color: var(--primary);
}

.month-row-change.down {
  color: var(--accent-green);
}

.month-row-change.none {
  color: var(--text-muted);
}

.month-row-prev {
  grid-area: prev;
  font-size: var(--fs-2xs);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.care-list,
.velocity-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.care-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: var(--radius);
  background: var(--surface-translucent);
  border: 1px solid var(--glass-border);
  font-size: var(--fs-sm);
  line-height: 1.5;
  color: var(--text-secondary);
}

.care-icon {
  flex-shrink: 0;
  font-size: var(--fs-base);
}

.velocity-item {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--radius);
  background: var(--surface-translucent);
  border: 1px solid var(--glass-border);
}

.velocity-label {
  min-width: 52px;
  font-size: var(--fs-sm);
  color: var(--text-secondary);
}

.velocity-value {
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.velocity-sub {
  margin-left: auto;
  font-size: var(--fs-2xs);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
