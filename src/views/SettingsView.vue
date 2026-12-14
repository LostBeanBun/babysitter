<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import PageHeader from '@/components/common/PageHeader.vue'
import BabyListCard from '@/components/settings/BabyListCard.vue'
import ShareCard from '@/components/settings/ShareCard.vue'
import AboutCard from '@/components/settings/AboutCard.vue'
import DataManageCard from '@/components/settings/DataManageCard.vue'
import ReminderCard from '@/components/settings/ReminderCard.vue'
import ReminderToggle from '@/components/settings/ReminderToggle.vue'
import { dstEnabled, toggleDstEnabled } from '@/composables/useDst'

const babyStore = useBabyStore()
const { t } = useI18n()

const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))
</script>

<template>
  <div class="page settings-page">
    <PageHeader />

    <!-- 宝宝管理 -->
    <p class="section-title">{{ t('settings.babyManage') }}</p>
    <BabyListCard />

    <!-- 提醒设置 -->
    <p class="section-title">{{ t('settings.reminderSectionTitle') }}</p>
    <ReminderCard :active-baby="activeBaby ?? null" />

    <!-- 偏好设置 -->
    <p class="section-title">{{ t('settings.preferences') }}</p>
    <div class="card dst-card">
      <ReminderToggle
        :title="t('settings.dstTitle')"
        :sub="t('settings.dstSub')"
        :enabled="dstEnabled"
        @toggle="toggleDstEnabled"
      />
    </div>

    <!-- 分享给朋友 -->
    <p class="section-title">{{ t('settings.shareSection') }}</p>
    <ShareCard />

    <!-- 数据管理 -->
    <p class="section-title">{{ t('settings.dataManage') }}</p>
    <DataManageCard :active-baby="activeBaby ?? null" />

    <!-- 关于 -->
    <p class="section-title">{{ t('settings.about') }}</p>
    <AboutCard />
  </div>
</template>

<style scoped>
/* PC/平板：设置页为表单型页面，限宽居中避免内容被拉得过宽 */
/* 平板竖屏（700–899）与 PC：内容列居中收窄 */
@media (min-width: 700px) {
  .settings-page {
    max-width: 720px;
    margin: 0 auto;
  }
}
</style>
