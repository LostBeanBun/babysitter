import { storeToRefs } from 'pinia'
import type { Table, UpdateSpec } from 'dexie'
import { db } from '@/db'
import type { RecordTableName, TableRowMap } from '@/db/tables'
import i18n from '@/i18n'
import { useLiveQuery } from '@/composables/useLiveQuery'
import { useBabyStore } from '@/stores/baby'

const t = i18n.global.t

/** 新增入参：记录类型去掉 id/babyId/createdAt/updatedAt（duration 由工厂派生） */
export type RecordAddInput<T> = Omit<T, 'id' | 'babyId' | 'createdAt' | 'updatedAt' | 'duration'>

export interface RecordStoreOptions<K extends RecordTableName> {
  /** Dexie 表名（同时决定行类型） */
  tableName: K
  /** 复合索引 [babyId+timeField] 的时间字段名 */
  timeField: 'startTime' | 'time' | 'date'
  /** 新增失败的 i18n key，默认 errors.addRecordFail */
  addFailKey?: string
  /** 是否从 startTime/endTime 派生 duration（喂养/吸奶/睡眠） */
  withDuration?: boolean
  /** 落库前校验（抛错即失败，如睡眠结束时间校验） */
  validate?: (input: RecordAddInput<TableRowMap[K]>) => void
  /** 落库前归一化（如成长/疫苗的 date 归一到当天 0 点） */
  normalize?: (input: RecordAddInput<TableRowMap[K]>) => RecordAddInput<TableRowMap[K]>
}

function calcDuration(startTime?: number, endTime?: number): number | undefined {
  return endTime != null && startTime != null && endTime > startTime ? endTime - startTime : undefined
}

/**
 * 按宝宝维度的记录 CRUD Store 工厂：
 * 封装 liveQuery 查询、activeBabyId 校验、createdAt/updatedAt 时间戳、
 * update/remove，以及可选的 duration 派生与归一化。
 *
 * 行类型由 `tableName` 推导（`TableRowMap`），表对象直接用 Dexie 的 `EntityTable`，
 * 不再维护手写的最小表结构接口。
 */
export function useRecordStore<K extends RecordTableName>(opts: RecordStoreOptions<K>) {
  type T = TableRowMap[K]
  const { activeBabyId } = storeToRefs(useBabyStore())
  const table = db[opts.tableName] as unknown as Table<T, number>

  const { data: records, loading, error } = useLiveQuery(
    () => {
      const babyId = activeBabyId.value
      if (babyId == null) return Promise.resolve([] as T[])
      return table
        .where(`[babyId+${opts.timeField}]`)
        .between([babyId, 0], [babyId, Number.MAX_SAFE_INTEGER])
        .toArray()
        .then((rows) => rows.filter(Boolean))
    },
    [] as T[],
    [activeBabyId],
  )

  async function add(input: RecordAddInput<T>): Promise<number> {
    const babyId = activeBabyId.value
    if (babyId == null) throw new Error(t('errors.noBaby'))
    opts.validate?.(input)
    const data = opts.normalize ? opts.normalize(input) : input
    const now = Date.now()
    const row = { ...data, babyId, createdAt: now, updatedAt: now } as T
    if (opts.withDuration) {
      const rec = row as { startTime?: number; endTime?: number; duration?: number }
      rec.duration = calcDuration(rec.startTime, rec.endTime)
    }
    const id = await table.add(row)
    if (id == null) throw new Error(t(opts.addFailKey ?? 'errors.addRecordFail'))
    return id
  }

  /** 更新记录；涉及 startTime/endTime 时自动重算 duration */
  async function update(id: number, patch: Partial<T>) {
    const next: Partial<T> = { ...patch, updatedAt: Date.now() }
    if (opts.withDuration && ('startTime' in patch || 'endTime' in patch)) {
      const cur = await table.get(id)
      if (cur) {
        const curRec = cur as { startTime?: number; endTime?: number }
        const patchRec = patch as { startTime?: number; endTime?: number }
        const startTime = 'startTime' in patch ? patchRec.startTime : curRec.startTime
        const endTime = 'endTime' in patch ? patchRec.endTime : curRec.endTime
        ;(next as { duration?: number }).duration = calcDuration(startTime, endTime)
      }
    }
    await table.update(id, next as UpdateSpec<T>)
  }

  async function remove(id: number) {
    await table.delete(id)
  }

  return { records, loading, add, update, remove, error }
}
