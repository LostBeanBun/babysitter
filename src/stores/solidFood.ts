import { defineStore } from 'pinia'
import { useRecordStore } from '@/stores/createRecordStore'

/** 辅食记录 store */
export const useSolidFoodStore = defineStore('solidFood', () => {
  const { records: solidFoods, loading, add, update, remove } = useRecordStore({
    tableName: 'solidFoods',
    timeField: 'time',
  })
  return { solidFoods, loading, add, update, remove }
})
