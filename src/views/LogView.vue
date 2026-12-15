<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useFeedingStore } from '@/stores/feeding'
import { useDiaperStore } from '@/stores/diaper'
import { usePumpingStore } from '@/stores/pumping'
import { useSleepStore } from '@/stores/sleep'
import { useGrowthStore } from '@/stores/growth'
import { useSolidFoodStore } from '@/stores/solidFood'
import { useMedicationStore } from '@/stores/medication'
import { useVaccinationStore } from '@/stores/vaccination'
import { useTemperatureStore } from '@/stores/temperature'
import { useMilestoneStore } from '@/stores/milestone'
import PageHeader from '@/components/common/PageHeader.vue'
import TimelineList from '@/components/timeline/TimelineList.vue'
import LogFilterBar from '@/components/log/LogFilterBar.vue'
import RecordDeleteModal from '@/components/log/RecordDeleteModal.vue'
import RecordFormModal from '@/components/common/RecordFormModal.vue'
import { buildTimelineEntries, filterTimelineEntries } from '@/services/timeline'
import { useRecordModal } from '@/composables/useRecordModal'
import { useDeleteUndo } from '@/composables/useDeleteUndo'
import { KIND_META, RECORD_KINDS } from '@/constants'
import { dayRange } from '@/utils/format'
import { dstEnabled } from '@/composables/useDst'
import type { RecordKind } from '@/types'
import type { TimelineEntry } from '@/services/timeline'

const feedingStore = useFeedingStore()
const diaperStore = useDiaperStore()
const pumpingStore = usePumpingStore()
const sleepStore = useSleepStore()
const growthStore = useGrowthStore()
const solidFoodStore = useSolidFoodStore()
const medicationStore = useMedicationStore()
const vaccinationStore = useVaccinationStore()
const temperatureStore = useTemperatureStore()
const milestoneStore = useMilestoneStore()

/** 任一记录表首次查询未返回 → 展示骨架，避免首帧"暂无记录"闪烁（对齐 React 侧） */
const logLoading = computed(() =>
  [
    feedingStore.loading,
    diaperStore.loading,
    pumpingStore.loading,
    sleepStore.loading,
    growthStore.loading,
    solidFoodStore.loading,
    medicationStore.loading,
    vaccinationStore.loading,
    temperatureStore.loading,
    milestoneStore.loading,
  ].some(Boolean),
)

const { t } = useI18n()

// 类型筛选
const filter = ref<RecordKind | 'all'>('all')

/** 按日期筛选：null=全部，否则为单日 0 点时间戳 */
const dateFilter = ref<number | null>(null)
/** 关键词搜索：匹配标题 / 详情 / 备注，与类型、日期筛选叠加 */
const query = ref('')
const searchActive = computed(() => query.value.trim().length > 0)
/** 选中日的 [0 点, 次日 0 点) 区间：整表筛选只做区间比较，不再逐条 startOfDay */
const dateRange = computed(() => (dateFilter.value ? dayRange(dateFilter.value, dstEnabled.value) : null))

/** 删除撤销：过滤待删除记录 */
const { isPending } = useDeleteUndo()
const route = useRoute()
const router = useRouter()

const {
  modalState,
  confirmDelete,
  openAdd,
  onEdit,
  onDelete,
  onStartRecord,
  onSaved,
  onCancelled,
  confirmDeleteAction,
} = useRecordModal()

/** 列表高亮：跟随当前编辑/删除的记录，关闭对应弹窗 1s 后取消 */
const selectedKey = ref<string | null>(null)
let selectedTimer: ReturnType<typeof setTimeout> | undefined

// 编辑弹窗（modalState.editing）与删除确认（confirmDelete）本就保存着当前条目，
// 高亮直接由它们派生：打开即切换，「记录对应的弹窗」全部关闭 1s 后取消
watch(
  (): [{ kind: RecordKind; editing?: TimelineEntry } | null, TimelineEntry | null] => [
    modalState.value,
    confirmDelete.value,
  ],
  ([state, pendingDelete]) => {
    const entry = state?.editing ?? pendingDelete
    if (entry) {
      clearTimeout(selectedTimer)
      selectedKey.value = entry.kind + '-' + entry.id
      return
    }
    // 新增记录等其它弹窗开着时不清除：取消只发生在关闭记录对应弹窗之后
    if (state || pendingDelete) return
    clearTimeout(selectedTimer)
    selectedTimer = setTimeout(() => {
      selectedKey.value = null
    }, 1000)
  },
)
onUnmounted(() => clearTimeout(selectedTimer))

function keep<T extends { id?: number }>(items: T[], kind: RecordKind): T[] {
  return items.filter((x) => !isPending({ kind, id: x.id! }))
}

/** 类型筛选 + 日期筛选 + 待删除过滤 */
function filtered<T extends { id?: number }>(kind: RecordKind, items: T[], timeOf: (x: T) => number): T[] {
  if (filter.value !== 'all' && filter.value !== kind) return []
  // 区间在循环外取一次，逐条只做两次数值比较（避免每条都读一次 computed）
  const range = dateRange.value
  const matched = range
    ? items.filter((x) => {
        const ts = timeOf(x)
        return ts >= range[0] && ts < range[1]
      })
    : items
  return keep(matched, kind)
}

