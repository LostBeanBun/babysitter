<script setup lang="ts">
/**
 * 单个成长指标卡：有记录时渲染曲线图，缺该指标但其它指标有数据时渲染空态卡片。
 * WHO 参考曲线说明按钮只发出 show-info，弹窗由父级统一持有。
 */
import { useI18n } from 'vue-i18n'
import type { EChartsOption } from 'echarts'
import ChartCard from '@/components/charts/ChartCard.vue'

defineProps<{
  title: string
  /** 有记录时的副标题：宝宝名 + 最新测量与百分位 */
  subtitle: string
  /** 该指标是否有记录 */
  hasData: boolean
  option: EChartsOption
  /** 该指标无记录但其它指标有数据时的副标题；为空表示三个指标都没有数据，由父级渲染整块空态 */
  emptySubtitle?: string
  /** 空态卡片使用的图表配置 */
  emptyOption: EChartsOption
}>()

const emit = defineEmits<{ 'show-info': [] }>()

const { t } = useI18n()
</script>

<template>
  <ChartCard v-if="hasData" :title="title" :subtitle="subtitle" :option="option">
    <template #title-action>
      <button class="growth-info-btn" :aria-label="t('stats.whoInfoTitle')" @click="emit('show-info')">?</button>
    </template>
  </ChartCard>
  <ChartCard v-else-if="emptySubtitle" :title="title" :subtitle="emptySubtitle" :option="emptyOption" />
</template>

<style scoped>
.growth-info-btn {
  flex-shrink: 0;
  min-height: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--glass-border);
  background: var(--surface-2);
  color: var(--text-secondary);
  font-size: var(--fs-13);
  font-weight: 700;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background var(--dur-slow) var(--spring),
    color var(--dur-base) var(--ease-out),
    border-color var(--dur-base) var(--ease-out);
}

.growth-info-btn:hover {
  background: var(--primary-soft);
  color: var(--primary);
  border-color: var(--primary);
}
</style>
