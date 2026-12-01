/**
 * 数据管理卡片：记录计数、当前宝宝 CSV 禁用态与清空数据流程。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import DataManageCard from './DataManageCard.vue'

const { countAllRecords, clearAllData, babyStore } = vi.hoisted(() => ({
  countAllRecords: vi.fn(async () => ({
    feedings: 12,
    diapers: 5,
    pumpings: 2,
    sleeps: 3,
    growths: 1,
    solidFoods: 0,
    medications: 0,
    vaccinations: 0,
    temperatures: 0,
    milestones: 0,
  })),
  clearAllData: vi.fn(async () => {}),
  babyStore: { activeBabyId: 1 as number | null },
}))

vi.mock('@/db', () => ({ countAllRecords, clearAllData }))
vi.mock('@/stores/baby', () => ({ useBabyStore: () => babyStore }))

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

let wrapper: VueWrapper | null = null

async function mountCard(activeBaby: { id: number; name: string } | null): Promise<VueWrapper> {
  wrapper = mount(DataManageCard, {
    props: { activeBaby: activeBaby as never },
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
  countAllRecords.mockClear()
  clearAllData.mockClear()
  babyStore.activeBabyId = 1
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('DataManageCard', () => {
  it('挂载后展示各类型记录计数', async () => {
    await mountCard(null)
    expect(countAllRecords).toHaveBeenCalledTimes(1)
    const text = document.body.textContent ?? ''
    expect(text).toContain(`${t('log.filters.feeding')} ${t('common.records', { n: 12 })}`)
    expect(text).toContain(`${t('log.filters.diaper')} ${t('common.records', { n: 5 })}`)
    expect(text).toContain(`${t('log.filters.growth')} ${t('common.records', { n: 1 })}`)
  })

  it('没有当前宝宝时导出按钮禁用并提示暂无宝宝', async () => {
    await mountCard(null)
    const btn = bodyButton(t('common.noBaby'))
    expect(btn.disabled).toBe(true)
  })

  it('清空数据需二次确认，确认后清空并重置当前宝宝', async () => {
    await mountCard({ id: 1, name: '小糯米' })
    bodyButton(t('settings.clearAll')).click()
    await flushPromises()

    const confirmBtn = bodyButton(t('settings.confirmClear'))
    expect(confirmBtn).toBeTruthy()
    expect(clearAllData).not.toHaveBeenCalled()

    confirmBtn.click()
    await flushPromises()
    expect(clearAllData).toHaveBeenCalledTimes(1)
    expect(babyStore.activeBabyId).toBeNull()
  })
})
