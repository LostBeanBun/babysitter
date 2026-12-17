<script setup lang="ts">
/**
 * 设置页「数据管理」卡片：记录计数、JSON 备份 / 恢复、CSV 导入导出与清空数据。
 * 从 SettingsView 拆出，导出当前宝宝 CSV 需要父级传入 activeBaby。
 */
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { countAllRecords, clearAllData } from '@/db'
import { exportBabyCsvs, exportAllBabiesCsv, importAllCsv } from '@/services/export'
import {
  exportJsonBackup,
  getLastBackupAt,
  getStorageStatus,
  importJsonBackup,
  isBackupRemindEnabled,
  parseBackup,
  requestPersistentStorage,
  setBackupRemindEnabled,
  summarizeBackup,
  type BackupSummary,
  type StorageStatus,
} from '@/services/backup'
import { formatBytes, formatDate } from '@/utils/format'
import { useBabyStore } from '@/stores/baby'
import { useActiveTimer } from '@/composables/useActiveTimer'
import { showToast } from '@/composables/useToast'
import ConfirmModal from '@/components/settings/ConfirmModal.vue'
import ReminderToggle from '@/components/settings/ReminderToggle.vue'
import type { Baby } from '@/types'

const props = defineProps<{ activeBaby: Baby | null }>()

const { t } = useI18n()
const babyStore = useBabyStore()
const activeTimer = useActiveTimer()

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
const exportSuccess = ref(false)
const importBusy = ref(false)
const importFileRef = ref<HTMLInputElement | null>(null)
const clearAllConfirm = ref(false)
const clearBusy = ref(false)

// —— JSON 全量备份 / 恢复 ——
const lastBackupAt = ref<number | null>(getLastBackupAt())
const jsonFileRef = ref<HTMLInputElement | null>(null)
/** 已选择并通过校验的备份文件 + 内容摘要（确认弹窗展示） */
const jsonImportPending = ref<{ file: File; summary: BackupSummary } | null>(null)
const jsonBusy = ref(false)
/** 首页备份提醒开关（关闭后永久不再提示，可随时再打开） */
const backupRemindEnabled = ref(isBackupRemindEnabled())

// —— 本地存储状态 ——
const storage = ref<StorageStatus | null>(null)
const storageBusy = ref(false)

async function refreshStorageStatus() {
  storage.value = await getStorageStatus()
}

onMounted(async () => {
  recordCounts.value = await countAllRecords()
  await refreshStorageStatus()
})

const storageUsageText = computed(() => {
  const current = storage.value
  if (!current) return ''
  if (!current.supported) return t('settings.storageUnsupported')
  return t('settings.storageUsage', { used: formatBytes(current.usage), quota: formatBytes(current.quota) })
})

const storagePersistText = computed(() => {
  const current = storage.value
  if (!current?.supported) return ''
  return current.persisted ? t('settings.storagePersisted') : t('settings.storageNotPersisted')
})

async function enablePersistentStorage() {
  if (storageBusy.value) return
  storageBusy.value = true
  try {
    const ok = await requestPersistentStorage()
    showToast(t(ok ? 'settings.storagePersistSuccess' : 'settings.storagePersistFailed'), {
      duration: ok ? 3000 : 5000,
    })
    await refreshStorageStatus()
  } finally {
    storageBusy.value = false
  }
}

function toggleBackupRemind() {
  backupRemindEnabled.value = !backupRemindEnabled.value
  setBackupRemindEnabled(backupRemindEnabled.value)
}

function flashExportSuccess() {
  exportSuccess.value = true
  setTimeout(() => (exportSuccess.value = false), 3000)
}

async function handleExportBabyCsv() {
  const baby = props.activeBaby
  if (!baby) return
  await exportBabyCsvs(baby)
  flashExportSuccess()
}

async function handleExportAllCsv() {
  await exportAllBabiesCsv()
  flashExportSuccess()
}

async function handleExportJson() {
  try {
    await exportJsonBackup()
    lastBackupAt.value = getLastBackupAt()
    flashExportSuccess()
  } catch {
    showToast(t('settings.backupFailed'))
  }
}

/** 选择备份文件后先校验并生成摘要；非法文件当场提示，不进入确认弹窗 */
async function handleJsonFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const summary = summarizeBackup(parseBackup(await file.text()))
    jsonImportPending.value = { file, summary }
  } catch (e) {
    showToast(restoreErrorMessage(e), { duration: 5000 })
  }
}

