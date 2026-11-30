/**
 * 10 个记录表单的提交流程回归：必填校验、字段校验、编辑回填、保存/开始计时分支。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import type { Component } from 'vue'
import i18n from '@/i18n'
import { useActiveTimer } from '@/composables/useActiveTimer'
import FeedingForm from './FeedingForm.vue'
import DiaperForm from './DiaperForm.vue'
import PumpingForm from './PumpingForm.vue'
import SleepForm from './SleepForm.vue'
import GrowthForm from './GrowthForm.vue'
import SolidFoodForm from './SolidFoodForm.vue'
import MedicationForm from './MedicationForm.vue'
import VaccinationForm from './VaccinationForm.vue'
import TemperatureForm from './TemperatureForm.vue'
import MilestoneForm from './MilestoneForm.vue'

interface StoreSpies {
  add: ReturnType<typeof vi.fn>
  update: ReturnType<typeof vi.fn>
  remove: ReturnType<typeof vi.fn>
}

const { stores } = vi.hoisted(() => ({ stores: new Map<string, StoreSpies>() }))

// 用最小 store 替身替代 Dexie：按表名区分，断言落到正确数据表
vi.mock('@/stores/createRecordStore', () => ({
  useRecordStore: (opts: { tableName: string }) => {
    let spies = stores.get(opts.tableName)
    if (!spies) {
      spies = {
        add: vi.fn(async () => 1),
        update: vi.fn(async () => {}),
        remove: vi.fn(async () => {}),
      }
      stores.set(opts.tableName, spies)
    }
    return {
      records: { value: [] },
      loading: { value: false },
      error: { value: null },
      ...spies,
    }
  },
}))

// 疫苗表单读取宝宝（用于从计划库带入），测试不涉及
vi.mock('@/stores/baby', () => ({
  useBabyStore: () => ({ babies: [], activeBabyId: null }),
}))

const t = (key: string) => i18n.global.t(key)
const TS = new Date('2026-05-01T10:00:00').getTime()

function mountForm(component: Component, props: Record<string, unknown> = {}): VueWrapper {
  return mount(component, {
    props,
    global: { plugins: [i18n, createPinia()] },
  })
}

async function submit(wrapper: VueWrapper): Promise<void> {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

function spies(table: string): StoreSpies {
  const s = stores.get(table)
  if (!s) throw new Error(`未创建 ${table} store`)
  return s
}

beforeEach(() => {
  for (const s of stores.values()) {
    s.add.mockClear()
    s.update.mockClear()
    s.remove.mockClear()
  }
  useActiveTimer().reset()
})

describe('DiaperForm', () => {
  it('默认值提交 → add 到 diapers 并通知 saved', async () => {
    const wrapper = mountForm(DiaperForm)
    await submit(wrapper)

    expect(spies('diapers').add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'wet', time: expect.any(Number) }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('编辑态提交 → update(id, payload)', async () => {
    const wrapper = mountForm(DiaperForm, { editing: { id: 9, type: 'dirty', time: TS } })
    await submit(wrapper)

    expect(spies('diapers').update).toHaveBeenCalledWith(9, expect.objectContaining({ type: 'dirty' }))
    expect(spies('diapers').add).not.toHaveBeenCalled()
  })
})

describe('FeedingForm', () => {
  it('亲喂默认提交 → 新建记录并开始计时', async () => {
    const wrapper = mountForm(FeedingForm)
    await submit(wrapper)

    expect(spies('feedings').add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'breast', side: 'left', startTime: expect.any(Number) }),
    )
    expect(wrapper.emitted('startRecord')).toHaveLength(1)
    expect(useActiveTimer().getByKind('feeding')).toBeTruthy()
  })

  it('瓶喂未填奶量 → 字段错误且不落库', async () => {
    const wrapper = mountForm(FeedingForm)
    await wrapper.findAll('.choice-btn')[2].trigger('click') // bottle_formula
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('feed.invalidAmount'))
    expect(spies('feedings').add).not.toHaveBeenCalled()
  })

  it('瓶喂填奶量 → add 携带 amount，且不启动计时', async () => {
    const wrapper = mountForm(FeedingForm)
    await wrapper.findAll('.choice-btn')[2].trigger('click')
    await wrapper.find('input[type="number"]').setValue('120')
    await submit(wrapper)

    expect(spies('feedings').add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'bottle_formula', amount: 120, side: undefined }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('startRecord')).toBeUndefined()
  })

  it('编辑亲喂且结束时间早于开始 → 区间错误且不更新', async () => {
    const wrapper = mountForm(FeedingForm, {
      editing: { id: 3, type: 'breast', startTime: TS, endTime: TS - 60_000 },
    })
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('feed.invalidOrder'))
    expect(spies('feedings').update).not.toHaveBeenCalled()
  })
})

describe('PumpingForm', () => {
  it('默认提交 → 新建并开始计时', async () => {
    const wrapper = mountForm(PumpingForm)
    await submit(wrapper)

    expect(spies('pumpings').add).toHaveBeenCalledWith(
      expect.objectContaining({ side: 'both', startTime: expect.any(Number) }),
    )
    expect(wrapper.emitted('startRecord')).toHaveLength(1)
  })

  it('奶量填 0 → 字段错误且不落库', async () => {
    const wrapper = mountForm(PumpingForm)
    await wrapper.find('input[type="number"]').setValue('0')
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('pump.invalidAmount'))
    expect(spies('pumpings').add).not.toHaveBeenCalled()
  })
})

describe('SleepForm', () => {
  it('默认提交 → 按「小睡」新建并开始计时', async () => {
    const wrapper = mountForm(SleepForm)
    await submit(wrapper)

    expect(spies('sleeps').add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'nap', startTime: expect.any(Number) }),
    )
    expect(wrapper.emitted('startRecord')).toHaveLength(1)
  })

  it('编辑缺少结束时间 → 区间不完整错误', async () => {
    const wrapper = mountForm(SleepForm, { editing: { id: 4, startTime: TS, endTime: 0 } })
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('sleep.invalidRange'))
    expect(spies('sleeps').update).not.toHaveBeenCalled()
  })

  it('编辑结束早于开始 → 顺序错误', async () => {
    const wrapper = mountForm(SleepForm, { editing: { id: 5, startTime: TS, endTime: TS - 1000 } })
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('sleep.invalidOrder'))
    expect(spies('sleeps').update).not.toHaveBeenCalled()
  })
})

describe('GrowthForm', () => {
  it('三项都为空 → 表单级错误且不落库', async () => {
    const wrapper = mountForm(GrowthForm)
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('growth.invalidEmpty'))
    expect(spies('growths').add).not.toHaveBeenCalled()
  })

  it('体重为 0 → 字段错误', async () => {
    const wrapper = mountForm(GrowthForm, { editing: { id: 6, date: TS, weight: 0 } })
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('growth.invalidWeight'))
    expect(spies('growths').update).not.toHaveBeenCalled()
  })

  it('编辑提交 → update 携带体重/身高', async () => {
    const wrapper = mountForm(GrowthForm, {
      editing: { id: 6, date: TS, weight: 5.2, height: 60 },
    })
    await submit(wrapper)

    expect(spies('growths').update).toHaveBeenCalledWith(
      6,
      expect.objectContaining({ weight: 5.2, height: 60, date: expect.any(Number) }),
    )
  })
})

describe('SolidFoodForm', () => {
  it('食物为空 → 字段错误', async () => {
    const wrapper = mountForm(SolidFoodForm)
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('solidFood.invalidFood'))
    expect(spies('solidFoods').add).not.toHaveBeenCalled()
  })

  it('编辑提交 → update 携带食物与分量', async () => {
    const wrapper = mountForm(SolidFoodForm, {
      editing: { id: 7, time: TS, food: '米糊', amount: '50g' },
    })
    await submit(wrapper)

    expect(spies('solidFoods').update).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ food: '米糊', amount: '50g' }),
    )
  })
})

describe('MedicationForm', () => {
  it('药名为空 → 字段错误', async () => {
    const wrapper = mountForm(MedicationForm)
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('medication.invalidName'))
    expect(spies('medications').add).not.toHaveBeenCalled()
  })

  it('编辑提交 → update 携带药名与剂量', async () => {
    const wrapper = mountForm(MedicationForm, {
      editing: { id: 8, time: TS, name: '维生素D', dose: '400IU' },
    })
    await submit(wrapper)

    expect(spies('medications').update).toHaveBeenCalledWith(
      8,
      expect.objectContaining({ name: '维生素D', dose: '400IU' }),
    )
  })
})

describe('VaccinationForm', () => {
  it('疫苗名为空 → 字段错误', async () => {
    const wrapper = mountForm(VaccinationForm)
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('vaccination.invalidName'))
    expect(spies('vaccinations').add).not.toHaveBeenCalled()
  })

  it('编辑提交 → update 携带名称/剂次/状态', async () => {
    const wrapper = mountForm(VaccinationForm, {
      editing: { id: 9, date: TS, name: '乙肝疫苗', dose: '第1剂', status: 'done' },
    })
    await submit(wrapper)

    expect(spies('vaccinations').update).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ name: '乙肝疫苗', dose: '第1剂', status: 'done' }),
    )
  })
})

describe('TemperatureForm', () => {
  it('体温为空 → 字段错误', async () => {
    const wrapper = mountForm(TemperatureForm)
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('temperature.invalidValue'))
    expect(spies('temperatures').add).not.toHaveBeenCalled()
  })

  it('体温超出 35–43 范围 → 字段错误', async () => {
    const wrapper = mountForm(TemperatureForm)
    await wrapper.find('input[type="number"]').setValue('50')
    await submit(wrapper)

    expect(wrapper.text()).toContain(t('temperature.invalidValue'))
    expect(spies('temperatures').add).not.toHaveBeenCalled()
  })

  it('编辑提交 → update 携带数值与方法', async () => {
    const wrapper = mountForm(TemperatureForm, {
      editing: { id: 10, time: TS, value: 36.8, method: 'armpit' },
    })
    await submit(wrapper)

    expect(spies('temperatures').update).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ value: 36.8, method: 'armpit' }),
    )
  })
})

describe('MilestoneForm', () => {
  it('默认提交 → add 到 milestones 并通知 saved', async () => {
    const wrapper = mountForm(MilestoneForm)
    await submit(wrapper)

    expect(spies('milestones').add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'roll', time: expect.any(Number) }),
    )
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })
})
