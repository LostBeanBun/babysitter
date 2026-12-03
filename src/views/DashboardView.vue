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
import RecordFormModal from '@/components/common/RecordFormModal.vue'
import { useRecordModal } from '@/composables/useRecordModal'
import { KIND_META } from '@/constants'
import { useNow } from '@/composables/useNow'
import { KIND_COLORS } from '@/services/timeline'
import type { TimelineEntry } from '@/services/timeline'
import type { RecordKind, Vaccination } from '@/types'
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

/** 快捷记录按钮（固定顺序；喂养 / 睡眠 / 换尿布已并入今日照护，不再重复展示） */
const QUICK_KINDS: RecordKind[] = [
  'pumping',
  'growth',
  'solidFood',
  'medication',
  'vaccination',
  'temperature',
  'milestone',
]

/** 样式类名与记录类型名有一处出入（pump） */
function quickCss(kind: RecordKind): string {
  if (kind === 'pumping') return 'pump'
  return kind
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
      <div class="quick-actions">
        <button v-for="k in QUICK_KINDS" :key="k" class="quick-btn" :class="quickCss(k)" @click="openAdd(k)">
          <span class="quick-icon">{{ KIND_META[k].icon }}</span>
          <span class="quick-label">{{ t(KIND_META[k].labelKey) }}</span>
        </button>
      </div>

      <!-- 奶睡一键（与快捷记录同组） -->
      <button class="btn btn-outline sleep-feed-btn" @click="openSleepFeed">
        <span class="sf-btn-icon">🍼😴</span>
        <span>{{ t('dashboard.sleepFeedButton') }}</span>
      </button>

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

.sleep-feed-btn {
  width: 100%;
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px;
  font-weight: 700;
}

.sf-btn-icon {
  font-size: var(--fs-18);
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

.quick-actions {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}

/* 小屏下快捷按钮 3×3 网格：按钮更大、触控友好、英文长标签完整显示 */
@media (max-width: 520px) {
  .quick-actions {
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
}

/* PC/平板：快捷按钮限宽居中避免拉伸 */
@media (min-width: 900px) {
  .quick-actions {
    margin: 0 auto;
  }
}

.quick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0; /* 允许 grid track 收缩，避免长标签撑破容器 */
  padding: 10px 6px;
  border-radius: var(--radius-lg);
  border: 1px solid transparent;
  background: transparent;
  transition:
    transform var(--dur-slow) var(--spring),
    background var(--dur-base) var(--ease-out),
    border-color var(--dur-base) var(--ease-out);
}

.quick-btn:active {
  transform: scale(var(--tap-scale));
  background: var(--surface-2);
}

.quick-icon {
  width: 42px;
  height: 42px;
  border-radius: var(--radius);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-xl);
  flex-shrink: 0;
  line-height: 1;
  box-shadow: inset 0 0 0 1px var(--glass-inset), var(--shadow-glass);
  transition: transform var(--dur-slow) var(--spring);
}

.quick-btn:active .quick-icon {
  transform: scale(var(--tap-scale));
}

/* 每种记录类型的图标专属渐变色（浅色容器 + 主题色），暗色下整体降亮 */
.quick-btn.pump .quick-icon {
  background: linear-gradient(135deg, rgba(255, 45, 85, 0.26), rgba(255, 45, 85, 0.14));
}

.quick-btn.growth .quick-icon {
  background: linear-gradient(135deg, rgba(52, 199, 89, 0.26), rgba(52, 199, 89, 0.14));
}

.quick-btn.solidFood .quick-icon {
  background: linear-gradient(135deg, rgba(255, 149, 0, 0.28), rgba(255, 149, 0, 0.16));
}

.quick-btn.medication .quick-icon {
  background: linear-gradient(135deg, rgba(255, 45, 85, 0.22), rgba(175, 82, 222, 0.16));
}

.quick-btn.vaccination .quick-icon {
  background: linear-gradient(135deg, rgba(0, 122, 255, 0.24), rgba(52, 199, 89, 0.14));
}

.quick-btn.temperature .quick-icon {
  background: linear-gradient(135deg, rgba(255, 149, 0, 0.26), rgba(255, 59, 48, 0.14));
}

.quick-btn.milestone .quick-icon {
  background: linear-gradient(135deg, rgba(255, 149, 0, 0.24), rgba(255, 214, 10, 0.16));
}

.quick-label {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--text-secondary);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
