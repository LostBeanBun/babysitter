<script setup lang="ts">
/**
 * 宝宝资料编辑弹窗：新增 / 编辑共用，负责表单回填、必填校验与保存。
 * 从 SettingsView 拆出，父级只需控制开关与传入编辑对象。
 */
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseModal from '@/components/common/BaseModal.vue'
import { BABY_AVATARS } from '@/constants'
import { useBabyStore } from '@/stores/baby'
import { useFormErrors } from '@/composables/useFormErrors'
import { useFormSubmit } from '@/composables/useFormSubmit'
import type { Baby, BabyGender } from '@/types'

const props = defineProps<{
  show: boolean
  mode: 'add' | 'edit'
  /** 编辑时的原始资料；新增为 null */
  baby?: Baby | null
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const babyStore = useBabyStore()
const err = useFormErrors()

const babyName = ref('')
const babyGender = ref<BabyGender | ''>('')
const babyBirthDate = ref('')
const babyAvatar = ref('')

/** 打开时用原始资料回填；新增则清空 */
function fill() {
  err.clearAll()
  const b = props.baby
  babyName.value = b?.name ?? ''
  babyGender.value = b?.gender ?? ''
  babyBirthDate.value = b?.birthDate ?? ''
  babyAvatar.value = b?.avatar ?? ''
}

watch(
  () => props.show,
  (show) => {
    if (show) fill()
  },
  { immediate: true },
)

async function saveBaby() {
  err.clearAll()
  const name = babyName.value.trim()
  // 宝宝名称/出生日期必填，新增时性别必填（出生日期用于月龄换算与生长曲线参考线）
  if (!name) {
    err.set('name', t('settings.needName'))
    return
  }
  if (!babyBirthDate.value) {
    err.set('birthDate', t('settings.needBirthDate'))
    return
  }
  if (props.mode === 'add' && !babyGender.value) {
    err.set('gender', t('settings.needGender'))
    return
  }
  if (props.mode === 'edit' && props.baby?.id != null) {
    await babyStore.updateBaby(props.baby.id, {
      name,
      gender: babyGender.value || undefined,
      birthDate: babyBirthDate.value,
      avatar: babyAvatar.value || undefined,
    })
  } else {
    await babyStore.addBaby(
      name,
      babyGender.value || undefined,
      babyBirthDate.value,
      undefined,
      undefined,
      babyAvatar.value || undefined,
    )
  }
  emit('close')
}

const { onSubmit } = useFormSubmit(saveBaby)
</script>

<template>
  <BaseModal
    :show="show"
    :title="mode === 'edit' ? t('settings.editBaby') : t('settings.addBaby')"
    @close="emit('close')"
  >
    <form ref="root" @submit.prevent="onSubmit">
      <div class="form-field" :class="{ 'has-error': err.has('name') }">
        <label class="form-label">{{ t('settings.babyName') }} *</label>
        <input
          v-model="babyName"
          type="text"
          :placeholder="t('settings.babyNamePh')"
          class="form-input"
          @input="err.clear('name')"
        />
        <p v-if="err.get('name')" class="field-error">{{ err.get('name') }}</p>
      </div>
      <div class="form-field" :class="{ 'has-error': err.has('gender') }">
        <label class="form-label">{{ t('settings.genderLabel') }} {{ mode === 'add' ? '*' : '' }}</label>
        <div class="gender-picker" role="radiogroup">
          <button
            type="button"
            class="gender-option"
            :class="{ selected: babyGender === 'boy' }"
            :aria-checked="babyGender === 'boy'"
            role="radio"
            @click="babyGender = 'boy'; err.clear('gender')"
          >
            <span class="gender-emoji">👦</span>{{ t('settings.genderBoy') }}
          </button>
          <button
            type="button"
            class="gender-option"
            :class="{ selected: babyGender === 'girl' }"
            :aria-checked="babyGender === 'girl'"
            role="radio"
            @click="babyGender = 'girl'; err.clear('gender')"
          >
            <span class="gender-emoji">👧</span>{{ t('settings.genderGirl') }}
          </button>
        </div>
        <p v-if="err.get('gender')" class="field-error">{{ err.get('gender') }}</p>
      </div>
      <div class="form-field" :class="{ 'has-error': err.has('birthDate') }">
        <label class="form-label">{{ t('settings.birthDate') }} *</label>
        <input
          v-model="babyBirthDate"
          type="date"
          :placeholder="t('common.selectDate')"
          class="form-input"
          @input="err.clear('birthDate')"
        />
        <p v-if="err.get('birthDate')" class="field-error">{{ err.get('birthDate') }}</p>
      </div>
      <div class="form-field">
        <label class="form-label">{{ t('settings.avatarLabel') }}</label>
        <div class="avatar-picker">
          <button
            v-for="a in BABY_AVATARS"
            :key="a"
            type="button"
            class="avatar-option"
            :class="{ selected: babyAvatar === a }"
            @click="babyAvatar = a"
          >
            {{ a }}
          </button>
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button type="submit" class="btn btn-primary">
          {{ t('settings.saveBaby') }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

<style scoped>
.avatar-picker {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
}

.gender-picker {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.gender-option {
  min-height: 44px;
  padding: 6px var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--glass-border);
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  font-size: var(--fs-14);
  font-weight: 600;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: background-color var(--dur-slow) var(--spring), border-color var(--dur-slow) var(--spring), color var(--dur-slow) var(--spring),
    box-shadow var(--dur-slow) var(--spring), transform var(--dur-slow) var(--spring), opacity var(--dur-slow) var(--spring);
}

.gender-option.selected {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary-dark);
  transform: scale(1.02);
}

.gender-emoji {
  font-size: var(--fs-16);
}

.avatar-option {
  min-height: 44px;
  padding: var(--space-1);
  border-radius: var(--radius-sm);
  border: 1px solid var(--glass-border);
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  font-size: var(--fs-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color var(--dur-slow) var(--spring), border-color var(--dur-slow) var(--spring), color var(--dur-slow) var(--spring),
    box-shadow var(--dur-slow) var(--spring), transform var(--dur-slow) var(--spring), opacity var(--dur-slow) var(--spring);
}

.avatar-option.selected {
  border-color: var(--primary);
  background: var(--primary-soft);
  transform: scale(1.06);
}

.form-actions {
  display: flex;
  gap: 10px;
}

.form-actions .btn {
  flex: 1;
}

@media (min-width: 700px) {
  .avatar-picker {
    max-width: 480px;
    margin: 0 auto;
  }
}
</style>
