<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/common/PageHeader.vue'
import CountUp from '@/components/common/CountUp.vue'
import ChartCard from '@/components/charts/ChartCard.vue'
import GrowthCurveCharts from '@/components/charts/GrowthCurveCharts.vue'
import CompareCard from '@/components/stats/CompareCard.vue'
import SummaryCard from '@/components/stats/SummaryCard.vue'
import { useBabyStore } from '@/stores/baby'
import { useFeedingStore } from '@/stores/feeding'
import { useDiaperStore } from '@/stores/diaper'
import { usePumpingStore } from '@/stores/pumping'
import { useSleepStore } from '@/stores/sleep'
import { useGrowthStore } from '@/stores/growth'
import { useSolidFoodStore } from '@/stores/solidFood'
import { useMedicationStore } from '@/stores/medication'
import { useTemperatureStore } from '@/stores/temperature'
import {
  buildDailySeries,
  aggregateRange,
  sumDays,
  compareRanges,
  earliestRecordStart,
  RANGE_PRESETS,
  type DayAggregate,
  type ComparisonResult,
  type RecordDatasets,
} from '@/services/stats'
import { MS_PER_DAY } from '@/constants'
import {
  milkTrendOption,
  sleepTrendOption,
  diaperTrendOption,
  pumpTrendOption,
  temperatureTrendOption,
  type ChartThemeColors,
} from '@/services/chartOptions'
import { formatDuration, formatPercentChange, formatAmount, startOfDay } from '@/utils/format'
import { useChartTheme } from '@/composables/useChartTheme'
import { useNow } from '@/composables/useNow'
import {
  buildCareInsights,
  buildGrowthVelocity,
  buildMonthlyReport,
  monthRange,
  type GrowthVelocityItem,
} from '@/services/monthlyReport'

const babyStore = useBabyStore()
const feedingStore = useFeedingStore()
const diaperStore = useDiaperStore()
const pumpingStore = usePumpingStore()
const sleepStore = useSleepStore()
const growthStore = useGrowthStore()
const solidFoodStore = useSolidFoodStore()
const medicationStore = useMedicationStore()
const temperatureStore = useTemperatureStore()

const { t } = useI18n()

// 图表配色跟随主题
const { axisColor, axisLineColor, splitLineColor } = useChartTheme()
const chartTheme = computed<ChartThemeColors>(() => ({
  axisColor: axisColor.value,
  axisLineColor: axisLineColor.value,
  splitLineColor: splitLineColor.value,
}))

const now = useNow()

// 时间范围选择（默认近 7 天：单看今天样本太少，趋势/对比更需要一段区间）
const rangeKey = ref('7d')
const range = computed(() => RANGE_PRESETS.find((p) => p.key === rangeKey.value)!)

// 概览 tab：汇总 / 趋势 / 对比 / 月报
const activeView = ref<'summary' | 'trend' | 'compare' | 'monthly'>('summary')

// 统计用记录数据集
const datasets = computed<RecordDatasets>(() => ({
  feedings: feedingStore.feedings,
  diapers: diaperStore.diapers,
  pumpings: pumpingStore.pumpings,
  sleeps: sleepStore.sleeps,
  solidFoods: solidFoodStore.solidFoods,
  medications: medicationStore.medications,
  temperatures: temperatureStore.temperatures,
}))

// “全部”按实际最早记录收窄（服务层 earliestRecordStart 钳制），避免从 1970 起逐日建桶导致日均失真
const allDataStart = computed<number | null>(() => {
  if (rangeKey.value !== 'all') return null
  return earliestRecordStart(datasets.value, growthStore.growths.map((g) => g.date))
})

const rangeStart = computed(() => {
  if (rangeKey.value === 'all') return allDataStart.value ?? startOfDay(now.value) - 30 * MS_PER_DAY
  return range.value.getRange(now.value)[0]
})
const rangeEnd = computed(() => {
  if (rangeKey.value === 'all') return startOfDay(now.value) + MS_PER_DAY
  return range.value.getRange(now.value)[1]
})

// 每日序列（趋势图数据）
const days = computed<DayAggregate[]>(() =>
  buildDailySeries(datasets.value, rangeStart.value, rangeEnd.value, now.value),
)

// 当前区间 vs 上一等长区间（对比）
const previousStart = computed(() => rangeStart.value - (rangeEnd.value - rangeStart.value))
const currentAgg = computed(() => sumDays(days.value))
const previousAgg = computed(() =>
  aggregateRange(datasets.value, previousStart.value, rangeStart.value, now.value),
)
const comparisons = computed<ComparisonResult[]>(() => compareRanges(currentAgg.value, previousAgg.value))

