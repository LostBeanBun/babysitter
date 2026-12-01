/**
 * 宝宝资料弹窗：新增/编辑回填、必填校验与保存载荷。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import { BABY_AVATARS } from '@/constants'
import type { Baby } from '@/types'
import BabyEditModal from './BabyEditModal.vue'

const { addBaby, updateBaby } = vi.hoisted(() => ({
  addBaby: vi.fn(async () => 1),
  updateBaby: vi.fn(async () => {}),
}))

vi.mock('@/stores/baby', () => ({ useBabyStore: () => ({ addBaby, updateBaby }) }))

const t = (key: string) => i18n.global.t(key)

const BABY: Baby = {
  id: 3,
  name: '小豆',
  gender: 'girl',
  birthDate: '2026-01-01',
  avatar: '👶',
  avatarColor: '#F2A28C',
  createdAt: new Date('2026-01-01T00:00:00').getTime(),
}

let wrapper: VueWrapper | null = null

function mountModal(props: { show: boolean; mode: 'add' | 'edit'; baby?: Baby | null }): VueWrapper {
  wrapper = mount(BabyEditModal, {
    props,
    global: { plugins: [i18n, createPinia()] },
    attachTo: document.body,
  })
  return wrapper
}

function bodyEl<T extends HTMLElement>(selector: string): T {
  const el = document.body.querySelector<T>(selector)
  if (!el) throw new Error(`未找到元素：${selector}`)
  return el
}

async function submitForm(): Promise<void> {
  bodyEl('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flushPromises()
}

async function setInput(selector: string, value: string): Promise<void> {
  const el = bodyEl<HTMLInputElement>(selector)
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

beforeEach(() => {
  addBaby.mockClear()
  updateBaby.mockClear()
})

describe('BabyEditModal', () => {
  it('名称为空 → 提示必填且不保存', async () => {
    mountModal({ show: true, mode: 'add' })
    await flushPromises()
    await submitForm()

    expect(document.body.textContent).toContain(t('settings.needName'))
    expect(addBaby).not.toHaveBeenCalled()
  })

  it('缺出生日期 → 提示必填', async () => {
    mountModal({ show: true, mode: 'add' })
    await setInput('input[type="text"]', '小豆')
    await submitForm()

    expect(document.body.textContent).toContain(t('settings.needBirthDate'))
    expect(addBaby).not.toHaveBeenCalled()
  })

  it('新增时未选性别 → 提示必填', async () => {
    mountModal({ show: true, mode: 'add' })
    await setInput('input[type="text"]', '小豆')
    await setInput('input[type="date"]', '2026-01-01')
    await submitForm()

    expect(document.body.textContent).toContain(t('settings.needGender'))
    expect(addBaby).not.toHaveBeenCalled()
  })

  it('新增填写完整 → addBaby 载荷正确并关闭弹窗', async () => {
    const w = mountModal({ show: true, mode: 'add' })
    await setInput('input[type="text"]', '小豆')
    await setInput('input[type="date"]', '2026-01-01')
    bodyEl<HTMLElement>('.gender-picker [role="radio"]:nth-child(2)').click()
    bodyEl<HTMLElement>('.avatar-option').click()
    await flushPromises()
    await submitForm()

    expect(addBaby).toHaveBeenCalledWith('小豆', 'girl', '2026-01-01', undefined, undefined, BABY_AVATARS[0])
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('编辑打开时回填原资料，保存走 updateBaby', async () => {
    const w = mountModal({ show: false, mode: 'edit', baby: BABY })
    await w.setProps({ show: true })
    await flushPromises()

    expect(bodyEl<HTMLInputElement>('input[type="text"]').value).toBe('小豆')
    expect(bodyEl<HTMLInputElement>('input[type="date"]').value).toBe('2026-01-01')

    await submitForm()

    expect(updateBaby).toHaveBeenCalledWith(
      3,
      expect.objectContaining({ name: '小豆', gender: 'girl', birthDate: '2026-01-01', avatar: '👶' }),
    )
    expect(addBaby).not.toHaveBeenCalled()
    expect(w.emitted('close')).toHaveLength(1)
  })
})
