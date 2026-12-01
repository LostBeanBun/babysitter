<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import { countAllRecords, clearAllData } from '@/db'
import { exportBabyCsvs, exportAllBabiesCsv, importAllCsv } from '@/services/export'
import { exportJsonBackup, importJsonBackup, getLastBackupAt, isBackupRemindEnabled, setBackupRemindEnabled } from '@/services/backup'
import { formatDate } from '@/utils/format'
import { copyText } from '@/utils/clipboard'
import { MS_PER_DAY, MS_PER_HOUR } from '@/constants'
import { APP_VERSION } from '@/constants/version'
import { ageInMonths } from '@/utils/age'
import { recommendedIntervalMs } from '@/utils/feedingGuide'
import { loadReminders, saveReminders, clampIntervalHours, type ReminderConfig, type ReminderType } from '@/utils/reminderScheduler'
import PageHeader from '@/components/common/PageHeader.vue'
import ReminderParam from '@/components/settings/ReminderParam.vue'
import BabyEditModal from '@/components/settings/BabyEditModal.vue'
import ConfirmModal from '@/components/settings/ConfirmModal.vue'
import { showToast } from '@/composables/useToast'
import { getNotifyStatus, requestNotifyPermission, type NotifyStatus } from '@/services/notification'
import type { Baby } from '@/types'

const babyStore = useBabyStore()
const { t } = useI18n()

/** 记录计数清零值（清空数据后复位） */
const EMPTY_COUNTS = {
  feedings: 0,
  diapers: 0,
  pumpings: 0,
  sleeps: 0,
  growths: 0,
  solidFoods: 0,
  medications: 0,
  vaccinations: 0,
  temperatures: 0,
  milestones: 0,
}

const recordCounts = ref({ ...EMPTY_COUNTS })
const babyModal = ref<{ mode: 'add' | 'edit'; baby?: Baby } | null>(null)
const deleteBabyConfirm = ref<Baby | null>(null)
const exportSuccess = ref(false)
const importBusy = ref(false)
const importFileRef = ref<HTMLInputElement | null>(null)
const clearAllConfirm = ref(false)
const clearBusy = ref(false)

// —— JSON 全量备份 / 恢复 ——
const lastBackupAt = ref<number | null>(getLastBackupAt())
const jsonFileRef = ref<HTMLInputElement | null>(null)
const jsonImportPending = ref<File | null>(null)
const jsonBusy = ref(false)
/** 首页备份提醒开关（关闭后永久不再提示，可随时再打开） */
const backupRemindEnabled = ref(isBackupRemindEnabled())

function toggleBackupRemind() {
  backupRemindEnabled.value = !backupRemindEnabled.value
  setBackupRemindEnabled(backupRemindEnabled.value)
}

// —— 分享给朋友 ——
const shareFeedback = ref<string | null>(null)

/** 当前部署地址（分享链接） */
const shareUrl = computed(() => {
  const { origin, pathname } = window.location
  return `${origin}${pathname}`
})

async function handleShare() {
  shareFeedback.value = null
  const url = shareUrl.value
  const text = `${t('settings.shareText')} ${url}`
  if (navigator.share) {
    try {
      await navigator.share({ title: t('settings.shareTitle'), text, url })
      return
    } catch (e) {
      // 用户主动取消分享（AbortError）时静默退出，不降级复制
      if ((e as Error)?.name === 'AbortError') return
    }
  }
  // 降级：复制推荐语 + 链接到剪贴板
  const copied = await copyText(text)
  shareFeedback.value = copied ? t('common.copied') : `${t('settings.shareFallback')} ${url}`
  window.setTimeout(() => (shareFeedback.value = null), 3000)
}

const activeBaby = computed(() => babyStore.babies.find((b) => b.id === babyStore.activeBabyId))

// —— 提醒设置（多类提醒，默认全部关闭，由用户自行开启）——
// 配置按宝宝独立存储：切换宝宝时重新载入，避免把 A 的提醒参数写到 B 上
const reminders = ref<ReminderConfig>(loadReminders(babyStore.activeBabyId))
watch(
  () => babyStore.activeBabyId,
  (id) => {
    reminders.value = loadReminders(id)
  },
)

