<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toDateTimeLocal, fromDateTimeLocal } from '@/utils/format'
import { useRecordForm } from '@/composables/useRecordForm'
import TextField from '@/components/common/TextField.vue'
import FormNotes from '@/components/common/FormNotes.vue'
import FormActions from '@/components/common/FormActions.vue'

export interface TextPairPayload {
  time: number
  primary: string
  secondary?: string
  notes?: string
}

const props = defineProps<{
  formClass: string
  i18nPrefix: string
  primaryKey: string
  secondaryKey: string
  editing?: { id: number; time: number; primary: string; secondary?: string; notes?: string }
  add: (payload: TextPairPayload) => Promise<unknown>
  update: (id: number, payload: TextPairPayload) => Promise<unknown>
}>()
const emit = defineEmits<{ saved: []; cancelled: [] }>()

const { t } = useI18n()

const primary = ref(props.editing?.primary ?? '')
const secondary = ref(props.editing?.secondary ?? '')
const time = ref(toDateTimeLocal(props.editing?.time ?? Date.now()))
const notes = ref(props.editing?.notes ?? '')

const { err, onSubmit } = useRecordForm({
  editing: props.editing,
  validate: (e) => {
    if (!primary.value.trim()) {
      e.set(props.primaryKey, t(`${props.i18nPrefix}.invalid${props.primaryKey[0].toUpperCase()}${props.primaryKey.slice(1)}`))
      return null
    }
    const ts = fromDateTimeLocal(time.value)
    if (ts == null || isNaN(ts)) {
      e.set('time', t(`${props.i18nPrefix}.invalidTime`))
      return null
    }
    return {
      time: ts,
      primary: primary.value.trim(),
      secondary: secondary.value || undefined,
      notes: notes.value || undefined,
    }
  },
  add: props.add,
  update: props.update,
  onSaved: () => emit('saved'),
})
</script>

<template>
  <form ref="root" :class="formClass" @submit.prevent="onSubmit">
    <TextField
      v-model="primary"
      :label="t(`${i18nPrefix}.${primaryKey}Label`)"
      :errors="err"
      :error-key="primaryKey"
      :placeholder="t(`${i18nPrefix}.${primaryKey}Placeholder`)"
    />

    <TextField
      v-model="secondary"
      :label="t(`${i18nPrefix}.${secondaryKey}Label`)"
      :placeholder="t(`${i18nPrefix}.${secondaryKey}Placeholder`)"
    />

    <TextField
      v-model="time"
      type="datetime-local"
      step="1"
      :label="t(`${i18nPrefix}.timeLabel`)"
      :errors="err"
      error-key="time"
      :placeholder="t('common.selectDateTime')"
    />

    <FormNotes v-model="notes" :label="t(`${i18nPrefix}.notesLabel`)" :placeholder="t('common.optional')" />

    <FormActions :editing="props.editing != null" @cancelled="emit('cancelled')" />
  </form>
</template>
