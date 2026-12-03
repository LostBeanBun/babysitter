<script lang="ts">
import type { WhoField } from '@/constants/whoGrowth'
import type { PercentileBand } from '@/utils/growthPercentile'

export interface GrowthConclusionItem {
  field: WhoField
  labelKey: string
  value: number
  unit: string
  percentile: number
  band: PercentileBand
}
</script>

<script setup lang="ts">
/**
 * 生长结论卡：把最新一次测量的百分位翻译成可读区间文案（不做诊断）。
 * 结论数据由父级按 WHO 参考值计算后传入。
 */
import { useI18n } from 'vue-i18n'

defineProps<{
  conclusions: GrowthConclusionItem[]
}>()

const { t } = useI18n()
</script>

<template>
  <div v-if="conclusions.length" class="card growth-conclusion">
    <p class="gc-title">{{ t('stats.growthConclusionTitle') }}</p>
    <ul class="gc-list">
      <li v-for="c in conclusions" :key="c.field" class="gc-row">
        <span class="gc-label">{{ t(c.labelKey) }}</span>
        <span class="gc-value">{{ c.value.toFixed(1) }}{{ c.unit }}</span>
        <span class="gc-percentile">P{{ c.percentile }}</span>
        <span class="gc-band" :class="c.band">{{ t(`stats.bands.${c.band}`) }}</span>
      </li>
    </ul>
    <p class="gc-note">{{ t('stats.growthConclusionNote') }}</p>
  </div>
</template>

<style scoped>
.growth-conclusion {
  padding: 14px;
}

.gc-title {
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--text);
  margin-bottom: 10px;
}

.gc-list {
  display: grid;
  gap: 8px;
}

.gc-row {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  border: 1px solid var(--glass-border);
}

.gc-label {
  font-size: var(--fs-13);
  color: var(--text-secondary);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gc-value {
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.gc-percentile {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.gc-band {
  font-size: var(--fs-xs);
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--primary-soft);
  color: var(--primary-dark);
}

.gc-band.low,
.gc-band.below {
  background: var(--accent-yellow-soft);
  color: var(--accent-yellow-dark, #9a6b1f);
}

.gc-band.high,
.gc-band.above {
  background: var(--accent-blue-soft);
  color: var(--accent-blue-dark, #2f6a8f);
}

.gc-note {
  margin-top: 10px;
  font-size: var(--fs-xs);
  color: var(--text-muted);
  line-height: 1.6;
}
</style>