// —— 通知权限状态（iOS 未添加到主屏幕时无法授权）——
const notifyStatus = ref<NotifyStatus>('unsupported')

function refreshNotifyStatus() {
  notifyStatus.value = getNotifyStatus()
}

const notifyStatusText = computed(() => {
  switch (notifyStatus.value) {
    case 'granted':
      return t('settings.notifyGranted')
    case 'default':
      return t('settings.notifyDefault')
    case 'denied':
      return t('settings.notifyDenied')
    case 'ios-install':
      return t('settings.notifyIosInstall')
    default:
      return t('settings.notifyUnsupported')
  }
})

const notifyStatusTone = computed(() => {
  switch (notifyStatus.value) {
    case 'granted':
      return 'ok'
    case 'denied':
      return 'danger'
    case 'default':
    case 'ios-install':
      return 'warn'
    default:
      return 'muted'
  }
})

async function toggleReminder(type: ReminderType) {
  reminders.value[type].enabled = !reminders.value[type].enabled
  if (reminders.value[type].enabled) {
    notifyStatus.value = await requestNotifyPermission()
    if (notifyStatus.value === 'denied') showToast(t('settings.notifyDeniedToast'))
    else if (notifyStatus.value === 'unsupported') showToast(t('settings.notifyUnsupportedToast'))
    else if (notifyStatus.value === 'ios-install') showToast(t('settings.notifyIosToast'))
  }
  saveReminders(reminders.value, babyStore.activeBabyId)
}

function persistReminders() {
  saveReminders(reminders.value, babyStore.activeBabyId)
}

/** 间隔类提醒参数更新（组件统一回调，转 number 后写回配置） */
function setIntervalReminder(type: 'feed' | 'medication' | 'diaper' | 'sleep', v: number | string) {
  reminders.value[type].intervalHours = typeof v === 'number' ? v : Number(v)
}

/** 时间类提醒参数更新 */
function setSleepTime(v: number | string) {
  reminders.value.sleep.time = String(v)
}

// —— 免打扰时段 ——
function toggleQuiet() {
  reminders.value.quiet.enabled = !reminders.value.quiet.enabled
  saveReminders(reminders.value, babyStore.activeBabyId)
}

function setQuietTime(which: 'start' | 'end', v: number | string) {
  reminders.value.quiet[which] = String(v)
}

// —— 按宝宝月龄推荐间隔 ——
const recommendedHours = computed(() => recommendedIntervalMs(activeBaby.value) / MS_PER_HOUR)

function applyAgeRecommendation() {
  const hours = recommendedHours.value
  reminders.value.feed.intervalHours = clampIntervalHours(hours, 0)
  saveReminders(reminders.value, babyStore.activeBabyId)
  showToast(t('settings.recommendApplied', { hours }))
}

const reminderRows = computed(() => [
  { type: 'feed' as const, title: t('reminders.feed.title'), sub: t('reminders.feed.sub') },
  { type: 'sleep' as const, title: t('reminders.sleep.title'), sub: t('reminders.sleep.sub') },
  { type: 'medication' as const, title: t('reminders.medication.title'), sub: t('reminders.medication.sub') },
  { type: 'vaccination' as const, title: t('reminders.vaccination.title'), sub: t('reminders.vaccination.sub') },
  { type: 'diaper' as const, title: t('reminders.diaper.title'), sub: t('reminders.diaper.sub') },
])

onMounted(async () => {
  refreshNotifyStatus()
  document.addEventListener('visibilitychange', refreshNotifyStatus)
  recordCounts.value = await countAllRecords()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', refreshNotifyStatus)
})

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

async function handleExportBabyCsv() {
  if (!activeBaby.value) return
  await exportBabyCsvs(activeBaby.value)
  flashExportSuccess()
}

async function handleExportAllCsv() {
  await exportAllBabiesCsv()
  flashExportSuccess()
}

function flashExportSuccess() {
  exportSuccess.value = true
  setTimeout(() => (exportSuccess.value = false), 3000)
}

// —— JSON 全量备份 / 恢复 ——

