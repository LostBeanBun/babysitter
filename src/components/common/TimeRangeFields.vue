<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { FormErrors } from '@/composables/useFormErrors'
import TextField from './TextField.vue'

defineProps<{
  startLabel: string
  endLabel: string
  errors: FormErrors
  isRecording?: boolean
  /** 已填完整区间时的时长提示（不完整为 null） */
  durationText?: string | null
}>()

const startTime = defineModel<string>('startTime', { required: true })
const endTime = defineModel<string>('endTime', { required: true })

const { t } = useI18n()
</script>

<template>
  <div class="time-row">
    <TextField
      v-model="startTime"
      type="datetime-local"
      step="1"
      :label="startLabel"
      :errors="errors"
      error-key="startTime"
      :placeholder="t('common.selectDateTime')"
      :disabled="isRecording"
    />
    <TextField
      v-model="endTime"
      type="datetime-local"
      step="1"
      :label="endLabel"
      :errors="errors"
      error-key="endTime"
      :placeholder="t('common.selectDateTime')"
    />
  </div>
  <p v-if="durationText" class="duration-hint">{{ durationText }}</p>
</template>
