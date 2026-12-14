import { ref } from 'vue'
import { readDstEnabled, writeDstEnabled } from '@/utils/dst'

/** 是否启用冬夏令时适配（默认关闭，设置页切换） */
export const dstEnabled = ref(readDstEnabled())

/** 设置冬夏令时适配开关并持久化 */
export function setDstEnabled(enabled: boolean): void {
  dstEnabled.value = enabled
  writeDstEnabled(enabled)
}

/** 切换冬夏令时适配开关 */
export function toggleDstEnabled(): void {
  setDstEnabled(!dstEnabled.value)
}
