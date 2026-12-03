/**
 * 月报月份切换：标签、上一月 / 下一月 / 回到本月与当月禁用。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import MonthSwitcher from './MonthSwitcher.vue'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | null = null

async function mountSwitcher(isCurrentMonth: boolean): Promise<VueWrapper> {
  wrapper = mount(MonthSwitcher, {
    props: { monthLabel: '2026年12月', isCurrentMonth },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function nav(label: string): HTMLButtonElement {
  return document.body.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('MonthSwitcher', () => {
  it('展示月份标签，当月时禁用下一月且不显示回到本月', async () => {
    await mountSwitcher(true)
    expect(document.body.textContent).toContain('2026年12月')
    expect(nav(t('stats.monthly.nextMonth')).disabled).toBe(true)
    expect(document.body.textContent).not.toContain(t('stats.monthly.backToCurrent'))
  })

  it('上一月 / 下一月分别发出事件', async () => {
    await mountSwitcher(false)
    nav(t('stats.monthly.prevMonth')).click()
    nav(t('stats.monthly.nextMonth')).click()
    expect(wrapper!.emitted('prev')).toHaveLength(1)
    expect(wrapper!.emitted('next')).toHaveLength(1)
  })

  it('非当月展示回到本月并发出 back', async () => {
    await mountSwitcher(false)
    const back = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === t('stats.monthly.backToCurrent'),
    )!
    back.click()
    expect(wrapper!.emitted('back')).toHaveLength(1)
  })
})