async function handleExportJson() {
  try {
    await exportJsonBackup()
    lastBackupAt.value = getLastBackupAt()
    flashExportSuccess()
  } catch {
    showToast(t('settings.backupFailed'))
  }
}

function handleJsonFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) jsonImportPending.value = file
  input.value = ''
}

/** 备份文件校验错误码 → 文案（服务层抛出的是错误码字符串） */
function restoreErrorMessage(e: unknown): string {
  if (e === 'invalidJson') return t('settings.restoreInvalid')
  if (e === 'notBackup') return t('settings.restoreNotBackup')
  if (e === 'tooNew') return t('settings.restoreTooNew')
  return t('settings.restoreFailed')
}

async function confirmJsonImport() {
  const file = jsonImportPending.value
  if (!file) return
  jsonBusy.value = true
  try {
    const result = await importJsonBackup(file)
    lastBackupAt.value = getLastBackupAt()
    recordCounts.value = await countAllRecords()
    jsonImportPending.value = null
    showToast(t('settings.restoreSuccess', { babies: result.babies }), { duration: 5000 })
  } catch (e) {
    showToast(restoreErrorMessage(e), { duration: 5000 })
  } finally {
    jsonBusy.value = false
  }
}

async function handleImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  importBusy.value = true
  // 增量导入前仍自动导出一份当前数据备份，防误导入后无法回头
  try {
    await exportJsonBackup()
    lastBackupAt.value = getLastBackupAt()
  } catch {
    showToast(t('settings.autoBackupFailed'))
    importBusy.value = false
    input.value = ''
    return
  }
  try {
    const result = await importAllCsv(file)
    showToast(
      t('settings.importSuccess', {
        babies: result.babies,
        skipped: result.skipped,
        feedings: result.feedings,
        diapers: result.diapers,
        pumpings: result.pumpings,
        sleeps: result.sleeps,
        growths: result.growths,
        solidFoods: result.solidFoods,
        medications: result.medications,
        vaccinations: result.vaccinations,
        temperatures: result.temperatures,
        milestones: result.milestones,
      }),
      { duration: 6000 },
    )
    recordCounts.value = await countAllRecords()
  } catch {
    showToast(t('settings.importFailed'))
  } finally {
    importBusy.value = false
    if (importFileRef.value) importFileRef.value.value = ''
  }
}

