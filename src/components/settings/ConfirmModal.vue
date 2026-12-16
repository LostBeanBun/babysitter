<script setup lang="ts">
/**
 * 危险操作确认弹窗：删除宝宝 / 恢复备份 / 清空数据共用。
 * 只负责展示文案与两个按钮，具体动作由父级在 confirm 事件中执行。
 */
import { useI18n } from 'vue-i18n'
import BaseModal from '@/components/common/BaseModal.vue'

defineProps<{
  show: boolean
  title: string
  text: string
  confirmLabel: string
  /** 执行中禁用确认按钮，防重复提交 */
  busy?: boolean
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()

const { t } = useI18n()
</script>

<template>
  <BaseModal :show="show" :title="title" @close="emit('close')">
    <p class="confirm-text">{{ text }}</p>
    <div class="form-actions">
      <button class="btn btn-outline" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-danger-soft" :disabled="busy" @click="emit('confirm')">
        {{ confirmLabel }}
      </button>
    </div>
  </BaseModal>
</template>

<style scoped>
.confirm-text {
  font-size: var(--fs-14);
  color: var(--text);
  line-height: 1.7;
  margin-bottom: 18px;
  /* 备份预览等多行文案按换行展示 */
  white-space: pre-line;
}

.form-actions {
  display: flex;
  gap: 10px;
}

.form-actions .btn {
  flex: 1;
}
</style>
