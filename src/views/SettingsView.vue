<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import { MS_PER_DAY } from '@/constants'
import { ageInMonths } from '@/utils/age'
import PageHeader from '@/components/common/PageHeader.vue'
import BabyEditModal from '@/components/settings/BabyEditModal.vue'
import ShareCard from '@/components/settings/ShareCard.vue'
import AboutCard from '@/components/settings/AboutCard.vue'
import DataManageCard from '@/components/settings/DataManageCard.vue'
import ReminderCard from '@/components/settings/ReminderCard.vue'
import ConfirmModal from '@/components/settings/ConfirmModal.vue'
import type { Baby } from '@/types'

const babyStore = useBabyStore()
const { t } = useI18n()

const babyModal = ref<{ mode: 'add' | 'edit'; baby?: Baby } | null>(null)
const deleteBabyConfirm = ref<Baby | null>(null)

const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

function openAddBaby() {
  babyModal.value = { mode: 'add' }
}

function openEditBaby(b: Baby) {
  babyModal.value = { mode: 'edit', baby: b }
}

async function confirmDeleteBaby() {
  const id = deleteBabyConfirm.value?.id
  if (id == null) return
  await babyStore.deleteBaby(id)
  deleteBabyConfirm.value = null
}

function babyAge(b: Baby): string {
  if (!b.birthDate) return t('settings.noBirthDate')
  const diff = Date.now() - new Date(b.birthDate + 'T00:00:00').getTime()
  if (diff < 0) return t('settings.birthdayUpcoming')
  const months = Math.floor(ageInMonths(b.birthDate, Date.now()))
  if (months < 1) {
    return t('settings.ageDays', { n: Math.floor(diff / MS_PER_DAY) })
  }
  if (months < 12) return t('settings.ageMonths', { n: months })
  const years = Math.floor(months / 12)
  return t('settings.ageYears', { years, months: months % 12 })
}

</script>

<template>
  <div class="page settings-page">
    <PageHeader />

    <!-- 宝宝管理 -->
    <p class="section-title">{{ t('settings.babyManage') }}</p>
    <div class="card">
      <div class="baby-list">
        <div
          v-for="b in babyStore.babies"
          :key="b.id"
          class="baby-item"
          :class="{ active: b.id === babyStore.activeBabyId }"
          @click="b.id != null && babyStore.selectBaby(b.id)"
        >
          <div class="baby-avatar" :style="{ background: b.avatarColor }">{{ b.avatar ?? b.name[0] }}</div>
          <div class="baby-info">
            <p class="baby-name">{{ b.name }}{{ b.id === babyStore.activeBabyId ? t('common.current') : '' }}</p>
            <p class="baby-meta">
              {{ b.gender ? t(b.gender === 'boy' ? 'settings.genderBoy' : 'settings.genderGirl') : t('settings.genderUnknown') }}
              · {{ babyAge(b) }}
            </p>
          </div>
          <div class="baby-actions">
            <button class="icon-btn" :title="t('common.edit')" @click.stop="openEditBaby(b)">✏️</button>
            <button class="icon-btn" :title="t('common.delete')" @click.stop="deleteBabyConfirm = b">🗑️</button>
          </div>
        </div>
      </div>
      <button class="btn btn-outline btn-block" @click="openAddBaby">+ {{ t('settings.addBaby') }}</button>
    </div>

    <!-- 提醒设置 -->
    <p class="section-title">{{ t('settings.reminderSectionTitle') }}</p>
    <ReminderCard :active-baby="activeBaby ?? null" />

    <!-- 分享给朋友 -->
    <p class="section-title">{{ t('settings.shareSection') }}</p>
    <ShareCard />

    <!-- 数据管理 -->
    <p class="section-title">{{ t('settings.dataManage') }}</p>
    <DataManageCard :active-baby="activeBaby ?? null" />

    <!-- 关于 -->
    <p class="section-title">{{ t('settings.about') }}</p>
    <AboutCard />

    <!-- 宝宝编辑弹窗 -->
    <BabyEditModal
      :show="babyModal !== null"
      :mode="babyModal?.mode ?? 'add'"
      :baby="babyModal?.baby ?? null"
      @close="babyModal = null"
    />

    <!-- 删除宝宝确认 -->
    <ConfirmModal
      :show="deleteBabyConfirm !== null"
      :title="t('settings.deleteBabyTitle')"
      :text="t('settings.deleteBabyText', { name: deleteBabyConfirm?.name ?? '' })"
      :confirm-label="t('log.confirmDelete')"
      @close="deleteBabyConfirm = null"
      @confirm="confirmDeleteBaby"
    />

  </div>
</template>

<style scoped>
.baby-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}

.baby-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px var(--space-3);
  border-radius: var(--radius-lg);
  border: 1px solid var(--glass-border);
  background: var(--surface);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  cursor: pointer;
  box-shadow: var(--shadow-glass);
  transition: background-color var(--dur-slow) var(--spring), border-color var(--dur-slow) var(--spring), color var(--dur-slow) var(--spring),
    box-shadow var(--dur-slow) var(--spring), transform var(--dur-slow) var(--spring), opacity var(--dur-slow) var(--spring);
}

.baby-item:active {
  transform: scale(var(--tap-scale-item));
}

@media (max-width: 400px) {
  .baby-item {
    gap: 10px;
    padding: 10px;
  }

  .baby-avatar {
    width: 44px;
    height: 44px;
    font-size: var(--fs-16);
  }

  .baby-actions {
    gap: 4px;
  }
}

.baby-item.active {
  border-color: var(--primary);
  background: var(--primary-soft);
  box-shadow: var(--shadow-glass), 0 0 0 3px var(--primary-glow);
}

.baby-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: var(--fs-18);
  font-weight: 700;
  flex-shrink: 0;
}

.baby-info {
  flex: 1;
  min-width: 0;
}

.baby-name {
  font-size: var(--fs-base);
  font-weight: 700;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.baby-meta {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-top: 2px;
}

.baby-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.icon-btn {
  width: 44px;
  height: 44px;
  min-height: 0;
  border-radius: var(--radius);
  border: 1px solid var(--glass-border);
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  font-size: var(--fs-md);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background var(--dur-base) var(--ease-out),
    transform var(--dur-slow) var(--spring);
}

.icon-btn:active {
  transform: scale(var(--tap-scale-strong));
}

.btn-block {
  margin-top: 10px;
}

/* PC/平板：设置页为表单型页面，限宽居中避免内容被拉得过宽 */
/* 平板竖屏（700–899）与 PC：内容列居中收窄 */
@media (min-width: 700px) {
  .settings-page {
    max-width: 720px;
    margin: 0 auto;
  }
}
</style>