async function confirmClearAll() {
  clearBusy.value = true
  try {
    await clearAllData()
    // 同步重置内存中的当前宝宝，避免残留旧 id 在后续导入时"巧合命中"
    babyStore.activeBabyId = null
    localStorage.removeItem('babysitter.activeBabyId')
    recordCounts.value = { ...EMPTY_COUNTS }
    clearAllConfirm.value = false
  } finally {
    clearBusy.value = false
  }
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
    <div class="card">
      <p class="data-tip">{{ t('settings.reminderTip') }}</p>
      <p class="data-tip reminder-scope">
        {{
          activeBaby
            ? t('settings.reminderScope', { name: activeBaby.name })
            : t('settings.reminderScopeNoBaby')
        }}
      </p>
      <div class="notify-status" :class="`notify-status--${notifyStatusTone}`">
        <span class="notify-dot" aria-hidden="true"></span>
        <span class="notify-text">{{ notifyStatusText }}</span>
      </div>
      <div v-for="r in reminderRows" :key="r.type" class="reminder-block">
        <div class="reminder-row">
          <div class="reminder-info">
            <p class="reminder-title">{{ r.title }}</p>
            <p class="reminder-sub">{{ r.sub }}</p>
          </div>
          <button
            class="switch"
            :class="{ on: reminders[r.type].enabled }"
            role="switch"
            :aria-checked="reminders[r.type].enabled"
            @click="toggleReminder(r.type)"
          >
            <span class="switch-knob"></span>
          </button>
        </div>
        <div v-if="reminders[r.type].enabled && r.type !== 'vaccination'" class="reminder-param">
          <ReminderParam
            v-if="r.type === 'feed'"
            mode="interval"
            :label="t('reminders.intervalLabel')"
            :model-value="reminders.feed.intervalHours"
            :min="0"
            :step="0.5"
            :placeholder="t('reminders.intervalPh', { n: '2.5' })"
            :hint="t('reminders.feed.hint')"
            @update:model-value="(v) => setIntervalReminder('feed', v)"
            @change="persistReminders"
          />
          <ReminderParam
            v-else-if="r.type === 'sleep'"
            mode="time"
            :label="t('reminders.sleepTimeLabel')"
            :model-value="reminders.sleep.time"
            :placeholder="t('common.selectTime')"
            @update:model-value="setSleepTime"
            @change="persistReminders"
          />
          <ReminderParam
            v-if="r.type === 'sleep' && reminders.sleep.enabled"
            mode="interval"
            :label="t('reminders.intervalLabel')"
            :model-value="reminders.sleep.intervalHours"
            :min="0"
            :step="1"
            :placeholder="t('reminders.intervalPh', { n: '4' })"
            :hint="t('reminders.sleep.hint')"
            @update:model-value="(v) => setIntervalReminder('sleep', v)"
            @change="persistReminders"
          />
          <ReminderParam
            v-else-if="r.type === 'medication'"
            mode="interval"
            :label="t('reminders.intervalLabel')"
            :model-value="reminders.medication.intervalHours"
            :min="1"
            :step="1"
            :placeholder="t('reminders.intervalPh', { n: '6' })"
            :hint="t('reminders.medication.hint')"
            @update:model-value="(v) => setIntervalReminder('medication', v)"
            @change="persistReminders"
          />
          <ReminderParam
            v-else-if="r.type === 'diaper'"
            mode="interval"
            :label="t('reminders.intervalLabel')"
            :model-value="reminders.diaper.intervalHours"
            :min="1"
            :step="1"
            :placeholder="t('reminders.intervalPh', { n: '6' })"
            :hint="t('reminders.diaper.hint')"
            @update:model-value="(v) => setIntervalReminder('diaper', v)"
            @change="persistReminders"
          />
        </div>
      </div>

      <!-- 免打扰时段：区间内不发系统通知，页面内提醒条保留 -->
      <div class="reminder-block">
        <div class="reminder-row">
          <div class="reminder-info">
            <p class="reminder-title">{{ t('reminders.quietTitle') }}</p>
            <p class="reminder-sub">{{ t('reminders.quietSub') }}</p>
          </div>
          <button
            class="switch"
            :class="{ on: reminders.quiet.enabled }"
            role="switch"
            :aria-checked="reminders.quiet.enabled"
            @click="toggleQuiet"
          >
            <span class="switch-knob"></span>
          </button>
        </div>
        <div v-if="reminders.quiet.enabled" class="reminder-param">
          <ReminderParam
            mode="time"
            :label="t('reminders.quietStart')"
            :model-value="reminders.quiet.start"
            :placeholder="t('common.selectTime')"
            @update:model-value="(v) => setQuietTime('start', v)"
            @change="persistReminders"
          />
          <ReminderParam
            mode="time"
            :label="t('reminders.quietEnd')"
            :model-value="reminders.quiet.end"
            :placeholder="t('common.selectTime')"
            @update:model-value="(v) => setQuietTime('end', v)"
            @change="persistReminders"
          />
        </div>
      </div>

      <!-- 按月龄推荐喂奶间隔 -->
      <button class="btn btn-outline btn-block" @click="applyAgeRecommendation">
        {{ t('settings.recommendInterval', { hours: recommendedHours }) }}
      </button>
    </div>

    <!-- 分享给朋友 -->
    <p class="section-title">{{ t('settings.shareSection') }}</p>
    <div class="card">
      <p class="data-tip">{{ t('settings.shareTip') }}</p>
      <button class="btn btn-primary btn-block" @click="handleShare">{{ t('settings.shareBtn') }}</button>
      <p v-if="shareFeedback" class="export-ok">{{ shareFeedback }}</p>
    </div>

    <!-- 数据管理 -->
    <p class="section-title">{{ t('settings.dataManage') }}</p>
    <div class="card">
      <p class="data-tip">{{ t('settings.dataTip') }}</p>
      <div class="data-counts">
        <span>{{ t('log.filters.feeding') }} {{ t('common.records', { n: recordCounts.feedings }) }}</span>
        <span>{{ t('log.filters.diaper') }} {{ t('common.records', { n: recordCounts.diapers }) }}</span>
        <span>{{ t('log.filters.pumping') }} {{ t('common.records', { n: recordCounts.pumpings }) }}</span>
        <span>{{ t('log.filters.sleep') }} {{ t('common.records', { n: recordCounts.sleeps }) }}</span>
        <span>{{ t('log.filters.growth') }} {{ t('common.records', { n: recordCounts.growths }) }}</span>
        <span>{{ t('log.filters.solidFood') }} {{ t('common.records', { n: recordCounts.solidFoods }) }}</span>
        <span>{{ t('log.filters.medication') }} {{ t('common.records', { n: recordCounts.medications }) }}</span>
        <span>{{ t('log.filters.vaccination') }} {{ t('common.records', { n: recordCounts.vaccinations }) }}</span>
        <span>{{ t('log.filters.temperature') }} {{ t('common.records', { n: recordCounts.temperatures }) }}</span>
        <span>{{ t('log.filters.milestone') }} {{ t('common.records', { n: recordCounts.milestones }) }}</span>
      </div>
      <p class="data-tip">{{ t('settings.jsonTip') }}</p>
      <p class="data-tip">
        {{ lastBackupAt ? t('settings.lastBackup', { date: formatDate(lastBackupAt) }) : t('settings.neverBackup') }}
      </p>
      <div class="reminder-block backup-remind">
        <div class="reminder-row">
          <div class="reminder-info">
            <p class="reminder-title">{{ t('settings.backupRemindTitle') }}</p>
            <p class="reminder-sub">{{ t('settings.backupRemindSub') }}</p>
          </div>
          <button
            class="switch"
            :class="{ on: backupRemindEnabled }"
            role="switch"
            :aria-checked="backupRemindEnabled"
            @click="toggleBackupRemind"
          >
            <span class="switch-knob"></span>
          </button>
        </div>
      </div>
      <button class="btn btn-primary btn-block" @click="handleExportJson">{{ t('settings.exportJson') }}</button>
      <button class="btn btn-outline btn-block" :disabled="jsonBusy" @click="jsonFileRef?.click()">
        {{ t('settings.importJson') }}
      </button>
      <input ref="jsonFileRef" type="file" accept=".json,application/json" hidden @change="handleJsonFile" />
      <button class="btn btn-primary btn-block" :disabled="activeBaby === undefined" @click="handleExportBabyCsv">
        <span class="btn-label">{{
          activeBaby ? t('settings.exportBabyCsv', { name: activeBaby.name }) : t('common.noBaby')
        }}</span>
      </button>
      <button class="btn btn-outline btn-block" @click="handleExportAllCsv">{{ t('settings.exportAllCsv') }}</button>
      <button class="btn btn-outline btn-block" :disabled="importBusy" @click="importFileRef?.click()">
        {{ importBusy ? t('common.importing') : t('common.importCsv') }}
      </button>
      <input ref="importFileRef" type="file" accept=".csv,text/csv" hidden @change="handleImportFile" />
      <p v-if="exportSuccess" class="export-ok">{{ t('settings.exportOk') }}</p>
      <button class="btn btn-danger-soft btn-block" @click="clearAllConfirm = true">
        {{ t('settings.clearAll') }}
      </button>
    </div>

    <!-- 关于 -->
    <p class="section-title">{{ t('settings.about') }}</p>
    <div class="card">
      <p class="about-text">{{ t('settings.aboutText1') }}</p>
      <p class="about-text">{{ t('settings.aboutText2') }}</p>
      <p class="about-text">{{ t('settings.aboutText3') }}</p>
      <p class="about-text muted">{{ t('settings.aboutMuted', { version: APP_VERSION }) }}</p>
      <a
        class="about-github"
        href="https://github.com/LostBeanBun/babysitter"
        target="_blank"
        rel="noopener noreferrer"
        :title="t('settings.github')"
        :aria-label="t('settings.github')"
      >
        <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path
            d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"
          />
        </svg>
        <span>{{ t('settings.github') }}</span>
      </a>
    </div>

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

    <!-- 从 JSON 备份恢复确认 -->
    <ConfirmModal
      :show="jsonImportPending !== null"
      :title="t('settings.restoreConfirmTitle')"
      :text="t('settings.restoreConfirmText')"
      :confirm-label="t('settings.confirmRestore')"
      :busy="jsonBusy"
      @close="jsonImportPending = null"
      @confirm="confirmJsonImport"
    />

    <!-- 清空数据确认 -->
    <ConfirmModal
      :show="clearAllConfirm"
      :title="t('settings.clearConfirmTitle')"
      :text="t('settings.clearConfirmText')"
      :confirm-label="t('settings.confirmClear')"
      :busy="clearBusy"
      @close="clearAllConfirm = false"
      @confirm="confirmClearAll"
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

.data-tip {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: var(--space-2);
  line-height: 1.6;
}

/* 提醒配置作用域提示：紧跟在说明下方，与权限状态行留出间距 */
.reminder-scope {
  margin-top: calc(-1 * var(--space-1));
  color: var(--text-secondary);
}

/* 通知权限状态行：颜色区分可用 / 待授权 / 被拒绝 / 不支持 */
.notify-status {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: var(--space-3);
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  font-size: var(--fs-sm);
  line-height: 1.5;
  background: var(--surface-2);
  color: var(--text-secondary);
}

.notify-dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  background: currentColor;
}

