/**
 * 今日照护单行：图标 / 类别 / 数值 / 提示 / 补充信息与点击事件。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import CareRow from './CareRow.vue'

let wrapper: VueWrapper | null = null

async function mountRow(props: Record<string, unknown> = {}): Promise<VueWrapper> {
  wrapper = mount(CareRow, {
    props: {
      icon: '🍼',
      tone: 'feed',
      label: '喂养',
      value: '1 小时 20 分钟前',
      hint: '约 3 小时一次',
      ...props,
    },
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

describe('CareRow', () => {
  it('渲染图标、类别、数值与提示', async () => {
    await mountRow()
    expect(document.body.textContent).toContain('🍼')
    expect(document.body.textContent).toContain('喂养')
    expect(document.body.textContent).toContain('1 小时 20 分钟前')
    expect(document.body.textContent).toContain('约 3 小时一次')
    expect(document.body.querySelector('[class*="care-icon--feed"]')).not.toBeNull()
  })

  it('meta 有值时展示补充行，undefined 时隐藏', async () => {
    await mountRow({ meta: '今日 3 次' })
    expect(document.body.textContent).toContain('今日 3 次')
    wrapper!.unmount()
    await mountRow({ meta: undefined })
    expect(document.body.querySelector('[class*="care-meta"]')).toBeNull()
  })

  it('live / attention 附加对应色调类名', async () => {
    await mountRow({ live: true })
    expect(document.body.querySelector('[class*="care-value"]')!.className).toContain(
      'care-value--live',
    )
    wrapper!.unmount()
    await mountRow({ attention: true })
    expect(document.body.querySelector('[class*="care-value"]')!.className).toContain(
      'care-value--attention',
    )
  })

  it('点击整行发出 select', async () => {
    await mountRow()
    document.body.querySelector<HTMLButtonElement>('button')!.click()
    expect(wrapper!.emitted('select')).toHaveLength(1)
  })
})
