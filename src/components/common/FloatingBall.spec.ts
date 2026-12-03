/**
 * 悬浮计时球：内容、定位变量、拖拽 / 离场类与手势事件。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import FloatingBall from './FloatingBall.vue'

let wrapper: VueWrapper | null = null

async function mountBall(props: Record<string, unknown> = {}): Promise<VueWrapper> {
  wrapper = mount(FloatingBall, {
    props: {
      icon: '🍼',
      label: '喂养中',
      time: '21:30',
      posX: 120,
      posY: 80,
      color: '#e8906c',
      bg: 'rgba(232, 144, 108, 0.12)',
      ...props,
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

describe('FloatingBall', () => {
  it('渲染图标、类别与时间，并写入位置与配色变量', async () => {
    await mountBall()
    const ball = document.body.querySelector<HTMLElement>('[class*="floating-ball"]')!
    expect(ball.textContent).toContain('🍼')
    expect(ball.textContent).toContain('喂养中')
    expect(ball.textContent).toContain('21:30')
    expect(ball.style.top).toBe('80px')
    expect(ball.style.left).toBe('120px')
    expect(ball.style.getPropertyValue('--ball-color')).toBe('#e8906c')
  })

  it('dragging / leaving 附加对应类名', async () => {
    await mountBall({ dragging: true, leaving: true })
    const ball = document.body.querySelector<HTMLElement>('[class*="floating-ball"]')!
    expect(ball.className).toContain('dragging')
    expect(ball.className).toContain('leaving')
  })

  it('点击球发出 select', async () => {
    await mountBall()
    document.body.querySelector<HTMLElement>('[class*="floating-ball"]')!.click()
    expect(wrapper!.emitted('select')).toHaveLength(1)
  })

  it('触摸与鼠标按下原样抛出事件', async () => {
    await mountBall()
    const ball = document.body.querySelector<HTMLElement>('[class*="floating-ball"]')!
    ball.dispatchEvent(new TouchEvent('touchstart', { bubbles: true }))
    ball.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 10, clientY: 20 }))
    expect(wrapper!.emitted('touchstart')).toHaveLength(1)
    expect(wrapper!.emitted('mousedown')).toHaveLength(1)
  })
})
