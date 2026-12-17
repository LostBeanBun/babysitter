/**
 * 统计页「总览」卡片：指标汇总与区间小结。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import type { RangeAggregate, RecordDatasets } from '@/services/stats'
import type { GrowthRecord } from '@/types'
import SummaryCard from './SummaryCard.vue'

const { buildRangeInsight, growthState } = vi.hoisted(() => ({
  buildRangeInsight: vi.fn(),
  growthState: { growths: [] as GrowthRecord[] },
}))

vi.mock('@/services/insights', () => ({ buildRangeInsight }))
vi.mock('@/stores/growth', () => ({ useGrowthStore: () => growthState }))

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

const NOW = new Date(2026, 0, 8, 12, 0).getTime()
const RANGE_START = new Date(2026, 0, 1).getTime()
const RANGE_END = new Date(2026, 0, 8).getTime()

const DATASETS: RecordDatasets = {
  feedings: [],
  diapers: [],
  pumpings: [],
  sleeps: [],
  solidFoods: [],
  medications: [],
  temperatures: [],
}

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

async function mountCard(props: { rangeKey?: string } = {}): Promise<VueWrapper> {
  wrapper = mount(SummaryCard, {
    props: {
      datasets: DATASETS,
      aggregate: aggregate(),
      rangeKey: props.rangeKey ?? '7d',
      rangeLabel: '近 7 天',
      rangeStart: RANGE_START,
      rangeEnd: RANGE_END,
      now: NOW,
    },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function stubReducedMotion(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }))
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('cancelAnimationFrame', () => {})
}

beforeEach(() => {
  stubReducedMotion()
  growthState.growths = [
    {
      id: 1,
      babyId: 1,
      date: RANGE_START + 86400_000,
      weight: 6.2,
      createdAt: 0,
      updatedAt: 0,
    },
  ]
  buildRangeInsight.mockReturnValue({
    items: [
      { key: 'feed', tone: 'up', change: 12, currentDaily: 2.4, previousDaily: 2.1 },
      { key: 'milk', tone: 'steady', change: null, currentDaily: 100, previousDaily: 100 },
    ],
  })
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('SummaryCard', () => {
  it('渲染区间副标题与全部汇总指标', async () => {
    await mountCard()
    const sub = document.body.querySelector('[class*="overview-sub"]')
    expect(sub?.textContent).toContain('7')
    expect(document.body.querySelectorAll('[class*="summary-item"]')).toHaveLength(10)
    const text = document.body.textContent ?? ''
    expect(text).toContain(t('stats.summary.totalMilk'))
    expect(text).toContain(t('stats.summary.sleepMs'))
    expect(text).toContain(t('stats.summary.temperature'))
    // 成长记录项取区间内条数，副标题为区间名
    expect(text).toContain(t('common.records', { n: 1 }))
  })

  it('区间小结按 tone 展示，文案带变化百分比', async () => {
    await mountCard()
    const items = Array.from(document.body.querySelectorAll('[class*="insight-item"]'))
    expect(items).toHaveLength(2)
    expect(items[0]!.className).toContain('up')
    expect(items[0]!.textContent).toContain(t('stats.insights.feed.up', { percent: 12 }))
    expect(items[1]!.className).toContain('steady')
    expect(items[1]!.textContent).toContain(t('stats.insights.milk.steady'))
  })

  it('「全部」区间不展示区间小结', async () => {
    await mountCard({ rangeKey: 'all' })
    expect(document.body.querySelectorAll('[class*="insight-item"]')).toHaveLength(0)
    expect(buildRangeInsight).not.toHaveBeenCalled()
  })
})
