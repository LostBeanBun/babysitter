/**
 * 首页快捷记录：固定顺序的记录按钮、图标与奶睡一键入口。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import { KIND_META } from '@/constants'
import QuickActions from './QuickActions.vue'

const t = (key: string) => i18n.global.t(key)

const QUICK = ['pumping', 'growth', 'solidFood', 'medication', 'vaccination', 'temperature', 'milestone'] as const

let wrapper: VueWrapper | null = null

async function mountActions(): Promise<VueWrapper> {
  wrapper = mount(QuickActions, {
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

describe('QuickActions', () => {
  it('按固定顺序渲染记录按钮与图标', async () => {
    await mountActions()
    const buttons = Array.from(document.body.querySelectorAll('.quick-btn'))
    expect(buttons).toHaveLength(QUICK.length)
    buttons.forEach((btn, i) => {
      const kind = QUICK[i]!
      expect(btn.textContent).toContain(t(KIND_META[kind].labelKey))
      expect(btn.textContent).toContain(KIND_META[kind].icon)
    })
    expect(document.body.querySelector('.quick-btn.pump')).not.toBeNull()
  })

  it('点击每个按钮派发对应记录类型', async () => {
    await mountActions()
    const buttons = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.quick-btn'))
    buttons.forEach((btn) => btn.click())
    const added = wrapper!.emitted('add') as unknown[][]
    expect(added.map((e) => e[0])).toEqual([...QUICK])
  })

  it('奶睡一键派发 sleepFeed', async () => {
    await mountActions()
    const btn = document.body.querySelector<HTMLButtonElement>('.sleep-feed-btn')!
    expect(btn.textContent).toContain(t('dashboard.sleepFeedButton'))
    btn.click()
    expect(wrapper!.emitted('sleepFeed')).toHaveLength(1)
  })
})
