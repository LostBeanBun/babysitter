<script setup lang="ts">
/**
 * 提醒开关行：标题 + 说明 + 右侧开关，点击开关发出 toggle。
 */
defineProps<{
  title: string
  sub: string
  enabled: boolean
}>()

const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="reminder-row">
    <div class="reminder-info">
      <p class="reminder-title">{{ title }}</p>
      <p class="reminder-sub">{{ sub }}</p>
    </div>
    <button
      type="button"
      class="switch"
      :class="{ on: enabled }"
      role="switch"
      :aria-checked="enabled"
      :aria-label="title"
      @click="emit('toggle')"
    >
      <span class="switch-knob"></span>
    </button>
  </div>
</template>

<style scoped>
.reminder-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.reminder-info {
  flex: 1;
  min-width: 0;
}

.reminder-title {
  font-size: var(--fs-14);
  font-weight: 700;
  color: var(--text);
}

.reminder-sub {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-top: 3px;
  line-height: 1.5;
}

.switch {
  position: relative;
  width: 48px;
  height: 28px;
  min-height: 0; /* 覆盖全局 button 的 min-height:44px，保持开关比例 */
  border-radius: var(--radius-pill);
  border: none;
  background: var(--track-off);
  transition: background var(--dur-slow) var(--ease-out);
  flex-shrink: 0;
  cursor: pointer;
  padding: 0;
}

.switch::after {
  content: '';
  position: absolute;
  inset: -8px 0;
}

.switch.on {
  background: var(--primary);
}

.switch-knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  transition: transform var(--dur-enter) var(--spring);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.switch.on .switch-knob {
  transform: translateX(20px);
}

@media (prefers-reduced-motion: reduce) {
  .switch,
  .switch-knob {
    transition: none;
  }
}
</style>
