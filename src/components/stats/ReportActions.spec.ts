/**
 * 儿保报告操作：导出按钮、分享按钮与导出数据来源。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import type { RangeAggregate } from '@/services/stats'
import type { Baby, GrowthRecord } from '@/types'
import ReportActions from './ReportActions.vue'

const { exportReportPng, showToast, babyState, growthState } = vi.hoisted(() => ({
  exportReportPng: vi.fn<(data: Record<string, unknown>, filename: string) => Promise<void>>(),
  showToast: vi.fn(),
  babyState: { babies: [] as Baby[], activeBabyId: 1 as number | null },
  growthState: { growths: [] as GrowthRecord[] },
}))

vi.mock('@/services/report', () => ({ exportReportPng, buildReportBlob: vi.fn(async () => new Blob()) }))
vi.mock('@/services/reportShare', () => ({
  canShareReportPng: () => true,
  shareOrDownloadReport: vi.fn(async () => 'shared' as const),
}))
vi.mock('@/composables/useToast', () => ({ showToast }))
vi.mock('@/stores/baby', () => ({ useBabyStore: () => babyState }))
vi.mock('@/stores/growth', () => ({ useGrowthStore: () => growthState }))

const t = (key: string) => i18n.global.t(key)

const NOW = new Date(2026, 0, 8, 12, 0).getTime()

function aggregate(partial: Partial<RangeAggregate> = {}): RangeAggregate {
  return {
    dayCount: 7,
    totalMilkAmount: 700,
    breastMilkAmount: 280,
    formulaAmount: 420,
    feedCount: 14,
    breastCount: 7,
    bottleCount: 7,
    sleepMs: 70 * 3600_000,
    diaperCount: 42,
    wetCount: 28,
    dirtyCount: 14,
    pumpAmount: 240,
    pumpCount: 4,
    pumpMs: 80 * 60_000,
    solidFoodCount: 6,
    medicationCount: 2,
    temperatureCount: 1,
    ...partial,
  }
}

let wrapper: VueWrapper | null = null

async function mountActions(): Promise<VueWrapper> {
  wrapper = mount(ReportActions, {
    props: {
      aggregate: aggregate(),
      rangeLabel: '近 7 天',
      rangeStart: new Date(2026, 0, 1).getTime(),
      rangeEnd: new Date(2026, 0, 8).getTime(),
      now: NOW,
    },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  exportReportPng.mockClear()
  showToast.mockClear()
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('ReportActions', () => {
  it('渲染导出与分享按钮', async () => {
    await mountActions()
    expect(document.body.textContent).toContain(t('stats.exportReport'))
    expect(document.body.textContent).toContain(t('stats.shareReport'))
  })

  it('导出报告携带标题、区间与 6 项指标', async () => {
    babyState.babies = [
      {
        id: 1,
        name: '小糯米',
        gender: 'girl',
        birthDate: '2025-11-01',
        avatar: '👶',
        avatarColor: '#F2A28C',
        createdAt: 0,
      },
    ]
    await mountActions()
    const btn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(t('stats.exportReport')),
    )!
    btn.click()
    await flushPromises()
    expect(exportReportPng).toHaveBeenCalledTimes(1)
    const data = exportReportPng.mock.calls[0][0] as Record<string, unknown>
    expect(data.title).toBe(t('stats.report.title'))
    expect((data.metrics as unknown[]).length).toBe(6)
    expect(data.rangeLine).toContain('近 7 天')
    expect(showToast).toHaveBeenCalledWith(t('stats.report.exported'), { duration: 4000 })
  })
})
