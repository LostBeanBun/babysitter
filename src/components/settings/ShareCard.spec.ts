/**
 * 设置页分享卡片：系统分享、取消、剪贴板降级与失败提示。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import i18n from '@/i18n'
import ShareCard from './ShareCard.vue'

const { copyText } = vi.hoisted(() => ({ copyText: vi.fn(async () => true) }))
vi.mock('@/utils/clipboard', () => ({ copyText }))

const t = (key: string) => i18n.global.t(key)
const shareUrl = () => `${window.location.origin}${window.location.pathname}`

function setShare(impl: (() => Promise<void>) | undefined) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: impl })
}

function mountCard() {
  return mount(ShareCard, { global: { plugins: [i18n] } })
}

beforeEach(() => {
  copyText.mockReset()
  copyText.mockResolvedValue(true)
  setShare(undefined)
})

afterEach(() => {
  setShare(undefined)
  vi.restoreAllMocks()
})

describe('ShareCard', () => {
  it('系统分享可用时调用 share，且不再走剪贴板', async () => {
    const share = vi.fn(async () => {})
    setShare(share)
    const wrapper = mountCard()
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(share).toHaveBeenCalledWith({
      title: t('settings.shareTitle'),
      text: `${t('settings.shareText')} ${shareUrl()}`,
      url: shareUrl(),
    })
    expect(copyText).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain(t('common.copied'))
  })

  it('用户取消系统分享时不降级复制', async () => {
    setShare(
      vi.fn(async () => {
        throw Object.assign(new Error('cancel'), { name: 'AbortError' })
      }),
    )
    const wrapper = mountCard()
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(copyText).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain(t('settings.shareFallback'))
  })

  it('不支持系统分享时复制链接并提示', async () => {
    const wrapper = mountCard()
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(copyText).toHaveBeenCalledWith(`${t('settings.shareText')} ${shareUrl()}`)
    expect(wrapper.text()).toContain(t('common.copied'))
  })

  it('复制失败时展示可手动复制的链接', async () => {
    copyText.mockResolvedValue(false)
    const wrapper = mountCard()
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(`${t('settings.shareFallback')} ${shareUrl()}`)
  })
})
