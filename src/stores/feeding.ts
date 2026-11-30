import { defineStore } from 'pinia'
import { useRecordStore } from '@/stores/createRecordStore'

/** 喂养记录 store */
export const useFeedingStore = defineStore('feeding', () => {
  const { records: feedings, loading, add, update, remove } = useRecordStore({
    tableName: 'feedings',
    timeField: 'startTime',
    addFailKey: 'errors.addFeedFail',
    withDuration: true,
  })
  return { feedings, loading, add, update, remove }
})
