/**
 * 宝宝管理卡片：列表渲染、切换当前宝宝与删除确认。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import type { Baby } from '@/types'
import BabyListCard from './BabyListCard.vue'

const { babyStore } = vi.hoisted(() => ({
  babyStore: {
    babies: [] as Baby[],
    activeBabyId: null as number | null,
    selectBaby: vi.fn(),
    deleteBaby: vi.fn(async () => {}),
    addBaby: vi.fn(async () => 1),
    updateBaby: vi.fn(async () => {}),
  },
}))

vi.mock('@/stores/baby', () => ({ useBabyStore: () => babyStore }))

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

const BABIES: Baby[] = [
  {
    id: 1,
    name: '小糯米',
    gender: 'girl',
    birthDate: '2026-01-01',
    avatar: '👶',
    avatarColor: '#F2A28C',
    createdAt: 0,
  },
  {
    id: 2,
    name: '小豆',
    gender: 'boy',
    birthDate: '2026-02-01',
    avatar: '🐭',
    avatarColor: '#8FB8D8',
    createdAt: 1,
  },
]

let wrapper: VueWrapper | null = null

async function mountCard(): Promise<VueWrapper> {
  wrapper = mount(BabyListCard, {
    global: { plugins: [i18n, createPinia()] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function bodyButton(text: string): HTMLButtonElement {
  const btn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes(text))
  if (!btn) throw new Error(`未找到按钮：${text}`)
  return btn as HTMLButtonElement
}

beforeEach(() => {
  babyStore.babies = structuredClone(BABIES)
  babyStore.activeBabyId = 1
  babyStore.selectBaby.mockClear()
  babyStore.deleteBaby.mockClear()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('BabyListCard', () => {
  it('渲染宝宝列表并标记当前宝宝', async () => {
    await mountCard()
    const text = document.body.textContent ?? ''
    expect(text).toContain('小糯米')
    expect(text).toContain('小豆')
    expect(text).toContain(`${t('common.current')}`)
    expect(document.body.querySelectorAll('[class*="baby-item"]')).toHaveLength(2)
  })

  it('点击宝宝切换当前宝宝', async () => {
    await mountCard()
    const items = document.body.querySelectorAll<HTMLElement>('[class*="baby-item"]')
    items[1]!.click()
    await flushPromises()
    expect(babyStore.selectBaby).toHaveBeenCalledWith(2)
  })

  it('删除宝宝需二次确认', async () => {
    await mountCard()
    bodyButton('🗑️').click()
    await flushPromises()
    expect(babyStore.deleteBaby).not.toHaveBeenCalled()

    bodyButton(t('log.confirmDelete')).click()
    await flushPromises()
    expect(babyStore.deleteBaby).toHaveBeenCalledWith(1)
  })
})
