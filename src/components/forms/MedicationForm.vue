<script setup lang="ts">
import { useMedicationStore } from '@/stores/medication'
import SimpleTextPairForm from './SimpleTextPairForm.vue'

const props = defineProps<{
  editing?: { id: number; time: number; name: string; dose?: string; notes?: string }
}>()
const emit = defineEmits<{ saved: []; cancelled: [] }>()

const store = useMedicationStore()
const initial = props.editing
  ? { id: props.editing.id, time: props.editing.time, primary: props.editing.name, secondary: props.editing.dose, notes: props.editing.notes }
  : undefined
</script>

<template>
  <SimpleTextPairForm
    form-class="medication-form"
    i18n-prefix="medication"
    primary-key="name"
    secondary-key="dose"
    :editing="initial"
    :add="(p) => store.add({ time: p.time, name: p.primary, dose: p.secondary, notes: p.notes })"
    :update="(id, p) => store.update(id, { time: p.time, name: p.primary, dose: p.secondary, notes: p.notes })"
    @saved="emit('saved')"
    @cancelled="emit('cancelled')"
  />
</template>
