import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNow } from './useNow'

const TestComp = defineComponent({
  setup() {
    const now = useNow(60_000)
    return { now }
  },
  template: '<div>{{ now }}</div>',
})

describe('useNow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-29T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('多个订阅者共享单个定时器，全部卸载后自动清理', () => {
    const setIntervalSpy = vi.spyOn(window, 'setInterval')
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval')

    const w1 = mount(TestComp)
    const w2 = mount(TestComp)
    expect(setIntervalSpy).toHaveBeenCalledTimes(1)
    expect(w1.vm.now).toBe(Date.now())
    expect(w2.vm.now).toBe(Date.now())

    vi.advanceTimersByTime(60_000)
    expect(w1.vm.now).toBe(Date.now())
    expect(w2.vm.now).toBe(Date.now())

    // 仅卸载第一个订阅者时不清理定时器
    w1.unmount()
    expect(clearIntervalSpy).not.toHaveBeenCalled()

    // 最后一个订阅者卸载后清理定时器
    w2.unmount()
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1)

    setIntervalSpy.mockRestore()
    clearIntervalSpy.mockRestore()
  })
})
