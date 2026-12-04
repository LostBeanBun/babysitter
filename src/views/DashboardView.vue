<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import PageHeader from '@/components/common/PageHeader.vue'
import OnboardingModal from '@/components/dashboard/OnboardingModal.vue'
import TodayOverview from '@/components/dashboard/TodayOverview.vue'
import CarePlanCard from '@/components/dashboard/CarePlanCard.vue'
import SleepFeedModal from '@/components/dashboard/SleepFeedModal.vue'
import AnomalyCard from '@/components/dashboard/AnomalyCard.vue'
import QuickActions from '@/components/dashboard/QuickActions.vue'
import RecordFormModal from '@/components/common/RecordFormModal.vue'
import { useRecordModal } from '@/composables/useRecordModal'
import { useNow } from '@/composables/useNow'
import { KIND_COLORS } from '@/services/timeline'
import type { TimelineEntry } from '@/services/timeline'
import type { Vaccination } from '@/types'
import { useVaccinationStore } from '@/stores/vaccination'
import { formatDate } from '@/utils/format'

const babyStore = useBabyStore()
const vaccinationStore = useVaccinationStore()

const { t } = useI18n()

const now = useNow()
// 无宝宝时显示引导
const hasBaby = computed(() => babyStore.babies.length > 0)

const onboardingOpen = ref(false)

const { modalState, openAdd, onEdit, onStartRecord, onSaved, onCancelled } = useRecordModal()

// —— 奶睡一键（组合记录喂养 + 睡眠）——
const sleepFeedOpen = ref(false)

function openSleepFeed() {
  sleepFeedOpen.value = true
}

/** 点击疫苗提醒：打开对应计划记录编辑；记录已被删除时回退为新增 */
function onEditVaccination(v: Vaccination) {
  const current = vaccinationStore.vaccinations.find((x) => x.id === v.id)
  if (!current) {
    openAdd('vaccination')
    return
  }
  const entry: TimelineEntry = {
    id: current.id!,
    kind: 'vaccination',
    time: current.date,
    icon: '💉',
    color: current.status === 'done' ? '#6AB0D8' : '#D8A45A',
    kindColor: KIND_COLORS.vaccination,
    title: current.name,
    detail: current.dose ?? '',
    timeLabel: formatDate(current.date),
    raw: current,
  }
  onEdit(entry)
}
</script>

<template>
  <div class="page dashboard">
    <PageHeader />

    <!-- 首次使用引导 -->
    <div v-if="!hasBaby" class="welcome">
      <div class="welcome-icon">👶</div>
      <h2 class="welcome-title">{{ t('dashboard.welcomeTitle') }}</h2>
      <p class="welcome-text">{{ t('dashboard.welcomeText1') }}<br />{{ t('dashboard.welcomeText2') }}</p>
      <button class="btn btn-primary btn-lg welcome-btn" @click="onboardingOpen = true">{{ t('dashboard.startBtn') }}</button>
      <button class="btn btn-outline welcome-btn" @click="$router.push('/settings')">
        {{ t('dashboard.importHint') }}
      </button>
    </div>

    <template v-else>
      <!-- 今日概览（提醒条） -->
      <TodayOverview :now="now" @edit="onEditVaccination" @add="openAdd" />

      <!-- 今日照护卡：今日汇总 + 下一步参考 + 交接摘要 -->
      <CarePlanCard :now="now" @add="openAdd" />

      <!-- 值得留意：近 3 天 vs 前 7 天的记录变化与体温提示（无异常时隐藏） -->
      <AnomalyCard :now="now" />

      <!-- 快捷记录 -->
      <p class="section-title">{{ t('dashboard.quickRecord') }}</p>
      <QuickActions @add="openAdd" @sleep-feed="openSleepFeed" />

      <!-- 记录弹窗 -->
      <RecordFormModal
        :state="modalState"
        @close="modalState = null"
        @saved="onSaved"
        @cancelled="onCancelled"
        @start-record="onStartRecord"
      />
    </template>

    <!-- 奶睡组合弹窗 -->
    <SleepFeedModal :show="sleepFeedOpen" @close="sleepFeedOpen = false" />

    <!-- 首次引导添加宝宝弹窗 -->
    <OnboardingModal :show="onboardingOpen" @close="onboardingOpen = false" />

  </div>
</template>

<style scoped>
.welcome {
  text-align: center;
  padding: 48px var(--space-6) var(--space-6);
}

.welcome-icon {
  font-size: var(--fs-display);
  margin-bottom: var(--space-3);
}

.welcome-title {
  font-size: var(--fs-xl);
  font-weight: 700;
  color: var(--text);
  margin-bottom: var(--space-2);
}

.welcome-text {
  font-size: var(--fs-14);
  color: var(--text-secondary);
  line-height: 1.7;
  margin-bottom: 22px;
}

.welcome-btn {
  min-width: 220px;
  margin-bottom: 10px;
}

.welcome-btn + .welcome-btn {
  margin-left: var(--space-3);
}

.form-actions {
  display: flex;
  gap: 10px;
}

.form-actions .btn {
  flex: 1;
}

/* 小屏下统计卡单列展示：双列时图标占位过大、数值与说明文字被挤压换行 */
@media (max-width: 520px) {
  .welcome {
    padding: 32px var(--space-3) var(--space-5);
  }

  .welcome-btn {
    min-width: 0;
    width: 100%;
    max-width: 260px;
  }
}

</style>