// 格式化轴标签
const xLabels = computed(() => days.value.map((d) => d.date.slice(5).replace('-', '/')))
const yFormatter = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))

// —— 趋势图配置（builder 已抽至 services/chartOptions，两端共用同一份） ——
const trendArgs = () => ({
  days: days.value,
  xLabels: xLabels.value,
  theme: chartTheme.value,
  t,
  yFormatter,
})

const milkOption = computed(() => milkTrendOption(trendArgs()))
const sleepOption = computed(() => sleepTrendOption(trendArgs()))
const diaperOption = computed(() => diaperTrendOption(trendArgs()))
const pumpOption = computed(() => pumpTrendOption(trendArgs()))
const temperatureOption = computed(() => temperatureTrendOption(trendArgs()))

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

const rangeLabel = computed(() => t(range.value.label))

// —— 成长曲线（已抽取至 GrowthCurveCharts 组件）——
const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

// —— 月报：自然月汇总 + 上月日均对比 + 照护洞察 + 成长速度 ——
const monthOffset = ref(0)
const month = computed(() => monthRange(now.value, monthOffset.value))
const monthly = computed(() =>
  buildMonthlyReport(datasets.value, growthStore.growths, month.value, now.value),
)
const careInsights = computed(() =>
  buildCareInsights(datasets.value, month.value.start, month.value.end, now.value),
)
const growthVelocity = computed(() => buildGrowthVelocity(growthStore.growths, activeBaby.value))

const monthDays = computed(() => Math.max(1, monthly.value.current.dayCount))
const isCurrentMonth = computed(() => monthOffset.value >= 0)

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
  <div class="page stats-page">
    <PageHeader />

    <!-- 时间范围 -->
    <div class="range-select-row">
      <label class="range-select-label" for="range-select">{{ t('stats.rangeLabel') }}</label>
      <select id="range-select" v-model="rangeKey" class="form-input range-select">
        <option v-for="p in RANGE_PRESETS" :key="p.key" :value="p.key">{{ t(p.label) }}</option>
      </select>
    </div>

    <!-- 页面级视图切换：总览 / 趋势 / 对比 -->
    <div class="overview-tabs page-tabs" role="tablist">
      <button
        class="overview-tab"
        :class="{ active: activeView === 'summary' }"
        role="tab"
        :aria-selected="activeView === 'summary'"
        @click="activeView = 'summary'"
      >
        {{ t('stats.tabSummary') }}
      </button>
      <button
        class="overview-tab"
        :class="{ active: activeView === 'trend' }"
        role="tab"
        :aria-selected="activeView === 'trend'"
        @click="activeView = 'trend'"
      >
        {{ t('stats.tabTrend') }}
      </button>
      <button
        class="overview-tab"
        :class="{ active: activeView === 'compare' }"
        role="tab"
        :aria-selected="activeView === 'compare'"
        @click="activeView = 'compare'"
      >
        {{ t('stats.tabCompare') }}
      </button>
      <button
        class="overview-tab"
        :class="{ active: activeView === 'monthly' }"
        role="tab"
        :aria-selected="activeView === 'monthly'"
        @click="activeView = 'monthly'"
      >
        {{ t('stats.tabMonthly') }}
      </button>
    </div>

    <!-- 总览：区间汇总 -->
    <SummaryCard
      v-if="activeView === 'summary'"
      :datasets="datasets"
      :aggregate="currentAgg"
      :range-key="rangeKey"
      :range-label="rangeLabel"
      :range-start="rangeStart"
      :range-end="rangeEnd"
      :now="now"
    />

    <!-- 趋势：趋势图 + 成长曲线 -->
    <template v-else-if="activeView === 'trend'">
      <div class="trend-grid">
        <ChartCard
          :title="t('stats.charts.milkTitle')"
          :subtitle="`${rangeLabel} · ${t('stats.charts.milkSub')}`"
          :option="milkOption"
        />
        <ChartCard :title="t('stats.charts.sleepTitle')" :subtitle="rangeLabel" :option="sleepOption" />
        <ChartCard
          :title="t('stats.charts.diaperTitle')"
          :subtitle="`${rangeLabel} · ${t('stats.charts.diaperSub')}`"
          :option="diaperOption"
        />
        <ChartCard :title="t('stats.charts.pumpTitle')" :subtitle="rangeLabel" :option="pumpOption" />
        <ChartCard
          :title="t('stats.charts.temperatureTitle')"
          :subtitle="`${rangeLabel} · ${t('stats.charts.temperatureSub')}`"
          :option="temperatureOption"
        />
      </div>

      <!-- 成长曲线 -->
      <p class="section-title">{{ t('stats.growthSection') }}</p>
      <GrowthCurveCharts
        :baby-name="activeBaby?.name ?? ''"
        :gender="activeBaby?.gender"
        :birth-date="activeBaby?.birthDate"
        :records="growthStore.growths"
      />

      <p class="note-text">{{ t('stats.noteText') }}</p>
    </template>

    <!-- 对比：与上一周期对比 -->
    <CompareCard v-else-if="activeView === 'compare'" :comparisons="comparisons" :range-label="rangeLabel" />

    <!-- 月报：自然月汇总 + 上月日均对比 + 照护洞察 + 成长速度 -->
    <div v-else class="card overview-card monthly-card">
      <div class="month-switch">
        <button
          class="month-nav"
          type="button"
          :aria-label="t('stats.monthly.prevMonth')"
          @click="monthOffset--"
        >
          ‹
        </button>
        <span class="month-label">{{ monthLabel }}</span>
        <button
          class="month-nav"
          type="button"
          :aria-label="t('stats.monthly.nextMonth')"
          :disabled="isCurrentMonth"
          @click="monthOffset++"
        >
          ›
        </button>
        <button
          v-if="!isCurrentMonth"
          class="month-back"
          type="button"
          @click="monthOffset = 0"
        >
          {{ t('stats.monthly.backToCurrent') }}
        </button>
      </div>

      <template v-if="monthly.hasData">
        <span class="overview-sub">{{ t('stats.monthly.sub', { days: monthDays }) }}</span>
        <div class="summary-grid">
          <div v-for="s in monthSummaryItems" :key="s.label" class="summary-item">
            <p class="summary-label">{{ s.label }}</p>
            <p class="summary-value"><CountUp :value="s.num" :format="s.format" /></p>
            <p class="summary-sub">{{ s.sub }}</p>
          </div>
        </div>

        <p class="section-title">{{ t('stats.monthly.compareTitle', { previous: previousMonthLabel }) }}</p>
        <ul class="month-rows">
          <li v-for="row in monthly.rows" :key="row.key" class="month-row">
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
        <ul v-if="careInsightRows.length" class="care-list">
          <li v-for="row in careInsightRows" :key="row.key" class="care-item">
            <span class="care-icon" aria-hidden="true">{{ row.icon }}</span>
            <span>{{ row.text }}</span>
          </li>
        </ul>
        <p v-else class="note-text">{{ t('stats.monthly.noInsight') }}</p>

        <template v-if="growthVelocity.length">
          <p class="section-title">{{ t('stats.monthly.growthTitle') }}</p>
          <ul class="velocity-list">
            <li v-for="v in growthVelocity" :key="v.field" class="velocity-item">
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
      <p v-else class="note-text">{{ t('stats.monthly.noData') }}</p>
    </div>
  </div>
