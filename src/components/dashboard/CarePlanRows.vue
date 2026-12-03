<script setup lang="ts">
/**
 * 照护卡三行：喂养 / 睡眠 / 尿布。数值与提示文案由计划、今日统计与月龄参考推导，
 * 只负责展示与点击回填记录类型。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CareRow from '@/components/dashboard/CareRow.vue'
import type { CarePlan } from '@/services/carePlan'
import type { TodayStats } from '@/services/todayStats'
import type { DailyGuide } from '@/utils/dailyGuides'
import { formatAmount, formatClock, formatDate, formatDuration, startOfDay } from '@/utils/format'
import { MS_PER_DAY } from '@/constants'
import type { RecordKind } from '@/types'

const props = defineProps<{
  plan: CarePlan
  stats: TodayStats
  /** 按月龄的每日参考（无出生日期时为 null） */
  guide: DailyGuide | null
  now: number
}>()

const emit = defineEmits<{ add: [kind: RecordKind] }>()

const { t } = useI18n()

function timeLabel(ts: number): string {
  const today = startOfDay(props.now)
  if (ts >= today) return formatClock(ts)
  if (ts >= today - MS_PER_DAY) return t('care.yesterday', { time: formatClock(ts) })
  return `${formatDate(ts).slice(5)} ${formatClock(ts)}`
}

/** 距上次喂养结束（或开始）已过去多久 */
const feedValue = computed(() => {
  const f = props.plan.feeding
  if (f.activeSince != null) {
    return t('care.feedActive', {
      duration: formatDuration(Math.max(0, props.now - f.activeSince)),
    })
  }
  if (f.lastAt == null) return t('care.feedEmpty')
  return `${formatDuration(Math.max(0, props.now - f.lastAt))}${t('common.ago')}`
})

/** 今日喂养汇总 + 上次喂养时间 */
const feedHint = computed(() => {
  const parts = [
    t('care.todayMilk', {
      amount: formatAmount(props.stats.totalMilk),
      count: props.stats.feedCount,
    }),
  ]
  if (props.plan.feeding.lastAt != null) {
    parts.push(t('care.lastAt', { time: timeLabel(props.plan.feeding.lastAt) }))
  }
  return parts.join(' · ')
})

/** 吸奶次数 / 母乳库存 + 月龄奶量参考 */
const feedMeta = computed(() => {
  const parts = [
    t('care.feedMeta', {
      count: props.stats.pumpCount,
      stock: formatAmount(props.stats.breastStock),
    }),
  ]
  if (props.guide) parts.push(t('care.dailyGuide', { guide: props.guide.milk }))
  return parts.join(' · ')
})

const sleepValue = computed(() => {
  const s = props.plan.sleep
  if (s.activeSince != null) {
    return t('care.sleeping', {
      duration: formatDuration(Math.max(0, props.now - s.activeSince)),
    })
  }
  if (s.awakeMs == null) return t('care.sleepEmpty')
  return t('care.awake', { duration: formatDuration(s.awakeMs) })
})

/** 今日睡眠总时长 + 上次睡眠结束时间 */
const sleepHint = computed(() => {
  const parts = [t('care.todaySleep', { duration: formatDuration(props.stats.sleepMs) })]
  if (props.plan.sleep.lastEndAt != null) {
    parts.push(t('care.lastAt', { time: timeLabel(props.plan.sleep.lastEndAt) }))
  }
  return parts.join(' · ')
})

/** 清醒窗口参考 + 月龄睡眠参考 */
const sleepMeta = computed(() => {
  const s = props.plan.sleep
  const parts: string[] = []
  if (s.activeSince != null) {
    parts.push(t('care.sleepingHint'))
  } else if (s.awakeMs != null) {
    parts.push(
      t('care.awakeHint', {
        range: `${formatDuration(s.wakeMinMs)}–${formatDuration(s.wakeMaxMs)}`,
      }),
    )
  }
  if (props.guide) parts.push(t('care.dailyGuide', { guide: props.guide.sleep }))
  return parts.join(' · ')
})

/** 距上次换尿布已过去多久 */
const diaperValue = computed(() => {
  const lastAt = props.plan.diaper.lastAt
  if (lastAt == null) return t('care.diaperEmpty')
  return `${formatDuration(Math.max(0, props.now - lastAt))}${t('common.ago')}`
})

/** 今日换尿布次数 + 上次时间 */
const diaperHint = computed(() => {
  const parts = [t('care.todayDiaper', { count: props.stats.diaperCount })]
  if (props.plan.diaper.lastAt != null) {
    parts.push(t('care.lastAt', { time: timeLabel(props.plan.diaper.lastAt) }))
  }
  return parts.join(' · ')
})

const diaperMeta = computed(() =>
  props.guide ? t('care.dailyGuide', { guide: props.guide.diaper }) : '',
)
</script>

<template>
  <div class="care-list">
    <CareRow
      icon="🍼"
      tone="feed"
      :label="t('care.feeding')"
      :value="feedValue"
      :hint="feedHint"
      :meta="feedMeta"
      :live="plan.feeding.activeSince != null"
      :attention="plan.feeding.overdue && plan.feeding.activeSince == null"
      @select="emit('add', 'feeding')"
    />
    <CareRow
      icon="😴"
      tone="sleep"
      :label="t('care.sleep')"
      :value="sleepValue"
      :hint="sleepHint"
      :meta="sleepMeta || undefined"
      :live="plan.sleep.activeSince != null"
      :attention="plan.sleep.overAwake && plan.sleep.activeSince == null"
      @select="emit('add', 'sleep')"
    />
    <CareRow
      icon="🧷"
      tone="diaper"
      :label="t('care.diaper')"
      :value="diaperValue"
      :hint="diaperHint"
      :meta="diaperMeta || undefined"
      :attention="plan.diaper.overdue && plan.diaper.lastAt != null"
      @select="emit('add', 'diaper')"
    />
  </div>
</template>

<style scoped>
.care-list {
  display: flex;
  flex-direction: column;
}
</style>
