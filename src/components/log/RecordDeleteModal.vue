<script setup lang="ts">
/**
 * 记录删除确认弹窗：展示待删除记录的预览（图标 / 标题 / 详情 / 时间）。
 * 只负责展示，实际删除由父级在 confirm 事件中执行。
 */
import { useI18n } from 'vue-i18n'
import BaseModal from '@/components/common/BaseModal.vue'
import { formatTime } from '@/utils/format'
import type { TimelineEntry } from '@/services/timeline'

defineProps<{
  entry: TimelineEntry | null
}>()

const emit = defineEmits<{ close: []; confirm: [] }>()

const { t } = useI18n()
</script>

<template>
  <BaseModal :show="entry !== null" :title="t('common.deleteRecord')" @close="emit('close')">
    <p class="confirm-text">{{ t('log.deleteSimple') }}</p>
    <div v-if="entry" class="confirm-record">
      <span class="confirm-record-icon" :style="{ background: entry.color + '22' }">{{ entry.icon }}</span>
      <div class="confirm-record-body">
        <p class="confirm-record-title">{{ entry.title }}</p>
        <p class="confirm-record-detail">{{ entry.detail }}</p>
        <p class="confirm-record-time">{{ entry.timeLabel ?? formatTime(entry.time) }}</p>
      </div>
    </div>
    <div class="confirm-actions">
      <button class="btn btn-outline" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-danger-soft" @click="emit('confirm')">{{ t('log.confirmDelete') }}</button>
    </div>
  </BaseModal>
</template>

<style scoped>
.confirm-text {
  font-size: var(--fs-14);
  color: var(--text);
  line-height: 1.6;
  margin-bottom: 18px;
}

.confirm-record {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: var(--space-3) 14px;
  border-radius: var(--radius);
  background: var(--surface-2);
  border: 1px solid var(--glass-border);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  margin-bottom: 18px;
}

.confirm-record-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-18);
  flex-shrink: 0;
}

.confirm-record-body {
  min-width: 0;
  flex: 1;
}

.confirm-record-title {
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--text);
}

.confirm-record-detail {
  font-size: var(--fs-13);
  color: var(--text-secondary);
  margin-top: 2px;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.confirm-record-time {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

.confirm-actions {
  display: flex;
  gap: 10px;
}

.confirm-actions .btn {
  flex: 1;
}
</style>
