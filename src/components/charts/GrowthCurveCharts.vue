<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EChartsOption } from 'echarts'
import GrowthConclusionCard, { type GrowthConclusionItem } from '@/components/charts/GrowthConclusionCard.vue'
import GrowthMetricChart from '@/components/charts/GrowthMetricChart.vue'
import WhoInfoModal from '@/components/charts/WhoInfoModal.vue'
import { whoData, type WhoField } from '@/constants/whoGrowth'
import { ageInMonths } from '@/utils/age'
import { estimatePercentile, percentileBand } from '@/utils/growthPercentile'
import { useChartTheme } from '@/composables/useChartTheme'
import { CHART_COLORS } from '@/constants'
import { growthChartOption } from '@/services/chartOptions'
import { startOfDay, addMonths, parseDateOnly } from '@/utils/format'
import type { BabyGender, GrowthRecord } from '@/types'

const props = defineProps<{
  babyName: string
  gender?: BabyGender
  /** 出生日期 YYYY-MM-DD（缺失时不渲染成长曲线） */
  birthDate?: string
  /** 该宝宝的全部成长记录 */
  records: GrowthRecord[]
}>()

const { t } = useI18n()

// 图表配色跟随主题
const { axisColor, axisLineColor, splitLineColor, whoColors } = useChartTheme()

// WHO 生长曲线说明弹窗
const growthInfoOpen = ref(false)

const whoPoints = computed(() => whoData(props.gender))
/** 按日合并：同一天分别录入体重/身高/头围时合并各已填字段，相同字段取最新更新的一条 */
const growthRecords = computed(() => {
  const byDay = new Map<number, GrowthRecord>()
  const sorted = [...props.records].sort(
    (a, b) => a.date - b.date || (a.updatedAt ?? 0) - (b.updatedAt ?? 0),
  )
  for (const g of sorted) {
    const day = startOfDay(g.date)
    const prev = byDay.get(day)
    byDay.set(day, {
      ...(prev ?? g),
      ...g,
      weight: g.weight ?? prev?.weight,
      height: g.height ?? prev?.height,
      headCircumference: g.headCircumference ?? prev?.headCircumference,
    })
  }
  return [...byDay.values()].sort((a, b) => a.date - b.date)
})
/** 有出生日期才能换算月龄/绘制参考线 */
const hasBirthDate = computed(() => Boolean(props.birthDate))

/** 出生日 0 点时间戳（时间轴原点） */
const birthTs = computed(() => (props.birthDate ? (parseDateOnly(props.birthDate) ?? 0) : 0))

/** 月龄 → 日历日期时间戳（出生日 + n 个自然月，处理月末溢出） */
function monthToTs(month: number): number {
  return addMonths(birthTs.value, Math.floor(month))
}

const weightPoints = computed(() =>
  growthRecords.value.filter((g) => g.weight != null).map((g) => ({ ts: g.date, value: g.weight! })),
)
const heightPoints = computed(() =>
  growthRecords.value.filter((g) => g.height != null).map((g) => ({ ts: g.date, value: g.height! })),
)
const hcPoints = computed(() =>
  growthRecords.value
    .filter((g) => g.headCircumference != null)
    .map((g) => ({ ts: g.date, value: g.headCircumference! })),
)

/** 图表覆盖的最大月龄（至少 24 月） */
const growthXMax = computed(() => {
  const months = [...weightPoints.value, ...heightPoints.value, ...hcPoints.value].map((p) =>
    ageInMonths(props.birthDate!, p.ts),
  )
  return Math.max(24, Math.ceil(Math.max(3, ...months)))
})
const hasGrowthData = computed(
  () => weightPoints.value.length > 0 || heightPoints.value.length > 0 || hcPoints.value.length > 0,
)

/** 时间轴范围：出生日 → max(参考曲线最大日期, 最后记录日期) */
const growthXMin = computed(() => birthTs.value)
const growthXMaxTs = computed(() =>
  Math.max(
    monthToTs(growthXMax.value),
    ...weightPoints.value.map((p) => p.ts),
    ...heightPoints.value.map((p) => p.ts),
    ...hcPoints.value.map((p) => p.ts),
  ),
)

