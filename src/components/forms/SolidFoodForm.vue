<script setup lang="ts">
import { useSolidFoodStore } from '@/stores/solidFood'
import SimpleTextPairForm from './SimpleTextPairForm.vue'

const props = defineProps<{
  editing?: { id: number; time: number; food: string; amount?: string; notes?: string }
}>()
const emit = defineEmits<{ saved: []; cancelled: [] }>()

const store = useSolidFoodStore()
const initial = props.editing
  ? { id: props.editing.id, time: props.editing.time, primary: props.editing.food, secondary: props.editing.amount, notes: props.editing.notes }
  : undefined
</script>

<template>
  <SimpleTextPairForm
    form-class="solid-food-form"
    i18n-prefix="solidFood"
    primary-key="food"
    secondary-key="amount"
    :editing="initial"
    :add="(p) => store.add({ time: p.time, food: p.primary, amount: p.secondary, notes: p.notes })"
    :update="(id, p) => store.update(id, { time: p.time, food: p.primary, amount: p.secondary, notes: p.notes })"
    @saved="emit('saved')"
    @cancelled="emit('cancelled')"
  />
</template>
