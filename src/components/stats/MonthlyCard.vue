<script setup lang="ts">
/**
 * 统计页「月报」卡片：自然月汇总、上月日均对比、照护洞察、成长速度与打印。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MonthSwitcher from '@/components/stats/MonthSwitcher.vue'
import MonthlyReportBody from '@/components/stats/MonthlyReportBody.vue'
import { buildCareInsights, buildGrowthVelocity, buildMonthlyReport, monthRange } from '@/services/monthlyReport'
import type { RecordDatasets } from '@/services/stats'
import { formatDuration, formatAmount } from '@/utils/format'
import { dstEnabled } from '@/composables/useDst'
import type { Baby, GrowthRecord } from '@/types'

const props = defineProps<{
  datasets: RecordDatasets
  growths: GrowthRecord[]
  activeBaby?: Baby
  now: number
  monthOffset: number
}>()

const emit = defineEmits<{ 'update:monthOffset': [value: number] }>()

const { t } = useI18n()

const month = computed(() => monthRange(props.now, props.monthOffset, dstEnabled.value))
const monthly = computed(() =>
  buildMonthlyReport(props.datasets, props.growths, month.value, props.now, dstEnabled.value),
)
const careInsights = computed(() =>
  buildCareInsights(
    props.datasets,
    month.value.start,
    month.value.end,
    props.now,
    monthly.value.current,
    dstEnabled.value,
  ),
)
const growthVelocity = computed(() => buildGrowthVelocity(props.growths, props.activeBaby))

const monthDays = computed(() => Math.max(1, monthly.value.current.dayCount))

function monthLabelOf(start: number): string {
  const d = new Date(start)
  return t('stats.monthly.label', { year: d.getFullYear(), month: d.getMonth() + 1 })
}

const monthLabel = computed(() => monthLabelOf(month.value.start))
const previousMonthLabel = computed(() => monthLabelOf(monthly.value.previousRange.start))

const monthSummaryItems = computed(() => {
  const agg = monthly.value.current
  const days = monthDays.value
  const daily = (value: string) => t('common.daily', { value })
  const times = (n: number) => t('common.times', { n: Math.round(n) })
  return [
    {
      label: t('stats.summary.totalMilk'),
      num: agg.totalMilkAmount,
      format: (n: number) => formatAmount(n),
      sub: daily(formatAmount(agg.totalMilkAmount / days)),
    },
    {
      label: t('stats.summary.feedCount'),
      num: agg.feedCount,
      format: (n: number) => times(n),
      sub: daily(t('common.times', { n: (agg.feedCount / days).toFixed(1) })),
    },
    {
      label: t('stats.summary.sleepMs'),
      num: agg.sleepMs,
      format: (n: number) => formatDuration(n),
      sub: daily(formatDuration(agg.sleepMs / days)),
    },
    {
      label: t('stats.summary.diaper'),
      num: agg.diaperCount,
      format: (n: number) => times(n),
      sub: daily(t('common.times', { n: (agg.diaperCount / days).toFixed(1) })),
    },
    {
      label: t('stats.summary.pumpAmount'),
      num: agg.pumpAmount,
      format: (n: number) => formatAmount(n),
      sub: daily(formatAmount(agg.pumpAmount / days)),
    },
    {
      label: t('stats.summary.growthRecords'),
      num: monthly.value.growthCount,
      format: (n: number) => t('common.records', { n: Math.round(n) }),
      sub: monthLabel.value,
    },
  ]
})

/** 18:00 起的平均分钟数 → HH:MM */
function bedtimeText(minutes: number): string {
  const total = 18 * 60 + minutes
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const careInsightRows = computed(() => {
  const c = careInsights.value
  const rows: { key: string; icon: string; text: string }[] = []
  if (c.sleep) {
    rows.push({
      key: 'sleep',
      icon: '😴',
      text: t('stats.monthly.insightSleep', { duration: formatDuration(c.sleep.avgDailyMs) }),
    })
    if (c.sleep.avgBedtimeMinutes != null) {
      rows.push({
        key: 'bedtime',
        icon: '🌙',
        text: t('stats.monthly.insightBedtime', { time: bedtimeText(c.sleep.avgBedtimeMinutes) }),
      })
    }
    if (c.sleep.nightWakes > 0) {
      rows.push({
        key: 'wakes',
        icon: '👀',
        text: t('stats.monthly.insightNightWakes', { n: c.sleep.nightWakes }),
      })
    }
  }
  if (c.feed) {
    if (c.feed.avgIntervalMs != null) {
      rows.push({
        key: 'interval',
        icon: '🍼',
        text: t('stats.monthly.insightFeedInterval', { duration: formatDuration(c.feed.avgIntervalMs) }),
      })
    }
    rows.push({
      key: 'amount',
      icon: '🥛',
      text: t('stats.monthly.insightFeedAmount', { amount: formatAmount(c.feed.avgDailyAmount) }),
    })
  }
  if (c.diaper) {
    rows.push({
      key: 'diaper',
      icon: '🧷',
      text: t('stats.monthly.insightDiaper', { n: c.diaper.avgDailyCount.toFixed(1) }),
    })
    if (c.diaper.wetShare != null) {
      rows.push({
        key: 'wet',
        icon: '💧',
        text: t('stats.monthly.insightDiaperWet', { percent: Math.round(c.diaper.wetShare * 100) }),
      })
    }
  }
  return rows
})

</script>

<template>
  <div class="card overview-card monthly-card">
    <MonthSwitcher
      :month-label="monthLabel"
      :is-current-month="monthOffset >= 0"
      @prev="emit('update:monthOffset', monthOffset - 1)"
      @next="emit('update:monthOffset', monthOffset + 1)"
      @back="emit('update:monthOffset', 0)"
    />

    <MonthlyReportBody
      v-if="monthly.hasData"
      :month-days="monthDays"
      :summary-items="monthSummaryItems"
      :rows="monthly.rows"
      :previous-label="previousMonthLabel"
      :care-rows="careInsightRows"
      :velocity="growthVelocity"
    />
    <p v-else class="note-text">{{ t('stats.monthly.noData') }}</p>
  </div>
</template>

<style scoped>
.overview-card {
  margin-bottom: 10px;
  padding: 14px;
}

.note-text {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin: var(--space-3) var(--space-1) var(--space-1);
  line-height: 1.6;
}
</style>