/** 时间轴标签：M/D（跨年显示 YY/M/D，保持标签紧凑避免重叠） */
const tsAxisLabel = (v: number) => {
  const d = new Date(v)
  const birth = new Date(birthTs.value)
  if (d.getFullYear() !== birth.getFullYear()) return `${String(d.getFullYear()).slice(2)}/${d.getMonth() + 1}/${d.getDate()}`
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 空态图表配置 */
const emptyOption: EChartsOption = {
  grid: { top: 40 },
  xAxis: { type: 'value', axisLabel: { show: false } },
  yAxis: { type: 'value', axisLabel: { show: false } },
  series: [],
}

/** 最新一条记录的百分位信息（无出生日期或无记录时为 null） */
function latestPercentile(field: WhoField, points: { ts: number; value: number }[]): number | null {
  if (!props.birthDate || points.length === 0) return null
  const last = points[points.length - 1]
  const month = ageInMonths(props.birthDate, last.ts)
  return estimatePercentile(whoPoints.value, month, field, last.value)
}

/** 图副标题：宝宝名 + 最新记录百分位（如「小糯米 · 最新 8.9kg ≈ P60」） */
function growthSubtitle(field: WhoField, points: { ts: number; value: number }[]): string {
  const p = latestPercentile(field, points)
  if (p != null && points.length > 0) {
    const unit = field === 'weight' ? 'kg' : 'cm'
    const value = `${points[points.length - 1].value.toFixed(1)}${unit}`
    return `${props.babyName} · ${t('stats.growthLatestPercentile', { value, p })}`
  }
  return t('stats.growthSub', { name: props.babyName })
}

const weightOption = computed(() =>
  growthChartOption({
    theme: {
      axisColor: axisColor.value,
      axisLineColor: axisLineColor.value,
      splitLineColor: splitLineColor.value,
    },
    whoColors: whoColors.value,
    points: weightPoints.value,
    field: 'weight',
    label: t('stats.babyWeight'),
    unit: 'kg',
    color: CHART_COLORS.feedAmount,
    xMin: growthXMin.value,
    xMax: growthXMaxTs.value,
    birthTs: birthTs.value,
    maxMonth: growthXMax.value,
    birthDate: props.birthDate,
    whoPoints: whoPoints.value,
    xLabel: tsAxisLabel,
  }),
)

const heightOption = computed(() =>
  growthChartOption({
    theme: {
      axisColor: axisColor.value,
      axisLineColor: axisLineColor.value,
      splitLineColor: splitLineColor.value,
    },
    whoColors: whoColors.value,
    points: heightPoints.value,
    field: 'length',
    label: t('stats.babyHeight'),
    unit: 'cm',
    color: CHART_COLORS.sleep,
    xMin: growthXMin.value,
    xMax: growthXMaxTs.value,
    birthTs: birthTs.value,
    maxMonth: growthXMax.value,
    birthDate: props.birthDate,
    whoPoints: whoPoints.value,
    xLabel: tsAxisLabel,
  }),
)

const hcOption = computed(() =>
  growthChartOption({
    theme: {
      axisColor: axisColor.value,
      axisLineColor: axisLineColor.value,
      splitLineColor: splitLineColor.value,
    },
    whoColors: whoColors.value,
    points: hcPoints.value,
    field: 'hc',
    label: t('stats.babyHead'),
    unit: 'cm',
    color: '#6AB0D8',
    xMin: growthXMin.value,
    xMax: growthXMaxTs.value,
    birthTs: birthTs.value,
    maxMonth: growthXMax.value,
    birthDate: props.birthDate,
    whoPoints: whoPoints.value,
    xLabel: tsAxisLabel,
  }),
)

const weightSubtitle = computed(() => growthSubtitle('weight', weightPoints.value))
const heightSubtitle = computed(() => growthSubtitle('length', heightPoints.value))
const hcSubtitle = computed(() => growthSubtitle('hc', hcPoints.value))

/** 生长结论：把最新一次测量的百分位翻译成区间文案（不做诊断） */
function conclusionFor(
  field: WhoField,
  points: { ts: number; value: number }[],
  unit: string,
  labelKey: string,
): GrowthConclusionItem | null {
  if (!props.birthDate || points.length === 0) return null
  const last = points[points.length - 1]
  const month = ageInMonths(props.birthDate, last.ts)
  const p = estimatePercentile(whoPoints.value, month, field, last.value)
  return { field, labelKey, value: last.value, unit, percentile: p, band: percentileBand(p) }
}

const conclusions = computed(() =>
  [
    conclusionFor('weight', weightPoints.value, 'kg', 'stats.babyWeight'),
    conclusionFor('length', heightPoints.value, 'cm', 'stats.babyHeight'),
    conclusionFor('hc', hcPoints.value, 'cm', 'stats.babyHead'),
  ].filter((x): x is GrowthConclusionItem => x !== null),
)

</script>

<template>
  <div class="growth-curve-charts">
    <template v-if="hasBirthDate">
      <GrowthMetricChart
        :title="t('stats.growthTitle')"
        :subtitle="weightSubtitle"
        :has-data="weightPoints.length > 0"
        :option="weightOption"
        :empty-subtitle="hasGrowthData ? t('stats.growthEmpty') : ''"
        :empty-option="emptyOption"
        @show-info="growthInfoOpen = true"
      />
      <GrowthMetricChart
        :title="t('stats.heightTitle')"
        :subtitle="heightSubtitle"
        :has-data="heightPoints.length > 0"
        :option="heightOption"
        :empty-subtitle="hasGrowthData ? t('stats.heightEmpty') : ''"
        :empty-option="emptyOption"
        @show-info="growthInfoOpen = true"
      />
      <GrowthMetricChart
        :title="t('stats.hcTitle')"
        :subtitle="hcSubtitle"
        :has-data="hcPoints.length > 0"
        :option="hcOption"
        :empty-subtitle="hasGrowthData ? t('stats.hcEmpty') : ''"
        :empty-option="emptyOption"
        @show-info="growthInfoOpen = true"
      />

      <div v-if="!hasGrowthData" class="card empty-inline">
        {{ t('stats.growthEmptyBoth') }}
      </div>

      <GrowthConclusionCard :conclusions="conclusions" />
    </template>
    <div v-else class="card empty-inline">
      {{ t('stats.growthCta', { name: babyName || t('common.baby') }) }}
    </div>

    <WhoInfoModal :show="growthInfoOpen" @close="growthInfoOpen = false" />
  </div>
</template>

<style scoped>
/* ===== 平板适配（700–1439px）：WHO 成长曲线两列 ===== */
@media (min-width: 700px) and (max-width: 1439px) {
  .growth-curve-charts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .growth-curve-charts :deep(.card + .card) {
    margin-top: 0;
  }
}

.empty-inline {
  text-align: center;
  padding: var(--space-5) var(--space-3);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  line-height: 1.6;
}

</style>
