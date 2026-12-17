<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PumpSide } from '@/types'
import { PUMP_SIDE_LIST } from '@/constants'
import { usePumpingStore } from '@/stores/pumping'
import { useFormErrors } from '@/composables/useFormErrors'
import { useTimedRecord } from '@/composables/useTimedRecord'
import { useFormSubmit } from '@/composables/useFormSubmit'
import ChoiceGrid, { type ChoiceOption } from '@/components/common/ChoiceGrid.vue'
import TextField from '@/components/common/TextField.vue'
import TimeRangeFields from '@/components/common/TimeRangeFields.vue'
import FormNotes from '@/components/common/FormNotes.vue'
import FormActions from '@/components/common/FormActions.vue'

const { t } = useI18n()

const props = defineProps<{
  editing?: {
    id: number
    side: PumpSide
    startTime: number
    endTime?: number
    duration?: number
    amount?: number
    notes?: string
  }
}>()
const emit = defineEmits<{ saved: []; cancelled: []; startRecord: [] }>()

const pumpingStore = usePumpingStore()
const err = useFormErrors()

const side = ref<PumpSide>(props.editing?.side ?? 'both')
const amount = ref<string>(props.editing?.amount != null ? String(props.editing.amount) : '')
const notes = ref(props.editing?.notes ?? '')

const sideOptions = computed<ChoiceOption[]>(() =>
  PUMP_SIDE_LIST.map((opt) => ({ value: opt.value, icon: opt.icon, label: t(opt.label) })),
)

interface Fields {
  side: PumpSide
  amount?: number
  notes?: string
}

function buildFields(): Fields | null {
  let amt: number | undefined
  if (amount.value) {
    amt = Number(amount.value)
    if (isNaN(amt) || amt <= 0) {
      err.set('amount', t('pump.invalidAmount'))
      return null
    }
  }
  return { side: side.value, amount: amt, notes: notes.value || undefined }
}

const { startTime, endTime, isRecording, isEditing, durationText, submit } = useTimedRecord<Fields>({
  kind: 'pumping',
  editing: props.editing,
  err,
  invalidStart: () => t('pump.invalidStart'),
  invalidOrder: () => t('pump.invalidOrder'),
  buildFields,
  getRecordStartTime: (recordId) => pumpingStore.pumpings.find((p) => p.id === recordId)?.startTime,
  hydrate: (recordId) => {
    const record = pumpingStore.pumpings.find((p) => p.id === recordId)
    if (record) {
      side.value = record.side
      amount.value = record.amount != null ? String(record.amount) : ''
      notes.value = record.notes ?? ''
    }
  },
  add: (f, start) => pumpingStore.add({ side: f.side, startTime: start, amount: f.amount, notes: f.notes }),
  addRange: (f, start, end) =>
    pumpingStore.add({ side: f.side, startTime: start, endTime: end, amount: f.amount, notes: f.notes }),
  update: (id, f, start, end) =>
    pumpingStore.update(id, { side: f.side, startTime: start, endTime: end, amount: f.amount, notes: f.notes }),
  validateEdit: (start, end) => {
    if (end != null && end <= start) {
      err.set('endTime', t('pump.invalidOrder'))
      return false
    }
    return true
  },
  finishRecording: (recordId, endTs, f) =>
    pumpingStore.update(recordId, { endTime: endTs, amount: f.amount, notes: f.notes }),
  emit: {
    saved: () => emit('saved'),
    startRecord: () => emit('startRecord'),
  },
})

const submitLabel = computed(() => {
  if (isEditing.value) return t('common.saveEdit')
  return t(isRecording.value ? 'pump.endRecord' : 'pump.startRecord')
})
const { onSubmit } = useFormSubmit(submit)
</script>

<template>
  <form ref="root" class="pump-form" @submit.prevent="onSubmit">
    <p class="form-label">{{ t('pump.sideLabel') }}</p>
    <ChoiceGrid v-model="side" :options="sideOptions" :disabled="isRecording" />

    <TextField
      v-model="amount"
      type="number"
      min="0"
      step="5"
      inputmode="decimal"
      :label="t('pump.amountLabel')"
      :errors="err"
      error-key="amount"
      :placeholder="t('pump.amountPlaceholder')"
    />

    <TimeRangeFields
      v-model:start-time="startTime"
      v-model:end-time="endTime"
      :start-label="t('pump.startLabel')"
      :end-label="t('pump.endLabel')"
      :errors="err"
      :is-recording="isRecording"
      :duration-text="durationText"
    />

    <FormNotes v-model="notes" :label="t('pump.notesLabel')" :placeholder="t('common.optional')" />

    <FormActions :editing="isEditing" :submit-label="submitLabel" @cancelled="emit('cancelled')" />
  </form>
</template>
