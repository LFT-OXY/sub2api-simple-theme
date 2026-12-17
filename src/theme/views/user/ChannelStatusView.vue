<template>
  <ChannelStatusV1View v-if="isV1" />
  <ChannelStatusV2View v-else />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { isChannelMonitorV1Mode } from '@/utils/featureFlags'
import ChannelStatusV1View from './ChannelStatusV1View.vue'
// 监控 V2 自带 ECharts（约 180 kB gzip）：只有真正切到 v2 模式才加载，避免 v1 页面首屏为此买单。
const ChannelStatusV2View = defineAsyncComponent(() => import('./ChannelStatusV2View.vue'))

const isV1 = computed(() => isChannelMonitorV1Mode())
</script>