</template>

<style scoped>
.range-select-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: var(--space-1) var(--space-1) 10px;
}

.range-select-label {
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.range-select {
  flex: 1;
  min-width: 0;
  border-radius: var(--radius);
  box-shadow: var(--shadow-xs);
}

/* ===== 平板适配（700–1439px）：趋势图两列、筛选控件收窄 ===== */
@media (min-width: 700px) and (max-width: 1439px) {
  .range-select {
    max-width: 360px;
  }

  .trend-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .trend-grid .card + .card {
    margin-top: 0;
  }
}

.overview-card {
  margin-bottom: 10px;
  padding: 14px;
}

.overview-tabs {
  display: flex;
  gap: 4px;
  background: var(--surface-2);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-pill);
  padding: var(--space-1);
  margin-bottom: 10px;
  box-shadow: var(--shadow-glass);
}

.overview-tab {
  flex: 1;
  min-width: 0; /* 允许收缩，避免长文本（如英文 tab）撑破容器 */
  min-height: 44px;
  padding: 9px var(--space-3);
  border-radius: var(--radius-pill);
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--text-secondary);
  transition: background-color var(--dur-slow) var(--spring), border-color var(--dur-slow) var(--spring), color var(--dur-slow) var(--spring),
    box-shadow var(--dur-slow) var(--spring), transform var(--dur-slow) var(--spring), opacity var(--dur-slow) var(--spring);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.overview-tab.active {
  background: var(--surface);
  color: var(--primary-dark);
  box-shadow: var(--shadow-glass);
}

.overview-sub {
  display: block;
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: 10px;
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

.note-text {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin: var(--space-3) var(--space-1) var(--space-1);
  line-height: 1.6;
}

/* —— 月报 —— */
.month-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.month-nav {
  width: 30px;
  height: 30px;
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
