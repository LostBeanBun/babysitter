<script setup lang="ts">
/**
 * WHO 生长曲线说明弹窗：P3–P97 区间含义与参考范围说明。
 */
import { useI18n } from 'vue-i18n'
import BaseModal from '@/components/common/BaseModal.vue'

defineProps<{
  show: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
</script>

<template>
  <BaseModal :show="show" :title="t('stats.whoInfoTitle')" @close="emit('close')">
    <div class="who-info">
      <p class="who-intro">{{ t('stats.whoIntro') }}</p>
      <ul class="who-list">
        <li><b>P3</b><span>{{ t('stats.whoP3') }}</span></li>
        <li><b>P15</b><span>{{ t('stats.whoP15') }}</span></li>
        <li><b>P50</b><span>{{ t('stats.whoP50') }}</span></li>
        <li><b>P85</b><span>{{ t('stats.whoP85') }}</span></li>
        <li><b>P97</b><span>{{ t('stats.whoP97') }}</span></li>
      </ul>
      <p class="who-range">{{ t('stats.whoRange') }}</p>
    </div>
  </BaseModal>
</template>

<style scoped>
.who-info {
  font-size: var(--fs-13);
  color: var(--text-secondary);
  line-height: 1.7;
}

.who-intro {
  margin-bottom: var(--space-3);
}

.who-list {
  display: grid;
  gap: 8px;
  margin-bottom: var(--space-3);
}

.who-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.who-list b {
  flex-shrink: 0;
  min-width: 40px;
  color: var(--primary);
  font-weight: 700;
  font-size: var(--fs-sm);
  line-height: 1.8;
}

.who-range {
  padding-top: 10px;
  border-top: 1px dashed var(--border);
  color: var(--text-muted);
  font-size: var(--fs-sm);
}
</style>
