import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

// 版本号唯一来源：package.json#version（注入 __APP_VERSION__，供「设置 → 关于」展示）
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// GitHub Pages / Cloudflare Pages 部署时需通过 --base 指定子路径
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: '宝宝日记 - 喂养记录',
        short_name: '宝宝日记',
        description: '温馨简约的宝宝喂养、睡眠、纸尿裤记录与统计工具',
        theme_color: '#f2f0ed',
        background_color: '#f2f0ed',
        display: 'standalone',
        lang: 'zh-CN',
        start_url: './',
        categories: ['lifestyle', 'utilities'],
        shortcuts: [
          {
            name: '记录喂奶',
            short_name: '喂奶',
            description: '打开喂奶记录表单',
            url: './#/log?timer=feeding',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '记录睡眠',
            short_name: '睡眠',
            description: '打开睡眠记录表单',
            url: './#/log?timer=sleep',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '记录尿布',
            short_name: '尿布',
            description: '打开尿布记录表单',
            url: './#/log?timer=diaper',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '查看统计',
            short_name: '统计',
            description: '打开统计页',
            url: './#/stats',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        // 提醒通知点击处理（public/push-sw.js），注入到生成的 sw.js
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // echarts vendor 包约 590KB，属预期（长缓存 + 按需加载），放宽警告阈值
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // ECharts 单独拆包，利用浏览器长缓存（体积大但只在统计页加载）
            {
              name: 'echarts',
              test: /node_modules[\\/](echarts|zrender)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
    exclude: ['**/._*'],
  },
})
