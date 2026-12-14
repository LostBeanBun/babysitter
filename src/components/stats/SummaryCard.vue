<script setup lang="ts">
/**
 * 统计页「总览」卡片：区间小结、指标汇总与儿保报告导出 / 分享。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CountUp from '@/components/common/CountUp.vue'
import ReportActions from '@/components/stats/ReportActions.vue'
import { useGrowthStore } from '@/stores/growth'
import { buildRangeInsight, type InsightItem } from '@/services/insights'
import type { RangeAggregate, RecordDatasets } from '@/services/stats'
import { formatDuration, formatAmount } from '@/utils/format'
import { dstEnabled } from '@/composables/useDst'

const props = defineProps<{
  datasets: RecordDatasets
  aggregate: RangeAggregate
  rangeKey: string
  rangeLabel: string
  rangeStart: number
  rangeEnd: number
  now: number
}>()

const { t } = useI18n()
const growthStore = useGrowthStore()

// —— 区间汇总（周报/月报）——
const summaryDays = computed(() => Math.max(1, props.aggregate.dayCount))
const rangeGrowthCount = computed(
  () => growthStore.growths.filter((g) => g.date >= props.rangeStart && g.date < props.rangeEnd).length,
)

const summaryItems = computed(() => {
  const agg = props.aggregate
  const days = summaryDays.value
  return [
    {
      label: t('stats.summary.feedCount'),
      num: agg.feedCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.feedCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.totalMilk'),
      num: agg.totalMilkAmount,
      format: (n: number) => formatAmount(n),
      sub: t('common.daily', { value: formatAmount(agg.totalMilkAmount / days) }),
    },
    {
      label: t('stats.summary.breastCount'),
      num: agg.breastCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.breastCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.sleepMs'),
      num: agg.sleepMs,
      format: (n: number) => formatDuration(n),
      sub: t('common.daily', { value: formatDuration(agg.sleepMs / days) }),
    },
    {
      label: t('stats.summary.diaper'),
      num: agg.diaperCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.diaperCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.pumpAmount'),
      num: agg.pumpAmount,
      format: (n: number) => formatAmount(n),
      sub: t('common.daily', { value: formatAmount(agg.pumpAmount / days) }),
    },
    {
      label: t('stats.summary.growthRecords'),
      num: rangeGrowthCount.value,
      format: (n: number) => t('common.records', { n: Math.round(n) }),
      sub: props.rangeLabel,
    },
    {
      label: t('stats.summary.solidFood'),
      num: agg.solidFoodCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.solidFoodCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.medication'),
      num: agg.medicationCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.medicationCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.temperature'),
      num: agg.temperatureCount,
      format: (n: number) => t('common.times', { n: Math.round(n) }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.temperatureCount / days).toFixed(1) }) }),
    },
  ]
})

// —— 区间小结：跟随所选时间范围（「全部」没有可比的上期，不展示）——
const insight = computed(() =>
  props.rangeKey === 'all'
    ? null
    : buildRangeInsight(props.datasets, props.rangeStart, props.rangeEnd, props.now, dstEnabled.value),
)

function insightText(item: InsightItem): string {
  if (item.change == null || item.tone === 'steady') return t(`stats.insights.${item.key}.steady`)
  return t(`stats.insights.${item.key}.${item.tone}`, { percent: Math.abs(Math.round(item.change)) })
}

</script>

<template>
  <div class="card overview-card">
    <span class="overview-sub">{{ t('stats.summarySub', { n: summaryDays }) }}</span>
    <div v-if="insight?.items.length" class="insight-block">
      <p class="insight-title">
        {{ t('stats.insightTitle', { range: rangeLabel }) }}
        <span class="insight-sub">{{ t('stats.insightSub') }}</span>
      </p>
      <ul class="insight-list">
        <li v-for="item in insight.items" :key="item.key" class="insight-item" :class="item.tone">
          <span class="insight-dot" aria-hidden="true"></span>
          <span>{{ insightText(item) }}</span>
        </li>
      </ul>
    </div>
    <div class="summary-grid">
      <div v-for="s in summaryItems" :key="s.label" class="summary-item">
        <p class="summary-label">{{ s.label }}</p>
        <p class="summary-value"><CountUp :value="s.num" :format="s.format" /></p>
        <p class="summary-sub">{{ s.sub }}</p>
      </div>
    </div>
    <ReportActions
      :aggregate="aggregate"
      :range-label="rangeLabel"
      :range-start="rangeStart"
      :range-end="rangeEnd"
      :now="now"
    />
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

/* ===== 区间小结（跟随时间范围） ===== */
.insight-block {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--surface-2);
  border: 1px solid var(--glass-border);
}

.insight-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--text);
}

.insight-sub {
  font-size: var(--fs-2xs);
  font-weight: 400;
  color: var(--text-muted);
}

.insight-list {
  margin-top: 6px;
  display: grid;
  gap: 4px;
}

.insight-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-xs);
  line-height: 1.5;
  color: var(--text-secondary);
}

.insight-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--text-muted);
}

.insight-item.up .insight-dot {
  background: var(--primary);
}

.insight-item.down .insight-dot {
  background: var(--accent-green);
}

.insight-item.steady .insight-dot {
  background: var(--text-muted);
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
</style>
