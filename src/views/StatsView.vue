<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/common/PageHeader.vue'
import CompareCard from '@/components/stats/CompareCard.vue'
import SummaryCard from '@/components/stats/SummaryCard.vue'
import TrendCard from '@/components/stats/TrendCard.vue'
import MonthlyCard from '@/components/stats/MonthlyCard.vue'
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
  shiftDays,
  RANGE_PRESETS,
  type DayAggregate,
  type ComparisonResult,
  type RecordDatasets,
} from '@/services/stats'
import { dayRange, startOfDay } from '@/utils/format'
import { useNow } from '@/composables/useNow'
import { dstEnabled } from '@/composables/useDst'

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
  if (rangeKey.value === 'all') return allDataStart.value ?? shiftDays(startOfDay(now.value), -30, dstEnabled.value)
  return range.value.getRange(now.value, dstEnabled.value)[0]
})
const rangeEnd = computed(() => {
  if (rangeKey.value === 'all') return dayRange(startOfDay(now.value), dstEnabled.value)[1]
  return range.value.getRange(now.value, dstEnabled.value)[1]
})

// 每日序列（趋势图数据）
const days = computed<DayAggregate[]>(() =>
  buildDailySeries(datasets.value, rangeStart.value, rangeEnd.value, now.value, dstEnabled.value),
)

// 当前区间 vs 上一等长区间（对比）
const previousStart = computed(() =>
  dstEnabled.value && days.value.length > 0
    ? shiftDays(rangeStart.value, -days.value.length, true)
    : rangeStart.value - (rangeEnd.value - rangeStart.value),
)
const currentAgg = computed(() => sumDays(days.value))
const previousAgg = computed(() =>
  aggregateRange(datasets.value, previousStart.value, rangeStart.value, now.value, dstEnabled.value),
)
const comparisons = computed<ComparisonResult[]>(() => compareRanges(currentAgg.value, previousAgg.value))

const rangeLabel = computed(() => t(range.value.label))

// 月报偏移：0 = 本月，-1 = 上月（切换 tab 后保留）
const monthOffset = ref(0)

// —— 成长曲线（已抽取至 GrowthCurveCharts 组件）——
const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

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
    <TrendCard
      v-else-if="activeView === 'trend'"
      :days="days"
      :range-label="rangeLabel"
      :baby-name="activeBaby?.name ?? ''"
      :gender="activeBaby?.gender"
      :birth-date="activeBaby?.birthDate"
      :records="growthStore.growths"
    />

    <!-- 对比：与上一周期对比 -->
    <CompareCard v-else-if="activeView === 'compare'" :comparisons="comparisons" :range-label="rangeLabel" />

    <!-- 月报：自然月汇总 + 上月日均对比 + 照护洞察 + 成长速度 -->
    <MonthlyCard
      v-else
      v-model:month-offset="monthOffset"
      :datasets="datasets"
      :growths="growthStore.growths"
      :active-baby="activeBaby"
      :now="now"
    />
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

/* ===== 平板适配（700–1439px）：筛选控件收窄 ===== */
@media (min-width: 700px) and (max-width: 1439px) {
  .range-select {
    max-width: 360px;
  }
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
  transition: var(--transition-interactive);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.overview-tab.active {
  background: var(--surface);
  color: var(--primary-dark);
  box-shadow: var(--shadow-glass);
}
</style>
