/**
 * 通知权限状态行：五种状态的文案与色调。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import type { NotifyStatus } from '@/services/notification'
import NotifyStatusRow from './NotifyStatusRow.vue'

const t = (key: string) => i18n.global.t(key)

const CASES: { status: NotifyStatus; text: string; tone: string }[] = [
  { status: 'granted', text: 'settings.notifyGranted', tone: 'ok' },
  { status: 'default', text: 'settings.notifyDefault', tone: 'warn' },
  { status: 'denied', text: 'settings.notifyDenied', tone: 'danger' },
  { status: 'ios-install', text: 'settings.notifyIosInstall', tone: 'warn' },
  { status: 'unsupported', text: 'settings.notifyUnsupported', tone: 'muted' },
]

let wrapper: VueWrapper | null = null

async function mountRow(status: NotifyStatus): Promise<VueWrapper> {
  wrapper = mount(NotifyStatusRow, {
    props: { status },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('NotifyStatusRow', () => {
  it.each(CASES)('$status 显示对应文案与色调', async ({ status, text, tone }) => {
    await mountRow(status)
    expect(document.body.textContent).toContain(t(text))
    expect(document.body.querySelector('[class*="notify-status"]')!.className).toContain(
      `notify-status--${tone}`,
    )
  })

  it('状态切换后更新文案', async () => {
    await mountRow('granted')
    await wrapper!.setProps({ status: 'denied' })
    await flushPromises()
    expect(document.body.textContent).toContain(t('settings.notifyDenied'))
    expect(document.body.textContent).not.toContain(t('settings.notifyGranted'))
  })
})
