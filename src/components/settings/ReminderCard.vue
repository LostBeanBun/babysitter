<script setup lang="ts">
/**
 * 设置页「提醒设置」卡片：各类提醒开关、参数、免打扰时段与月龄推荐。
 * 配置按宝宝独立存储，切换宝宝时重新载入。
 */
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBabyStore } from '@/stores/baby'
import { MS_PER_HOUR } from '@/constants'
import { recommendedIntervalMs } from '@/utils/feedingGuide'
import {
  loadReminders,
  saveReminders,
  clampIntervalHours,
  type ReminderConfig,
  type ReminderType,
} from '@/utils/reminderScheduler'
import { getNotifyStatus, requestNotifyPermission, type NotifyStatus } from '@/services/notification'
import { showToast } from '@/composables/useToast'
import ReminderParam from '@/components/settings/ReminderParam.vue'
import type { Baby } from '@/types'

const props = defineProps<{ activeBaby: Baby | null }>()

const { t } = useI18n()
const babyStore = useBabyStore()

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
const recommendedHours = computed(() => recommendedIntervalMs(props.activeBaby ?? undefined) / MS_PER_HOUR)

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

onMounted(() => {
  refreshNotifyStatus()
  document.addEventListener('visibilitychange', refreshNotifyStatus)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', refreshNotifyStatus)
})
</script>

<template>
  <div class="card">
    <p class="data-tip">{{ t('settings.reminderTip') }}</p>
    <p class="data-tip reminder-scope">
      {{
        props.activeBaby
          ? t('settings.reminderScope', { name: props.activeBaby.name })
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
</template>

<style scoped>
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

.notify-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: var(--space-1) 0 var(--space-3);
  padding: var(--space-1) 10px;
  border-radius: var(--radius-sm);
  font-size: var(--fs-xs);
  font-weight: 600;
  background: var(--surface-2);
  color: var(--text-muted);
}

.notify-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}

.notify-text {
  line-height: 1.5;
}

.notify-status--ok {
  color: var(--accent-green);
  background: var(--accent-green-soft);
}

.notify-status--warn {
  color: var(--accent-orange);
  background: var(--accent-orange-soft);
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

.reminder-block {
  padding: var(--space-1) 0 10px;
}

.reminder-block + .reminder-block {
  border-top: 1px dashed var(--border);
  padding-top: 10px;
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

.btn-block {
  margin-top: 10px;
}
</style>