/** 备份文件校验错误码 → 文案（服务层抛出的是错误码字符串） */
function restoreErrorMessage(e: unknown): string {
  if (e === 'invalidJson') return t('settings.restoreInvalid')
  if (e === 'notBackup') return t('settings.restoreNotBackup')
  if (e === 'tooNew') return t('settings.restoreTooNew')
  return t('settings.restoreFailed')
}

/** 恢复确认文案：先展示备份内容，再说明覆盖与自动备份 */
const restoreConfirmText = computed(() => {
  const pending = jsonImportPending.value
  if (!pending) return t('settings.restoreConfirmText')
  const at = pending.summary.exportedAt ? new Date(pending.summary.exportedAt).getTime() : NaN
  const date = Number.isFinite(at) ? formatDate(at) : '—'
  return [
    t('settings.backupPreview', {
      babies: pending.summary.babies,
      records: pending.summary.records,
    }),
    t('settings.backupExportedAt', { date }),
    t('settings.restoreConfirmText'),
  ].join('\n')
})

async function confirmJsonImport() {
  const pending = jsonImportPending.value
  if (!pending) return
  jsonBusy.value = true
  try {
    const result = await importJsonBackup(pending.file)
    activeTimer.reset()
    lastBackupAt.value = getLastBackupAt()
    recordCounts.value = await countAllRecords()
    await refreshStorageStatus()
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
    await refreshStorageStatus()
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
    activeTimer.reset()
    // 同步重置内存中的当前宝宝，避免残留旧 id 在后续导入时"巧合命中"
    babyStore.activeBabyId = null
    localStorage.removeItem('babysitter.activeBabyId')
    recordCounts.value = { ...EMPTY_COUNTS }
    await refreshStorageStatus()
    clearAllConfirm.value = false
  } finally {
    clearBusy.value = false
  }
}
</script>

<template>
  <div class="card">
    <p class="data-tip">{{ t('settings.dataTip') }}</p>
    <div v-if="storage" class="storage-status">
      <p class="storage-line">
        <span class="storage-label">{{ t('settings.storageTitle') }}</span>
        <span class="storage-value">{{ storageUsageText }}</span>
      </p>
      <p v-if="storagePersistText" class="data-tip storage-persist">{{ storagePersistText }}</p>
      <button
        v-if="storage?.supported && !storage.persisted"
        class="btn btn-outline btn-block"
        :disabled="storageBusy"
        @click="enablePersistentStorage"
      >
        {{ t('settings.storagePersist') }}
      </button>
    </div>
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
      <ReminderToggle
        :title="t('settings.backupRemindTitle')"
        :sub="t('settings.backupRemindSub')"
        :enabled="backupRemindEnabled"
        @toggle="toggleBackupRemind"
      />
    </div>
    <button class="btn btn-primary btn-block" @click="handleExportJson">{{ t('settings.exportJson') }}</button>
    <button class="btn btn-outline btn-block" :disabled="jsonBusy" @click="jsonFileRef?.click()">
      {{ t('settings.importJson') }}
    </button>
    <input ref="jsonFileRef" type="file" accept=".json,application/json" hidden @change="handleJsonFile" />
    <button class="btn btn-primary btn-block" :disabled="activeBaby == null" @click="handleExportBabyCsv">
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

    <!-- 从 JSON 备份恢复确认 -->
    <ConfirmModal
      :show="jsonImportPending !== null"
      :title="t('settings.restoreConfirmTitle')"
      :text="restoreConfirmText"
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
.data-tip {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: var(--space-2);
  line-height: 1.6;
}

/* 本地存储状态：用量 + 持久化说明，未开启时提供手动申请入口 */
.storage-status {
  padding: 10px 12px;
  margin-bottom: 14px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}

.storage-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: var(--fs-sm);
  line-height: 1.5;
}

.storage-label {
  color: var(--text-secondary);
  font-weight: 600;
  flex-shrink: 0;
}

.storage-value {
  color: var(--text);
  text-align: right;
  overflow-wrap: anywhere;
}

.storage-persist {
  margin: 6px 0 0;
}

.storage-status .btn-block {
  margin-top: 10px;
}

.reminder-block {
  padding: var(--space-1) 0 10px;
}

/* 数据管理卡里的「首页备份提醒」开关：与上方「上次备份」文案拉开距离 */
.backup-remind {
  margin-top: 10px;
  padding: 0;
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
</style>
