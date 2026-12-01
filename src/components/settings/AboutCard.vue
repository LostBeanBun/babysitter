<script setup lang="ts">
/**
 * 设置页「关于」卡片：版本号与项目主页入口。
 */
import { useI18n } from 'vue-i18n'
import { APP_VERSION } from '@/constants/version'

const { t } = useI18n()
</script>

<template>
  <div class="card">
    <p class="about-text">{{ t('settings.aboutText1') }}</p>
    <p class="about-text">{{ t('settings.aboutText2') }}</p>
    <p class="about-text">{{ t('settings.aboutText3') }}</p>
    <p class="about-text muted">{{ t('settings.aboutMuted', { version: APP_VERSION }) }}</p>
    <a
      class="about-github"
      href="https://github.com/LostBeanBun/babysitter"
      target="_blank"
      rel="noopener noreferrer"
      :title="t('settings.github')"
      :aria-label="t('settings.github')"
    >
      <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true">
        <path
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
      <span>{{ t('settings.github') }}</span>
    </a>
  </div>
</template>

<style scoped>
.about-text {
  font-size: var(--fs-13);
  color: var(--text-secondary);
  line-height: 1.8;
}

.about-text.muted {
  color: var(--text-muted);
  font-size: var(--fs-sm);
}

.about-github {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: var(--fs-13);
  color: var(--text-secondary);
  text-decoration: none;
  transition:
    color var(--dur-base) var(--ease-out),
    transform var(--dur-slow) var(--spring);
}

.about-github:hover {
  color: var(--primary);
}

.about-github:active {
  transform: scale(var(--tap-scale));
}
</style>
