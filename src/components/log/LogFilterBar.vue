<script setup lang="ts">
/**
 * 记录页筛选栏：类型下拉 + 单日筛选（日期面板 / 快捷显示 / 清除）。
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { KIND_META, RECORD_KINDS } from '@/constants'
import { startOfDay } from '@/utils/format'
import type { RecordKind } from '@/types'

const props = defineProps<{
  filter: RecordKind | 'all'
  /** null=全部，否则为单日 0 点时间戳 */
  dateFilter: number | null
}>()

const emit = defineEmits<{
  'update:filter': [value: RecordKind | 'all']
  'update:dateFilter': [value: number | null]
}>()

const { t } = useI18n()

const filters = [
  { key: 'all' as const, labelKey: 'log.filters.all' },
  ...RECORD_KINDS.map((k) => ({ key: k, labelKey: KIND_META[k].labelKey })),
]

/** 日期面板展开状态 */
const dateOpen = ref(false)
const customDate = ref('')
const todayStart = computed(() => startOfDay(Date.now()))

/** 当前日期筛选的显示标签 */
const dateFilterLabel = computed(() => {
  if (!props.dateFilter) return ''
  if (props.dateFilter === todayStart.value) return t('log.dateToday')
  const d = new Date(props.dateFilter)
  return `${d.getMonth() + 1}/${d.getDate()}`
})

function onFilterChange(event: Event) {
  emit('update:filter', (event.target as HTMLSelectElement).value as RecordKind | 'all')
}

function onDateChange(event: Event) {
  const value = (event.target as HTMLInputElement).value
  customDate.value = value
  if (!value) return
  const ts = new Date(`${value}T00:00:00`).getTime()
  if (!isNaN(ts)) emit('update:dateFilter', ts)
}

function clearDateFilter() {
  emit('update:dateFilter', null)
  customDate.value = ''
}
</script>

<template>
  <div class="filter-toolbar">
    <template v-if="!dateOpen">
      <label class="filter-select-label" for="filter-select">{{ t('log.filterLabel') }}</label>
      <select
        id="filter-select"
        :value="filter"
        class="form-input filter-select"
        @change="onFilterChange"
      >
        <option v-for="f in filters" :key="f.key" :value="f.key">{{ t(f.labelKey) }}</option>
      </select>
      <span v-if="dateFilter !== null" class="date-selected-label">{{ dateFilterLabel }}</span>
    </template>
    <div v-else class="date-wrap">
      <div class="date-custom">
        <input
          v-model="customDate"
          type="date"
          class="form-input date-input"
          :aria-label="t('log.dateFilter')"
          :title="t('log.dateFilter')"
          @change="onDateChange"
        />
        <button
          v-if="dateFilter !== null"
          type="button"
          class="date-clear"
          :aria-label="t('log.dateClear')"
          :title="t('log.dateClear')"
          @click="clearDateFilter"
        >
          ✕
        </button>
      </div>
    </div>
    <button
      type="button"
      class="date-toggle"
      :class="{ active: dateOpen, filtered: dateFilter !== null }"
      :title="t('log.dateFilter')"
      :aria-label="t('log.dateFilter')"
      @click="dateOpen = !dateOpen"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        width="19"
        height="19"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.filter-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px var(--space-1) 14px;
}

.filter-select-label {
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.filter-select {
  flex: 1;
  min-width: 0;
  border-radius: var(--radius);
  box-shadow: var(--shadow-xs);
}

/* ===== 平板适配（700–1439px）：筛选下拉不再拉满整行 ===== */
@media (min-width: 700px) and (max-width: 1439px) {
  .filter-select {
    max-width: 320px;
  }
}

.date-toggle {
  position: relative;
  width: 44px;
  height: 44px;
  min-height: 0;
  border-radius: var(--radius);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  background: var(--surface);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-glass);
  transition:
    color var(--dur-base) var(--ease-out),
    background var(--dur-base) var(--ease-out),
    transform var(--dur-slow) var(--spring),
    border-color var(--dur-base) var(--ease-out);
}

.date-toggle:hover {
  color: var(--primary);
  border-color: var(--primary);
}

.date-toggle:active {
  transform: scale(var(--tap-scale-strong));
}

.date-toggle.active {
  color: var(--primary);
  background: var(--primary-soft);
  border-color: var(--primary);
}

.date-toggle.filtered {
  color: var(--primary);
  border-color: var(--primary);
}

.date-selected-label {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--primary);
  background: var(--primary-soft);
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill);
  margin-left: var(--space-2);
  flex-shrink: 0;
}

.date-wrap {
  flex: 1;
  min-width: 0;
}

.date-custom {
  display: flex;
  align-items: center;
  gap: 6px;
}

.date-input {
  flex: 1;
  min-width: 0;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-xs);
  font-size: var(--fs-13);
  padding: var(--space-2) 10px;
}

.date-clear {
  width: 44px;
  height: 44px;
  min-height: 0;
  border-radius: 50%;
  flex-shrink: 0;
  color: var(--text-muted);
  font-size: var(--fs-14);
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}
</style>
