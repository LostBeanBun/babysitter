<script setup lang="ts">
/**
 * 统计页「总览」卡片：区间小结、指标汇总与儿保报告导出 / 分享。
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CountUp from '@/components/common/CountUp.vue'
import { useBabyStore } from '@/stores/baby'
import { useGrowthStore } from '@/stores/growth'
import { buildRangeInsight, type InsightItem } from '@/services/insights'
import type { RangeAggregate, RecordDatasets } from '@/services/stats'
import {
  exportReportPng,
  buildReportBlob,
  type ReportData,
  type ReportGrowthRow,
  type ReportMetric,
} from '@/services/report'
import { canShareReportPng, shareOrDownloadReport } from '@/services/reportShare'
import { whoData, type WhoField } from '@/constants/whoGrowth'
import { estimatePercentile, percentileBand } from '@/utils/growthPercentile'
import { ageInMonths } from '@/utils/age'
import { formatDuration, formatAmount, formatDate } from '@/utils/format'
import { showToast } from '@/composables/useToast'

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
const babyStore = useBabyStore()
const growthStore = useGrowthStore()

const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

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
    : buildRangeInsight(props.datasets, props.rangeStart, props.rangeEnd, props.now),
)

function insightText(item: InsightItem): string {
  if (item.change == null || item.tone === 'steady') return t(`stats.insights.${item.key}.steady`)
  return t(`stats.insights.${item.key}.${item.tone}`, { percent: Math.abs(Math.round(item.change)) })
}

// —— P1-4 儿保报告导出 ——
const reportBusy = ref(false)
/** 分享能力仅在支持分享文件时显示按钮（不支持的浏览器只有导出） */
const shareSupported = canShareReportPng()

const reportMetrics = computed<ReportMetric[]>(() => {
  const agg = props.aggregate
  const days = summaryDays.value
  return [
    {
      label: t('stats.summary.totalMilk'),
      value: formatAmount(agg.totalMilkAmount),
      sub: t('common.daily', { value: formatAmount(agg.totalMilkAmount / days) }),
    },
    {
      label: t('stats.summary.feedCount'),
      value: t('common.times', { n: agg.feedCount }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.feedCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.sleepMs'),
      value: formatDuration(agg.sleepMs),
      sub: t('common.daily', { value: formatDuration(agg.sleepMs / days) }),
    },
    {
      label: t('stats.summary.diaper'),
      value: t('common.times', { n: agg.diaperCount }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.diaperCount / days).toFixed(1) }) }),
    },
    {
      label: t('stats.summary.pumpAmount'),
      value: formatAmount(agg.pumpAmount),
      sub: t('common.daily', { value: formatAmount(agg.pumpAmount / days) }),
    },
    {
      label: t('stats.summary.breastCount'),
      value: t('common.times', { n: agg.breastCount }),
      sub: t('common.daily', { value: t('common.times', { n: (agg.breastCount / days).toFixed(1) }) }),
    },
  ]
})

/** 最新一次体重/身高/头围 + WHO 百分位，供报告使用 */
const reportGrowthRows = computed<ReportGrowthRow[]>(() => {
  const baby = activeBaby.value
  if (!baby?.birthDate) return []
  const who = whoData(baby.gender)
  const rows: ReportGrowthRow[] = []

  const entries: { field: WhoField; label: string; unit: string; pick: (g: (typeof growthStore.growths)[number]) => number | undefined }[] = [
    { field: 'weight', label: t('stats.babyWeight'), unit: 'kg', pick: (g) => g.weight },
    { field: 'length', label: t('stats.babyHeight'), unit: 'cm', pick: (g) => g.height },
    { field: 'hc', label: t('stats.babyHead'), unit: 'cm', pick: (g) => g.headCircumference },
  ]

  for (const e of entries) {
    const latest = [...growthStore.growths]
      .filter((g) => e.pick(g) != null)
      .sort((a, b) => b.date - a.date)[0]
    if (!latest) continue
    const value = e.pick(latest)!
    const p = estimatePercentile(who, ageInMonths(baby.birthDate, latest.date), e.field, value)
    const band = percentileBand(p)
    rows.push({
      label: e.label,
      value: `${value.toFixed(1)} ${e.unit}`,
      percentile: p,
      band: t(`stats.bands.${band}`),
      tone: band === 'normal' ? 'normal' : 'attention',
    })
  }
  return rows
})

/** 报告内容（导出与分享共用，避免两条路径文案/数据不一致） */
function reportData(): ReportData {
  const baby = activeBaby.value
  const babyLine = baby
    ? baby.birthDate
      ? `${baby.name} · ${t('settings.ageMonths', { n: Math.floor(ageInMonths(baby.birthDate, props.now)) })}`
      : baby.name
    : t('common.baby')
  return {
    title: t('stats.report.title'),
    babyLine,
    rangeLine: `${props.rangeLabel} · ${formatDate(props.rangeStart)} ~ ${formatDate(props.rangeEnd - 1)}`,
    generatedLine: t('stats.report.generatedAt', { date: formatDate(props.now) }),
    metrics: reportMetrics.value,
    growthTitle: t('stats.report.growthTitle'),
    growthRows: reportGrowthRows.value,
    noGrowth: t('stats.report.noGrowth'),
    disclaimer: t('stats.report.disclaimer'),
    footer: t('stats.report.footer'),
  }
}

function reportFilename(): string {
  return `babysitter-report-${formatDate(props.now)}.png`
}

async function handleExportReport() {
  if (reportBusy.value) return
  reportBusy.value = true
  try {
    await exportReportPng(reportData(), reportFilename())
    showToast(t('stats.report.exported'), { duration: 4000 })
  } catch {
    showToast(t('stats.report.failed'))
  } finally {
    reportBusy.value = false
  }
}

async function handleShareReport() {
  if (reportBusy.value) return
  reportBusy.value = true
  try {
    const outcome = await shareOrDownloadReport(await buildReportBlob(reportData()), reportFilename(), {
      title: t('stats.report.title'),
      text: t('stats.report.footer'),
    })
    // 用户主动取消不提示；回退下载时提示导出成功
    if (outcome === 'shared') showToast(t('stats.report.shared'), { duration: 4000 })
    else if (outcome === 'downloaded') showToast(t('stats.report.exported'), { duration: 4000 })
  } catch {
    showToast(t('stats.report.failed'))
  } finally {
    reportBusy.value = false
  }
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
    <button class="btn btn-outline btn-block report-btn" :disabled="reportBusy" @click="handleExportReport">
      {{ reportBusy ? t('common.exporting') : t('stats.exportReport') }}
    </button>
    <button
      v-if="shareSupported"
      class="btn btn-outline btn-block report-btn"
      :disabled="reportBusy"
      @click="handleShareReport"
    >
      {{ reportBusy ? t('common.exporting') : t('stats.shareReport') }}
    </button>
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

.report-btn {
  margin-top: 12px;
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
