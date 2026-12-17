/**
 * 奶睡一键弹窗：字段联动、校验错误、提交组合记录与关闭。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import SleepFeedModal from './SleepFeedModal.vue'

const { feedingAdd, sleepAdd, timerReset } = vi.hoisted(() => ({
  feedingAdd: vi.fn(),
  sleepAdd: vi.fn(),
  timerReset: vi.fn(),
}))

vi.mock('@/stores/feeding', () => ({ useFeedingStore: () => ({ add: feedingAdd }) }))
vi.mock('@/stores/sleep', () => ({ useSleepStore: () => ({ add: sleepAdd }) }))
vi.mock('@/composables/useActiveTimer', () => ({ useActiveTimer: () => ({ reset: timerReset }) }))

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | null = null

async function mountModal(show = true): Promise<VueWrapper> {
  wrapper = mount(SleepFeedModal, {
    props: { show },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

async function setSelect(value: string): Promise<void> {
  const el = document.body.querySelector<HTMLSelectElement>('select')!
  el.value = value
  el.dispatchEvent(new Event('change'))
  await flushPromises()
}

async function setInput(selector: string, value: string): Promise<void> {
  const el = document.body.querySelector<HTMLInputElement>(selector)!
  el.value = value
  el.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function submitForm(): Promise<void> {
  document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  feedingAdd.mockReset().mockResolvedValue(undefined)
  sleepAdd.mockReset().mockResolvedValue(undefined)
  timerReset.mockReset()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('SleepFeedModal', () => {
  it('show=false 时不展示表单', async () => {
    await mountModal(false)
    expect(document.body.textContent).not.toContain(t('dashboard.sleepFeedTitle'))
  })

  it('选择瓶喂后展示奶量输入', async () => {
    await mountModal()
    expect(document.body.querySelector('input[type="number"]')).toBeNull()
    await setSelect('bottle_formula')
    expect(document.body.querySelector('input[type="number"]')).not.toBeNull()
  })

  it('奶量非法时提示且不写入记录', async () => {
    await mountModal()
    await setSelect('bottle_formula')
    await setInput('input[type="number"]', '-5')
    await submitForm()
    expect(document.body.textContent).toContain(t('dashboard.invalidAmount'))
    expect(feedingAdd).not.toHaveBeenCalled()
    expect(sleepAdd).not.toHaveBeenCalled()
  })

  it('提交后写入喂养 + 小睡并关闭', async () => {
    await mountModal()
    await setSelect('bottle_formula')
    await setInput('input[type="number"]', '120')
    await submitForm()
    expect(feedingAdd).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'bottle_formula', amount: 120, side: undefined }),
    )
    expect(sleepAdd).toHaveBeenCalledWith(expect.objectContaining({ type: 'nap' }))
    expect(timerReset).not.toHaveBeenCalled()
    expect(wrapper!.emitted('close')).toHaveLength(1)
  })

  it('取消时关闭且不清空其他活动计时', async () => {
    await mountModal()
    const cancel = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === t('common.cancel'),
    )!
    cancel.click()
    expect(timerReset).not.toHaveBeenCalled()
    expect(wrapper!.emitted('close')).toHaveLength(1)
  })
})
