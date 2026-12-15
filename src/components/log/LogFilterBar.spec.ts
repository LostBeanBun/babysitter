/**
 * 记录页筛选栏：关键词搜索、类型下拉、单日筛选面板、日期标签与清除。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import i18n from '@/i18n'
import { KIND_META, RECORD_KINDS } from '@/constants'
import type { RecordKind } from '@/types'
import LogFilterBar from './LogFilterBar.vue'

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

const TODAY = new Date()
const TODAY_START = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()).getTime()
const OTHER_START = new Date(2026, 0, 2).getTime()

let wrapper: VueWrapper | null = null

async function mountBar(
  filter: RecordKind | 'all' = 'all',
  dateFilter: number | null = null,
  query = '',
): Promise<VueWrapper> {
  wrapper = mount(LogFilterBar, {
    props: { filter, dateFilter, query },
    global: { plugins: [i18n] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function toggle(): HTMLButtonElement {
  const btn = document.body.querySelector<HTMLButtonElement>(
    `button[aria-label="${t('log.dateFilter')}"]`,
  )
  if (!btn) throw new Error('未找到日期筛选按钮')
  return btn
}

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
})

describe('LogFilterBar', () => {
  it('类型下拉包含全部与所有记录类型', async () => {
    await mountBar()
    const options = Array.from(document.body.querySelectorAll<HTMLOptionElement>('option'))
    expect(options).toHaveLength(RECORD_KINDS.length + 1)
    expect(options[0]!.textContent).toBe(t('log.filters.all'))
    expect(options.map((o) => o.value)).toEqual(['all', ...RECORD_KINDS])
    expect(options[1]!.textContent).toBe(t(KIND_META[RECORD_KINDS[0]!].labelKey))
  })

  it('切换类型发出 update:filter', async () => {
    await mountBar()
    await wrapper!.find('select').setValue('feeding')
    expect(wrapper!.emitted('update:filter')?.[0]).toEqual(['feeding'])
  })

  it('日期筛选展示今天 / 月日标签', async () => {
    await mountBar('all', TODAY_START)
    expect(document.body.querySelector('[class*="date-selected-label"]')?.textContent).toBe(
      t('log.dateToday'),
    )
    wrapper!.unmount()
    await mountBar('all', OTHER_START)
    expect(document.body.querySelector('[class*="date-selected-label"]')?.textContent).toBe('1/2')
  })

  it('展开日期面板后选择日期发出时间戳', async () => {
    await mountBar()
    toggle().click()
    await flushPromises()
    const input = document.body.querySelector<HTMLInputElement>('input[type="date"]')
    expect(input).not.toBeNull()
    expect(toggle().className).toContain('active')
    await wrapper!.find('input[type="date"]').setValue('2026-01-02')
    expect(wrapper!.emitted('update:dateFilter')?.[0]).toEqual([OTHER_START])
  })

  it('清除日期发出 null', async () => {
    await mountBar('all', OTHER_START)
    toggle().click()
    await flushPromises()
    const clear = document.body.querySelector<HTMLButtonElement>(
      `button[aria-label="${t('log.dateClear')}"]`,
    )!
    clear.click()
    expect(wrapper!.emitted('update:dateFilter')?.[0]).toEqual([null])
  })

  it('搜索框输入与清除发出 update:query', async () => {
    await mountBar()
    const input = document.body.querySelector<HTMLInputElement>(
      `input[aria-label="${t('log.searchLabel')}"]`,
    )!
    expect(input.getAttribute('placeholder')).toBe(t('log.searchPlaceholder'))
    expect(document.body.querySelector(`button[aria-label="${t('log.searchClear')}"]`)).toBeNull()

    await wrapper!.find('input[type="search"]').setValue('儿保')
    expect(wrapper!.emitted('update:query')?.[0]).toEqual(['儿保'])
    wrapper!.unmount()
    await mountBar('all', null, '儿保')
    const clear = document.body.querySelector<HTMLButtonElement>(
      `button[aria-label="${t('log.searchClear')}"]`,
    )!
    clear.click()
    expect(wrapper!.emitted('update:query')?.[0]).toEqual([''])
  })
})
