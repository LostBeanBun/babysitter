<script setup lang="ts">
import { computed, onMounted, onUpdated, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TimelineEntry } from '@/services/timeline'
import { startOfDay } from '@/utils/format'
import TimelineItem from '@/components/timeline/TimelineItem.vue'

const { locale } = useI18n()

const props = defineProps<{
  /** 时间轴条目（已按时间倒序） */
  entries: TimelineEntry[]
  /** 是否按天分组显示（默认按时间倒序扁平显示） */
  grouped?: boolean
  /** 正在等待删除确认的条目 key（`kind-id`，与列表 key 一致，用于高亮选中的删除目标） */
  deletingKey?: string | null
  /** 当前选中/交互中的条目 key（`kind-id`，点击后持续高亮，直到选中另一条） */
  selectedKey?: string | null
}>()

const emit = defineEmits<{ edit: [entry: TimelineEntry]; delete: [entry: TimelineEntry] }>()

/** 条目唯一 key（`kind-id`，与列表 key、删除/选中状态共用） */
function entryKey(e: TimelineEntry): string {
  return e.kind + '-' + e.id
}

/** 按天分组（按自然日零点建键，避免跨年同月同日碰撞） */
const groupedEntries = computed(() => {
  if (!props.grouped) return null
  const groups = new Map<string, { label: string; items: TimelineEntry[] }>()
  const localeTag = locale.value.startsWith('zh') ? 'zh-CN' : 'en-US'
  const currentYear = new Date().getFullYear()
  for (const e of props.entries) {
    const dayStart = startOfDay(e.time)
    const key = String(dayStart)
    let group = groups.get(key)
    if (!group) {
      const d = new Date(dayStart)
      const label = d.toLocaleDateString(localeTag, {
        ...(d.getFullYear() !== currentYear ? { year: 'numeric' } : {}),
        month: 'long',
        day: 'numeric',
        weekday: 'short',
      })
      group = { label, items: [] }
      groups.set(key, group)
    }
    group.items.push(e)
  }
  return Array.from(groups.entries())
})

// —— 渐进挂载：首屏只渲染前 N 天分组，其余在滚动接近时再渲染（挂载后不卸载）。 ——
// 长列表（一年可达数千条）一次性渲染 DOM/协调开销大，按天分组天然适合增量渲染：
// 新分组只会在视口下方出现，挂载时机在视口外，不会引起视口内容位移。
const INITIAL_GROUPS = 10
const GROUP_MOUNT_MARGIN = '200px 0px'

const mountedGroups = ref<Set<string>>(new Set())
const rootRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

/** 分组数据变化时：前 N 天直接挂载（首屏与筛选切换后无需等待观察器） */
watch(
  groupedEntries,
  (groups) => {
    if (!groups) return
    for (const [day] of groups.slice(0, INITIAL_GROUPS)) mountedGroups.value.add(day)
  },
  { immediate: true },
)

/** 观察所有尚未观察的分组容器（渲染更新后补充新节点） */
function observeGroups() {
  if (!observer || !rootRef.value) return
  for (const el of rootRef.value.querySelectorAll<HTMLElement>('[data-tl-group]')) {
    if (el.dataset.observed === '1') continue
    el.dataset.observed = '1'
    observer.observe(el)
  }
}

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const day = (entry.target as HTMLElement).dataset.day
        if (day) mountedGroups.value.add(day)
        observer?.unobserve(entry.target)
      }
    },
    { rootMargin: GROUP_MOUNT_MARGIN },
  )
  observeGroups()
})
/** 刚保存：createdAt 在 3s 内的最新一条（保存后回列表轻闪提示；同一时刻批量导入只闪最新一条） */
const savedKey = ref<string | null>(null)
let savedTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.entries,
  (list) => {
    const cutoff = Date.now() - 3000
    let best: TimelineEntry | null = null
    for (const e of list) {
      const at = e.raw.createdAt
      if (at >= cutoff && (best === null || at > best.raw.createdAt)) best = e
    }
    const key = best ? entryKey(best) : null
    if (!key || savedKey.value === key) return
    savedKey.value = key
    // 高亮只保持 1.8s：reduce 下用的是静态底色，必须靠计时移除，否则会一直亮着
    clearTimeout(savedTimer)
    savedTimer = setTimeout(() => {
      savedKey.value = null
    }, 1800)
  },
  { immediate: true },
)
onUpdated(() => observeGroups())
onUnmounted(() => {
  observer?.disconnect()
  clearTimeout(savedTimer)
})
</script>

<template>
  <div class="timeline" ref="rootRef">
    <template v-if="!grouped">
      <TimelineItem
        v-for="e in entries"
        :key="entryKey(e)"
        :entry="e"
        :deleting="deletingKey != null && deletingKey === entryKey(e)"
        :saved="savedKey === entryKey(e)"
        :selected="selectedKey != null && selectedKey === entryKey(e)"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
      />
    </template>

    <template v-else>
      <div
        v-for="[dayKey, group] in groupedEntries!"
        :key="dayKey"
        class="tl-group"
        data-tl-group="1"
        :data-day="dayKey"
      >
        <p class="tl-day">{{ group.label }}</p>
        <template v-if="mountedGroups.has(dayKey)">
          <TimelineItem
            v-for="e in group.items"
            :key="entryKey(e)"
            :entry="e"
            timeline
            :deleting="deletingKey != null && deletingKey === entryKey(e)"
            :saved="savedKey === entryKey(e)"
            :selected="selectedKey != null && selectedKey === entryKey(e)"
            @edit="emit('edit', $event)"
            @delete="emit('delete', $event)"
          />
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.tl-group {
  position: relative;
  margin-bottom: var(--space-3);
}

.tl-day {
  position: relative;
  z-index: var(--z-base);
  display: inline-block;
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--text-secondary);
  margin: 0 var(--space-1) 6px;
  padding: 0 10px;
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-pill);
}

</style>
