/**
 * 提醒设置卡片：配置作用域提示、开关持久化与通知权限状态色调。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import ReminderCard from './ReminderCard.vue'
import { DEFAULT_REMINDERS, type ReminderConfig } from '@/utils/reminderScheduler'

const {
  loadReminders,
  saveReminders,
  getNotifyStatus,
  requestNotifyPermission,
  showReminderNotification,
  showToast,
  babyStore,
} = vi.hoisted(() => ({
  loadReminders: vi.fn(),
  saveReminders: vi.fn(),
  getNotifyStatus: vi.fn(() => 'default'),
  requestNotifyPermission: vi.fn(async () => 'granted'),
  showReminderNotification: vi.fn(async () => {}),
  showToast: vi.fn(),
  babyStore: { activeBabyId: 1 as number | null },
}))

vi.mock('@/utils/reminderScheduler', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/reminderScheduler')>()),
  loadReminders,
  saveReminders,
}))
vi.mock('@/services/notification', () => ({ getNotifyStatus, requestNotifyPermission, showReminderNotification }))
vi.mock('@/composables/useToast', () => ({ showToast }))
vi.mock('@/stores/baby', () => ({ useBabyStore: () => babyStore }))

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

const BABY = {
  id: 1,
  name: '小糯米',
  gender: 'girl' as const,
  birthDate: '2026-01-01',
  avatar: '👶',
  avatarColor: '#F2A28C',
  createdAt: 0,
}

let wrapper: VueWrapper | null = null

function config(): ReminderConfig {
  return structuredClone(DEFAULT_REMINDERS)
}

async function mountCard(activeBaby: typeof BABY | null = BABY): Promise<VueWrapper> {
  wrapper = mount(ReminderCard, {
    props: { activeBaby },
    global: { plugins: [i18n, createPinia()] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function switches(): HTMLButtonElement[] {
  return Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="switch"]'))
}

function testNotifyButton(): HTMLButtonElement {
  const btn = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === t('settings.testNotify'),
  )
  if (!btn) throw new Error('未找到测试通知按钮')
  return btn
}

beforeEach(() => {
  const cfg = config()
  loadReminders.mockReset()
  loadReminders.mockReturnValue(cfg)
  saveReminders.mockReset()
  getNotifyStatus.mockReturnValue('default')
  requestNotifyPermission.mockReset()
  requestNotifyPermission.mockResolvedValue('granted')
  showReminderNotification.mockReset()
  showReminderNotification.mockResolvedValue(undefined)
  showToast.mockReset()
  babyStore.activeBabyId = 1
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('ReminderCard', () => {
  it('显示提醒配置仅对当前宝宝生效', async () => {
    await mountCard()
    expect(document.body.textContent).toContain(t('settings.reminderScope', { name: '小糯米' }))
  })

  it('没有宝宝时提示切换到宝宝后再设置', async () => {
    await mountCard(null)
    expect(document.body.textContent).toContain(t('settings.reminderScopeNoBaby'))
  })

  it('关闭喂奶提醒写入当前宝宝配置', async () => {
    const cfg = config()
    cfg.feed.enabled = true
    loadReminders.mockReturnValue(cfg)
    await mountCard()

    switches()[0]!.click()
    await flushPromises()

    expect(saveReminders).toHaveBeenCalledTimes(1)
    const [saved, babyId] = saveReminders.mock.calls[0]!
    expect((saved as ReminderConfig).feed.enabled).toBe(false)
    expect(babyId).toBe(1)
  })

  it('通知权限被拒绝时状态行使用 danger 色调', async () => {
    getNotifyStatus.mockReturnValue('denied')
    await mountCard()
    const status = document.body.querySelector('[class*="notify-status"]')
    expect(status?.className).toContain('danger')
    expect(document.body.textContent).toContain(t('settings.notifyDenied'))
  })

  it('已授权时发送测试通知并提示成功', async () => {
    await mountCard()
    testNotifyButton().click()
    await flushPromises()

    expect(requestNotifyPermission).toHaveBeenCalledTimes(1)
    expect(showReminderNotification).toHaveBeenCalledWith({
      title: t('settings.testNotifyTitle'),
      body: t('settings.testNotifyBody'),
      tag: 'test-notification',
    })
    expect(showToast).toHaveBeenCalledWith(t('settings.testNotifySent'))
  })

  it.each([
    ['denied', 'settings.notifyDeniedToast'],
    ['unsupported', 'settings.notifyUnsupportedToast'],
    ['ios-install', 'settings.notifyIosToast'],
    ['default', 'settings.notifyDefaultToast'],
  ] as const)('通知不可用（%s）时不发送并给出提示', async (status, key) => {
    requestNotifyPermission.mockResolvedValue(status)
    await mountCard()
    testNotifyButton().click()
    await flushPromises()

    expect(showReminderNotification).not.toHaveBeenCalled()
    expect(showToast).toHaveBeenCalledWith(t(key))
  })
})
