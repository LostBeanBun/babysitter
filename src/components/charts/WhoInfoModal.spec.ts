/**
 * WHO 生长曲线说明弹窗：标题、五档百分位说明、范围提示与关闭事件。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import WhoInfoModal from './WhoInfoModal.vue'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | null = null

async function mountModal(show = true): Promise<VueWrapper> {
  wrapper = mount(WhoInfoModal, {
    props: { show },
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

describe('WhoInfoModal', () => {
  it('show=false 时不展示内容', async () => {
    await mountModal(false)
    expect(document.body.textContent).not.toContain(t('stats.whoIntro'))
  })

  it('展示标题、说明与五档百分位', async () => {
    await mountModal()
    expect(document.body.textContent).toContain(t('stats.whoInfoTitle'))
    expect(document.body.textContent).toContain(t('stats.whoIntro'))
    expect(document.body.textContent).toContain(t('stats.whoRange'))
    const rows = Array.from(document.body.querySelectorAll('[class*="who-list"] li'))
    expect(rows).toHaveLength(5)
    expect(rows.map((r) => r.querySelector('b')?.textContent)).toEqual([
      'P3',
      'P15',
      'P50',
      'P85',
      'P97',
    ])
    expect(rows[0]!.textContent).toContain(t('stats.whoP3'))
    expect(rows[4]!.textContent).toContain(t('stats.whoP97'))
  })

  it('Escape 关闭时发出 close', async () => {
    await mountModal()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper!.emitted('close')).toHaveLength(1)
  })
})