const entries = computed(() =>
  filterTimelineEntries(
    buildTimelineEntries({
      feedings: filtered('feeding', feedingStore.feedings, (f) => f.startTime),
      diapers: filtered('diaper', diaperStore.diapers, (d) => d.time),
      pumpings: filtered('pumping', pumpingStore.pumpings, (p) => p.startTime),
      sleeps: filtered('sleep', sleepStore.sleeps, (s) => s.startTime),
      growths: filtered('growth', growthStore.growths, (g) => g.date),
      solidFoods: filtered('solidFood', solidFoodStore.solidFoods, (sf) => sf.time),
      medications: filtered('medication', medicationStore.medications, (m) => m.time),
      // 「全部」只展示实际接种记录（done）；疫苗筛选中额外列出「待接种」计划，可逐条修改
      vaccinations: filtered(
        'vaccination',
        filter.value === 'vaccination'
          ? vaccinationStore.vaccinations
          : vaccinationStore.vaccinations.filter((v) => v.status === 'done'),
        (v) => v.date,
      ),
      temperatures: filtered('temperature', temperatureStore.temperatures, (tmp) => tmp.time),
      milestones: filtered('milestone', milestoneStore.milestones, (ms) => ms.time),
    }),
    query.value,
  ),
)

// 悬浮球导航过来时自动打开对应表单
let lastTimerKind = ''
watch(
  () => route.query.timer,
  (timerKind) => {
    if (timerKind && typeof timerKind === 'string' && timerKind !== lastTimerKind) {
      lastTimerKind = timerKind
      openAdd(timerKind as RecordKind)
      router.replace({ path: '/log' })
    }
  },
  { immediate: true },
)

// 从疫苗提醒条「全部」入口进入时预设筛选（=疫苗列表，可逐条修改计划）
watch(
  () => route.query.filter,
  (kind) => {
    if (typeof kind === 'string' && RECORD_KINDS.includes(kind as RecordKind)) {
      filter.value = kind as RecordKind
      router.replace({ path: '/log' })
    }
  },
  { immediate: true },
)

const currentFilterLabel = computed(() =>
  filter.value === 'all' ? t('log.filters.all') : t(KIND_META[filter.value].labelKey),
)
</script>

<template>
  <div class="page log-page">
    <PageHeader />

    <LogFilterBar v-model:filter="filter" v-model:date-filter="dateFilter" v-model:query="query" />

    <div class="card">
      <div v-if="logLoading" class="log-skeleton" aria-hidden="true">
        <div class="sk-group" />
        <div class="sk-row" />
        <div class="sk-row" />
        <div class="sk-row" />
      </div>
      <TimelineList
        v-else-if="entries.length"
        :entries="entries"
        :deleting-key="confirmDelete ? confirmDelete.kind + '-' + confirmDelete.id : null"
        :selected-key="selectedKey"
        grouped
        @edit="onEdit"
        @delete="onDelete"
      />
      <div v-else class="empty-inline">
        <template v-if="searchActive">
          <p>{{ t('log.emptySearch') }}</p>
          <p class="empty-hint">{{ t('log.emptySearchHint') }}</p>
        </template>
        <template v-else>
          <p>{{ t('log.empty', { type: filter === 'all' ? '' : currentFilterLabel }) }}</p>
          <p class="empty-hint">{{ t('log.emptyHint') }}</p>
        </template>
      </div>
    </div>

    <RecordFormModal
      :state="modalState"
      @close="modalState = null"
      @saved="onSaved"
      @cancelled="onCancelled"
      @start-record="onStartRecord"
    />

    <RecordDeleteModal
      :entry="confirmDelete"
      @close="confirmDelete = null"
      @confirm="confirmDeleteAction"
    />

  </div>
</template>

<style scoped>
.empty-inline {
  text-align: center;
  padding: 40px var(--space-3);
  color: var(--text-secondary);
  font-size: var(--fs-14);
}

.empty-inline p:first-child {
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--text-secondary);
}

.empty-hint {
  color: var(--text-muted);
  font-size: var(--fs-sm);
  margin-top: 6px;
}

/* 查询加载骨架：避免首帧"暂无记录"闪烁（与 React LogView 样式一致） */
.log-skeleton {
  padding: var(--space-1);
}

.sk-group,
.sk-row {
  background: linear-gradient(
    90deg,
    var(--surface-2) 25%,
    var(--fill-hover) 50%,
    var(--surface-2) 75%
  );
  background-size: 200% 100%;
  animation: sk-shimmer 1.2s ease-in-out infinite;
}

.sk-group {
  width: 96px;
  height: 24px;
  border-radius: var(--radius-pill);
  margin: 0 var(--space-1) var(--space-2);
}

.sk-row {
  height: 56px;
  border-radius: var(--radius);
  margin-bottom: 6px;
}

@keyframes sk-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

</style>
