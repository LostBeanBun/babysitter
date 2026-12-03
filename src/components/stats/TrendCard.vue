<script setup lang="ts">
/**
 * 统计页「趋势」卡片：5 张趋势图、成长曲线与数据说明。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChartCard from '@/components/charts/ChartCard.vue'
import GrowthCurveCharts from '@/components/charts/GrowthCurveCharts.vue'
import { useChartTheme } from '@/composables/useChartTheme'
import {
  milkTrendOption,
  sleepTrendOption,
  diaperTrendOption,
  pumpTrendOption,
  temperatureTrendOption,
  type ChartThemeColors,
} from '@/services/chartOptions'
import type { DayAggregate } from '@/services/stats'
import type { BabyGender, GrowthRecord } from '@/types'

const props = defineProps<{
  days: DayAggregate[]
  rangeLabel: string
  babyName: string
  gender?: BabyGender
  birthDate?: string
  records: GrowthRecord[]
}>()

const { t } = useI18n()

const { axisColor, axisLineColor, splitLineColor } = useChartTheme()
const chartTheme = computed<ChartThemeColors>(() => ({
  axisColor: axisColor.value,
  axisLineColor: axisLineColor.value,
  splitLineColor: splitLineColor.value,
}))

const xLabels = computed(() => props.days.map((d) => d.date.slice(5).replace('-', '/')))
const yFormatter = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))

const trendArgs = computed(() => ({
  days: props.days,
  xLabels: xLabels.value,
  theme: chartTheme.value,
  t,
  yFormatter,
}))

const milkOption = computed(() => milkTrendOption(trendArgs.value))
const sleepOption = computed(() => sleepTrendOption(trendArgs.value))
const diaperOption = computed(() => diaperTrendOption(trendArgs.value))
const pumpOption = computed(() => pumpTrendOption(trendArgs.value))
const temperatureOption = computed(() => temperatureTrendOption(trendArgs.value))
</script>

<template>
  <div>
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
      :baby-name="babyName"
      :gender="gender"
      :birth-date="birthDate"
      :records="records"
    />

    <p class="note-text">{{ t('stats.noteText') }}</p>
  </div>
</template>

<style scoped>
/* ===== 平板适配（700–1439px）：趋势图两列 ===== */
@media (min-width: 700px) and (max-width: 1439px) {
  .trend-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .trend-grid .card + .card {
    margin-top: 0;
  }
}

.note-text {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin: var(--space-3) var(--space-1) var(--space-1);
  line-height: 1.6;
}
</style>