.notify-status--ok {
  color: var(--accent-green);
  background: var(--accent-green-soft);
}

.notify-status--warn {
  color: var(--accent-yellow);
  background: var(--accent-yellow-soft);
}

.notify-status--danger {
  color: var(--danger);
  background: var(--danger-soft);
}

.notify-status--muted {
  color: var(--text-muted);
  background: var(--surface-2);
}

.reminder-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.reminder-info {
  flex: 1;
  min-width: 0;
}

.reminder-title {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--text);
}

.reminder-sub {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-top: 3px;
  line-height: 1.5;
}

.reminder-hint {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  margin-top: 10px;
  line-height: 1.7;
}

.reminder-block {
  padding: var(--space-1) 0 10px;
}

.reminder-block + .reminder-block {
  border-top: 1px dashed var(--border);
  padding-top: 10px;
}

/* 数据管理卡里的「首页备份提醒」开关：与上方「上次备份」文案拉开距离 */
.backup-remind {
  margin-top: 10px;
  padding: 0;
}

.reminder-param {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: var(--space-2);
  padding: var(--space-2) 10px;
  background: var(--surface-2);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
}

.switch {
  position: relative;
  width: 48px;
  height: 28px;
  min-height: 0; /* 覆盖全局 button 的 min-height:44px，保持开关比例 */
  border-radius: var(--radius-pill);
  border: none;
  background: var(--track-off);
  transition: background var(--dur-slow) var(--ease-out);
  flex-shrink: 0;
  cursor: pointer;
  padding: 0;
}

.switch.on {
  background: var(--primary);
}

.switch-knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  transition: transform var(--dur-enter) var(--spring);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.switch.on .switch-knob {
  transform: translateX(20px);
}

.data-counts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.data-counts span {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--surface-translucent);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  border: 1px solid var(--glass-border);
  padding: var(--space-1) 11px;
  border-radius: var(--radius-pill);
}

.btn-block {
  margin-top: 10px;
}

.btn-block .btn-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.export-ok {
  font-size: var(--fs-sm);
  color: var(--accent-green);
  text-align: center;
  margin-top: var(--space-2);
}

.about-text {
  font-size: var(--fs-13);
  color: var(--text-secondary);
  line-height: 1.8;
}

.about-text.muted {
  color: var(--text-muted);
  font-size: var(--fs-sm);
}

.about-github {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: var(--fs-13);
  color: var(--text-secondary);
  text-decoration: none;
  transition:
    color var(--dur-base) var(--ease-out),
    transform var(--dur-slow) var(--spring);
}

.about-github:hover {
  color: var(--primary);
}

.about-github:active {
  transform: scale(var(--tap-scale));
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
