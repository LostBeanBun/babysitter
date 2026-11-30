import { defineStore } from 'pinia'
import { useRecordStore } from '@/stores/createRecordStore'

/** 纸尿裤记录 store */
export const useDiaperStore = defineStore('diaper', () => {
  const { records: diapers, loading, add, update, remove } = useRecordStore({
    tableName: 'diapers',
    timeField: 'time',
    addFailKey: 'errors.addDiaperFail',
  })
  return { diapers, loading, add, update, remove }
})
