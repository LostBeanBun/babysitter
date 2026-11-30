import { defineStore } from 'pinia'
import { useRecordStore } from '@/stores/createRecordStore'

/** 体温记录 store */
export const useTemperatureStore = defineStore('temperature', () => {
  const { records: temperatures, loading, add, update, remove } = useRecordStore({
    tableName: 'temperatures',
    timeField: 'time',
  })
  return { temperatures, loading, add, update, remove }
})
