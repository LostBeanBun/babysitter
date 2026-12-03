<script setup lang="ts">
/**
 * 统计页儿保报告操作：导出 PNG，支持文件分享的浏览器额外提供分享按钮。
 * 报告内容沿用当前区间聚合、宝宝资料与成长记录，导出与分享共用同一份数据。
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import { useGrowthStore } from '@/stores/growth'
import type { RangeAggregate } from '@/services/stats'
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
  aggregate: RangeAggregate
  rangeLabel: string
  rangeStart: number
  rangeEnd: number
  now: number
}>()

const { t } = useI18n()
const babyStore = useBabyStore()
const growthStore = useGrowthStore()

const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

const summaryDays = computed(() => Math.max(1, props.aggregate.dayCount))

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
</template>

<style scoped>
.report-btn {
  margin-top: 12px;
}
</style>
