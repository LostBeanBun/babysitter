<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import { useFeedingStore } from '@/stores/feeding'
import { useDiaperStore } from '@/stores/diaper'
import { usePumpingStore } from '@/stores/pumping'
import { useSleepStore } from '@/stores/sleep'
import { useMedicationStore } from '@/stores/medication'
import { useVaccinationStore } from '@/stores/vaccination'
import { useTemperatureStore } from '@/stores/temperature'
import { useActiveTimer } from '@/composables/useActiveTimer'
import { useDeleteUndo } from '@/composables/useDeleteUndo'
import { buildCarePlan } from '@/services/carePlan'
import { buildHandoffSummary, formatHandoffText } from '@/services/handoff'
import { computeTodayStats } from '@/services/todayStats'
import { dailyGuide } from '@/utils/dailyGuides'
import { dayRange, startOfDay } from '@/utils/format'
import { MS_PER_HOUR } from '@/constants'
import { dstEnabled } from '@/composables/useDst'
import { loadReminders } from '@/utils/reminderScheduler'
import HandoffModal from '@/components/dashboard/HandoffModal.vue'
import CarePlanRows from '@/components/dashboard/CarePlanRows.vue'
import type { RecordKind } from '@/types'

const props = defineProps<{ now: number }>()
const emit = defineEmits<{
  add: [kind: RecordKind]
}>()

const { t } = useI18n()
const babyStore = useBabyStore()
const feedingStore = useFeedingStore()
const diaperStore = useDiaperStore()
const pumpingStore = usePumpingStore()
const sleepStore = useSleepStore()
const medicationStore = useMedicationStore()
const vaccinationStore = useVaccinationStore()
const temperatureStore = useTemperatureStore()
const activeTimer = useActiveTimer()
const { isPending } = useDeleteUndo()

function keep<T extends { id?: number }>(items: T[], kind: string): T[] {
  return items.filter((x) => !isPending({ kind, id: x.id! }))
}

const feedings = computed(() => keep(feedingStore.feedings, 'feeding'))
const diapers = computed(() => keep(diaperStore.diapers, 'diaper'))
const pumpings = computed(() => keep(pumpingStore.pumpings, 'pumping'))
const sleeps = computed(() => keep(sleepStore.sleeps, 'sleep'))
const medications = computed(() => keep(medicationStore.medications, 'medication'))
const vaccinations = computed(() => keep(vaccinationStore.vaccinations, 'vaccination'))
const temperatures = computed(() => keep(temperatureStore.temperatures, 'temperature'))

const todayStart = computed(() => startOfDay(props.now))
/** 当日结束（不含）：次日 0 点 */
const todayEnd = computed(() => dayRange(todayStart.value, dstEnabled.value)[1])

/** 今日汇总：奶量 / 喂养次数 / 吸奶 / 母乳库存 / 睡眠 / 尿布（按当日边界裁剪） */
const stats = computed(() =>
  computeTodayStats({
    feedings: feedings.value.filter(
      (f) => f.startTime >= todayStart.value && f.startTime < todayEnd.value,
    ),
    diapers: diapers.value.filter(
      (d) => d.time >= todayStart.value && d.time < todayEnd.value,
    ),
    pumpings: pumpings.value.filter(
      (p) => p.startTime >= todayStart.value && p.startTime < todayEnd.value,
    ),
    // 跨天 / 进行中的睡眠：只要与今日有重叠就纳入，具体时长由 computeTodayStats 裁剪
    sleeps: sleeps.value.filter(
      (s) =>
        (s.endTime ?? props.now) >= todayStart.value && s.startTime < todayEnd.value,
    ),
    todayStart: todayStart.value,
    todayEnd: todayEnd.value,
    now: props.now,
  }),
)

/** 按月龄的每日参考（无出生日期时为 null） */
const guide = computed(() => dailyGuide(babyStore.activeBaby ?? undefined))

const activeFeedingStart = computed(() => {
  const active = activeTimer.getByKind('feeding')
  if (!active) return undefined
  return feedings.value.find((f) => f.id === active.recordId)?.startTime ?? active.startTime
})
const activeSleepStart = computed(() => {
  const active = activeTimer.getByKind('sleep')
  if (!active) return undefined
  return sleeps.value.find((s) => s.id === active.recordId)?.startTime ?? active.startTime
})

const plan = computed(() =>
  buildCarePlan({
    baby: babyStore.activeBaby ?? undefined,
    now: props.now,
    feedings: feedings.value,
    diapers: diapers.value,
    sleeps: sleeps.value,
    medications: medications.value,
    vaccinations: vaccinations.value,
    activeFeedingStart: activeFeedingStart.value,
    activeSleepStart: activeSleepStart.value,
    diaperIntervalMs: loadReminders(babyStore.activeBaby?.id ?? null).diaper.intervalHours * MS_PER_HOUR,
  }),
)

const handoffOpen = ref(false)
const handoffSummary = computed(() =>
  buildHandoffSummary({
    baby: babyStore.activeBaby ?? undefined,
    now: props.now,
    feedings: feedings.value,
    diapers: diapers.value,
    pumpings: pumpings.value,
    sleeps: sleeps.value,
    medications: medications.value,
    vaccinations: vaccinations.value,
    temperatures: temperatures.value,
    activeFeedingStart: activeFeedingStart.value,
    activeSleepStart: activeSleepStart.value,
  }),
)
const handoffText = computed(() =>
  formatHandoffText(
    handoffSummary.value,
    (key, params) => t(key, params ?? {}),
    babyStore.activeBaby?.name ?? t('common.baby'),
  ),
)

/** 照护卡只展示喂养 / 睡眠 / 尿布，三者都为空时给出空态提示 */
const hasCareRecords = computed(
  () => feedings.value.length + sleeps.value.length + diapers.value.length > 0,
)
</script>

<template>
  <section class="care-card" aria-labelledby="care-title">
    <div class="care-head">
      <div class="care-heading">
        <h3 id="care-title" class="care-title">{{ t('care.title') }}</h3>
        <p class="care-sub">{{ t('care.subtitle') }}</p>
      </div>
      <button type="button" class="care-handoff" @click="handoffOpen = true">
        <span aria-hidden="true">📋</span>
        {{ t('care.handoff') }}
      </button>
    </div>

    <CarePlanRows :plan="plan" :stats="stats" :guide="guide" :now="now" @add="emit('add', $event)" />

    <p v-if="!hasCareRecords" class="care-empty">{{ t('care.empty') }}</p>

    <HandoffModal :show="handoffOpen" :text="handoffText" @close="handoffOpen = false" />
  </section>
</template>

<style scoped>
.care-card {
  margin-top: 10px;
  padding: 14px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  box-shadow: var(--shadow-glass);
}

.care-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.care-heading {
  min-width: 0;
}

.care-title {
  margin: 0;
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.01em;
}

.care-sub {
  margin: 3px 0 0;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.care-handoff {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--primary-soft);
  color: var(--primary-dark);
  font: inherit;
  font-size: var(--fs-xs);
  font-weight: 600;
  cursor: pointer;
  transition:
    background var(--dur-base) ease,
    transform var(--dur-enter) var(--spring);
}

.care-handoff:active {
  transform: scale(var(--tap-scale));
}

.care-empty {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--glass-border);
  color: var(--text-muted);
  font-size: var(--fs-xs);
  line-height: 1.5;
}

@media (hover: hover) {
  .care-handoff:hover {
    background: var(--primary-glow);
  }
}

@media (prefers-reduced-motion: reduce) {
  .care-handoff {
    transition: none;
  }

  .care-handoff:active {
    transform: none;
  }
}
</style>
