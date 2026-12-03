/**
 * 统计页「趋势」卡片：5 张趋势图配置、成长曲线参数与数据说明。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import type { DayAggregate } from '@/services/stats'
import type { GrowthRecord } from '@/types'
import TrendCard from './TrendCard.vue'

/** useChartTheme 在模块加载时读取 matchMedia，须在 import 前完成桩（vi.hoisted 先于 import 执行） */
vi.hoisted(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }))
})

const t = (key: string) => i18n.global.t(key)

function day(date: string, dayStart: number): DayAggregate {
  return {
    date,
    dayStart,
    bottleAmount: 120,
    breastMilkAmount: 0,
    formulaAmount: 120,
    totalMilkAmount: 120,
    breastCount: 0,
    bottleCount: 1,
    feedCount: 1,
    sleepMs: 3600_000,
    diaperCount: 1,
    wetCount: 1,
    dirtyCount: 0,
    pumpAmount: 0,
    pumpCount: 0,
    pumpMs: 0,
    solidFoodCount: 0,
    medicationCount: 0,
    temperatureCount: 0,
    temperatureAvg: 0,
  }
}

const DAYS: DayAggregate[] = [day('2026-01-01', Date.UTC(2026, 0, 1)), day('2026-01-02', Date.UTC(2026, 0, 2))]

const RECORDS: GrowthRecord[] = [
  { id: 1, babyId: 1, date: Date.UTC(2026, 0, 1), weight: 6.2, createdAt: 0, updatedAt: 0 },
]

const ChartStub = { props: ['title', 'subtitle', 'option'], template: '<div class="chart-stub" />' }
const GrowthStub = {
  props: ['babyName', 'gender', 'birthDate', 'records'],
  template: '<div class="growth-stub" />',
}

let wrapper: VueWrapper | null = null

async function mountCard(): Promise<VueWrapper> {
  wrapper = mount(TrendCard, {
    props: {
      days: DAYS,
      rangeLabel: '近 7 天',
      babyName: '小糯米',
      gender: 'girl',
      birthDate: '2025-11-01',
      records: RECORDS,
    },
    global: {
      plugins: [i18n],
      stubs: { ChartCard: ChartStub, GrowthCurveCharts: GrowthStub },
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

describe('TrendCard', () => {
  it('渲染 5 张趋势图，副标题带所选区间', async () => {
    await mountCard()
    const charts = wrapper!.findAllComponents(ChartStub)
    expect(charts).toHaveLength(5)
    const titles = charts.map((c) => c.props('title'))
    expect(titles).toEqual([
      t('stats.charts.milkTitle'),
      t('stats.charts.sleepTitle'),
      t('stats.charts.diaperTitle'),
      t('stats.charts.pumpTitle'),
      t('stats.charts.temperatureTitle'),
    ])
    expect(charts[0]!.props('subtitle')).toContain('近 7 天')
    expect(charts[0]!.props('subtitle')).toContain(t('stats.charts.milkSub'))
    expect(charts[2]!.props('subtitle')).toContain(t('stats.charts.diaperSub'))
    expect(charts[4]!.props('subtitle')).toContain(t('stats.charts.temperatureSub'))
    expect(charts[1]!.props('subtitle')).toBe('近 7 天')
  })

  it('为每张图生成含数据的 ECharts 配置', async () => {
    await mountCard()
    const charts = wrapper!.findAllComponents(ChartStub)
    for (const chart of charts) {
      const option = chart.props('option') as { series?: unknown[] }
      expect(Array.isArray(option.series)).toBe(true)
      expect(option.series!.length).toBeGreaterThan(0)
    }
  })

  it('成长曲线接收宝宝信息与成长记录', async () => {
    await mountCard()
    const growth = wrapper!.findComponent(GrowthStub)
    expect(growth.props('babyName')).toBe('小糯米')
    expect(growth.props('gender')).toBe('girl')
    expect(growth.props('birthDate')).toBe('2025-11-01')
    expect(growth.props('records')).toEqual(RECORDS)
  })

  it('渲染数据说明', async () => {
    await mountCard()
    expect(document.body.textContent).toContain(t('stats.noteText'))
  })
})
