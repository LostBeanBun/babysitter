<script setup lang="ts">
/**
 * 奶睡一键弹窗：一次提交组合记录一条喂养 + 一段小睡。
 * 校验失败时在对应字段下展示错误，成功后关闭并重置表单。
 */
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseModal from '@/components/common/BaseModal.vue'
import { useFeedingStore } from '@/stores/feeding'
import { useSleepStore } from '@/stores/sleep'
import { useFormErrors } from '@/composables/useFormErrors'
import { useFormSubmit } from '@/composables/useFormSubmit'
import { showToast } from '@/composables/useToast'
import { toDateTimeLocal, fromDateTimeLocal } from '@/utils/format'
import { FEED_TYPE_LABELS } from '@/constants'
import type { FeedType } from '@/types'

const props = defineProps<{
  show: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const feedingStore = useFeedingStore()
const sleepStore = useSleepStore()

const sfType = ref<FeedType>('breast')
const sfAmount = ref('')
const sfStart = ref(toDateTimeLocal(Date.now()))
const sfSleepEnd = ref(toDateTimeLocal(Date.now() + 2 * 3600_000))
const sfNotes = ref('')
const sfErr = useFormErrors()

const FEED_TYPE_CHOICES = Object.entries(FEED_TYPE_LABELS).map(([value, label]) => ({
  value: value as FeedType,
  label,
}))

function resetForm() {
  sfType.value = 'breast'
  sfAmount.value = ''
  sfStart.value = toDateTimeLocal(Date.now())
  sfSleepEnd.value = toDateTimeLocal(Date.now() + 2 * 3600_000)
  sfNotes.value = ''
  sfErr.clearAll()
}

// 每次重新打开弹窗时刷新默认起止时间，避免长期挂载导致时间戳过时
watch(
  () => props.show,
  (visible) => {
    if (visible) resetForm()
  },
)

function close() {
  emit('close')
}

async function save() {
  sfErr.clearAll()
  const start = fromDateTimeLocal(sfStart.value)
  const end = fromDateTimeLocal(sfSleepEnd.value)
  if (start == null || isNaN(start)) {
    sfErr.set('start', t('dashboard.selectStart'))
    return
  }
  if (end == null || isNaN(end) || end <= start) {
    sfErr.set('sleepEnd', t('dashboard.sleepEndAfter'))
    return
  }
  let amount: number | undefined
  if (sfType.value === 'bottle_formula' || sfType.value === 'bottle_breastmilk') {
    amount = sfAmount.value ? Number(sfAmount.value) : undefined
    if (amount !== undefined && (isNaN(amount) || amount <= 0)) {
      sfErr.set('amount', t('dashboard.invalidAmount'))
      return
    }
  }
  try {
    await feedingStore.add({
      type: sfType.value,
      side: sfType.value === 'breast' ? 'both' : undefined,
      startTime: start,
      amount,
    })
    await sleepStore.add({
      type: 'nap',
      startTime: start,
      endTime: end,
      notes: sfNotes.value || undefined,
    })
    resetForm()
    emit('close')
  } catch {
    showToast(t('errors.generic'))
  }
}

const { onSubmit } = useFormSubmit(save)
</script>

<template>
  <BaseModal :show="show" :title="t('dashboard.sleepFeedTitle')" @close="close">
    <form ref="root" @submit.prevent="onSubmit">
      <div class="form-field">
        <label class="form-label">{{ t('feed.typeLabel') }}</label>
        <select v-model="sfType" class="form-input">
          <option v-for="c in FEED_TYPE_CHOICES" :key="c.value" :value="c.value">{{ t(c.label) }}</option>
        </select>
      </div>
      <div
        v-if="sfType === 'bottle_formula' || sfType === 'bottle_breastmilk'"
        class="form-field"
        :class="{ 'has-error': sfErr.has('amount') }"
      >
        <label class="form-label">{{ t('dashboard.sleepFeedAmount') }}</label>
        <input
          v-model="sfAmount"
          type="number"
          min="0"
          step="5"
          :placeholder="t('dashboard.sleepFeedAmountPh')"
          class="form-input"
          inputmode="numeric"
          @input="sfErr.clear('amount')"
        />
        <p v-if="sfErr.get('amount')" class="field-error">{{ sfErr.get('amount') }}</p>
      </div>
      <div class="form-field" :class="{ 'has-error': sfErr.has('start') }">
        <label class="form-label">{{ t('feed.startLabel') }}</label>
        <input
          v-model="sfStart"
          type="datetime-local"
          step="1"
          :placeholder="t('common.selectDateTime')"
          class="form-input"
          @input="sfErr.clear('start')"
        />
        <p v-if="sfErr.get('start')" class="field-error">{{ sfErr.get('start') }}</p>
      </div>
      <div class="form-field" :class="{ 'has-error': sfErr.has('sleepEnd') }">
        <label class="form-label">{{ t('sleep.endLabel') }}</label>
        <input
          v-model="sfSleepEnd"
          type="datetime-local"
          step="1"
          :placeholder="t('common.selectDateTime')"
          class="form-input"
          @input="sfErr.clear('sleepEnd')"
        />
        <p v-if="sfErr.get('sleepEnd')" class="field-error">{{ sfErr.get('sleepEnd') }}</p>
      </div>
      <div class="form-field">
        <label class="form-label">{{ t('sleep.notesLabel') }}（{{ t('common.optional') }}）</label>
        <input
          v-model="sfNotes"
          type="text"
          :placeholder="t('dashboard.sleepFeedNotesPh')"
          class="form-input"
        />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" @click="close">{{ t('common.cancel') }}</button>
        <button type="submit" class="btn btn-primary">{{ t('dashboard.oneTapRecord') }}</button>
      </div>
    </form>
  </BaseModal>
</template>

<style scoped>
.form-actions {
  display: flex;
  gap: 10px;
  margin-top: var(--space-4);
}

.form-actions .btn {
  flex: 1;
}
</style>
