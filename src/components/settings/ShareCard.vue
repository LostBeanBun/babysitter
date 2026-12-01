<script setup lang="ts">
/**
 * 设置页「分享给朋友」卡片：优先调用系统分享，不支持时降级复制链接。
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { copyText } from '@/utils/clipboard'

const { t } = useI18n()

const shareFeedback = ref<string | null>(null)

/** 当前部署地址（分享链接） */
const shareUrl = computed(() => {
  const { origin, pathname } = window.location
  return `${origin}${pathname}`
})

async function handleShare() {
  shareFeedback.value = null
  const url = shareUrl.value
  const text = `${t('settings.shareText')} ${url}`
  if (navigator.share) {
    try {
      await navigator.share({ title: t('settings.shareTitle'), text, url })
      return
    } catch (e) {
      // 用户主动取消分享（AbortError）时静默退出，不降级复制
      if ((e as Error)?.name === 'AbortError') return
    }
  }
  // 降级：复制推荐语 + 链接到剪贴板
  const copied = await copyText(text)
  shareFeedback.value = copied ? t('common.copied') : `${t('settings.shareFallback')} ${url}`
  window.setTimeout(() => (shareFeedback.value = null), 3000)
}
</script>

<template>
  <div class="card">
    <p class="data-tip">{{ t('settings.shareTip') }}</p>
    <button class="btn btn-primary btn-block" @click="handleShare">{{ t('settings.shareBtn') }}</button>
    <p v-if="shareFeedback" class="export-ok">{{ shareFeedback }}</p>
  </div>
</template>

<style scoped>
.data-tip {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  margin-bottom: var(--space-2);
  line-height: 1.6;
}

.btn-block {
  margin-top: 10px;
}

.export-ok {
  font-size: var(--fs-sm);
  color: var(--accent-green);
  text-align: center;
  margin-top: var(--space-2);
}
</style>
