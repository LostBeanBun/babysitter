/**
 * 提醒开关行：标题 / 说明、开关状态与点击事件。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ReminderToggle from './ReminderToggle.vue'

let wrapper: VueWrapper | null = null

async function mountToggle(enabled: boolean): Promise<VueWrapper> {
  wrapper = mount(ReminderToggle, {
    props: { title: '喂养提醒', sub: '超过间隔时提醒', enabled },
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

describe('ReminderToggle', () => {
  it('渲染标题与说明', async () => {
    await mountToggle(false)
    expect(document.body.textContent).toContain('喂养提醒')
    expect(document.body.textContent).toContain('超过间隔时提醒')
  })

  it('开启时附加 on 类并反映 aria-checked', async () => {
    await mountToggle(true)
    const sw = document.body.querySelector<HTMLButtonElement>('[role="switch"]')!
    expect(sw.className).toContain('on')
    expect(sw.getAttribute('aria-checked')).toBe('true')
  })

  it('关闭时不带 on 类且 aria-checked 为 false', async () => {
    await mountToggle(false)
    const sw = document.body.querySelector<HTMLButtonElement>('[role="switch"]')!
    expect(sw.className).not.toContain('on')
    expect(sw.getAttribute('aria-checked')).toBe('false')
  })

  it('点击开关发出 toggle', async () => {
    await mountToggle(false)
    document.body.querySelector<HTMLButtonElement>('[role="switch"]')!.click()
    expect(wrapper!.emitted('toggle')).toHaveLength(1)
  })
})
