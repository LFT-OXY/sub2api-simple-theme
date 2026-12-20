<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { useClipboard } from '@/composables/useClipboard'
import type { CustomEndpoint } from '@/types'

interface EndpointItem {
  name: string
  endpoint: string
  description: string
  isDefault: boolean
}

const props = defineProps<{
  apiBaseUrl: string
  customEndpoints: CustomEndpoint[]
}>()

const { t } = useI18n()
const { copyToClipboard } = useClipboard()
const copiedEndpoint = ref<string | null>(null)
/** 浮层以整条端点栏为锚点：在栏的上方或下方展开，不会翻到栏内遮住地址 */
const barRef = ref<HTMLElement | null>(null)

let copiedResetTimer: number | undefined

/** 默认端点（缺省时退回第一条自定义端点）常驻栏内，其余端点收进浮层 */
const allEndpoints = computed<EndpointItem[]>(() => {
  const items: EndpointItem[] = []
  if (props.apiBaseUrl) {
    items.push({
      name: t('keys.endpoints.title'),
      endpoint: props.apiBaseUrl,
      description: '',
      isDefault: true,
    })
  }
  for (const ep of props.customEndpoints) {
    items.push({ ...ep, isDefault: false })
  }
  return items
})

const primary = computed(() => allEndpoints.value[0] ?? null)
const extra = computed(() => allEndpoints.value.slice(1))

async function copy(url: string) {
  const success = await copyToClipboard(url, t('keys.endpoints.copied'), { silent: true })
  if (!success) return

  copiedEndpoint.value = url
  if (copiedResetTimer !== undefined) {
    window.clearTimeout(copiedResetTimer)
  }
  copiedResetTimer = window.setTimeout(() => {
    if (copiedEndpoint.value === url) {
      copiedEndpoint.value = null
    }
  }, 1800)
}

function tooltipHint(endpoint: string): string {
  return copiedEndpoint.value === endpoint
    ? t('keys.endpoints.copiedHint')
    : t('keys.endpoints.clickToCopy')
}

function speedTestUrl(endpoint: string): string {
  return `https://www.tcptest.cn/http/${encodeURIComponent(endpoint)}`
}

onBeforeUnmount(() => {
  if (copiedResetTimer !== undefined) {
    window.clearTimeout(copiedResetTimer)
  }
})
</script>

<template>
  <div v-if="primary" class="keys-ep" data-testid="endpoint-popover" data-tour="keys-endpoint">
    <div ref="barRef" class="keys-ep__bar">
      <div class="keys-ep__id">
        <span class="keys-ep__name" :title="primary.name">{{ primary.name }}</span>
        <span v-if="primary.isDefault" class="keys-ep__tag">{{ t('keys.endpoints.default') }}</span>
      </div>
      <span class="keys-ep__div" aria-hidden="true">|</span>

      <div class="keys-ep__value">
        <code
          class="keys-ep__code"
          :class="{ 'keys-ep__code--copied': copiedEndpoint === primary.endpoint }"
          :data-testid="primary.isDefault ? 'default-api-endpoint' : undefined"
          :title="primary.endpoint"
          :aria-label="`${tooltipHint(primary.endpoint)}: ${primary.endpoint}`"
          role="button"
          tabindex="0"
          @click="copy(primary.endpoint)"
          @keydown.enter.prevent="copy(primary.endpoint)"
          @keydown.space.prevent="copy(primary.endpoint)"
        >{{ primary.endpoint }}</code>

        <button
          type="button"
          class="keys-ep__icon"
          :class="{ 'keys-ep__icon--done': copiedEndpoint === primary.endpoint }"
          data-testid="copy-api-endpoint"
          :aria-label="`${tooltipHint(primary.endpoint)}: ${primary.endpoint}`"
          :title="tooltipHint(primary.endpoint)"
          @click="copy(primary.endpoint)"
        >
          <svg v-if="copiedEndpoint === primary.endpoint" class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <svg v-else class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </button>

        <a
          :href="speedTestUrl(primary.endpoint)"
          target="_blank"
          rel="noopener noreferrer"
          class="keys-ep__icon keys-ep__icon--test"
          :title="t('keys.endpoints.speedTest')"
          :aria-label="t('keys.endpoints.speedTest')"
        >
          <svg class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </a>
      </div>

      <PopoverRoot v-if="extra.length">
        <PopoverTrigger as-child>
          <button type="button" class="keys-ep__more">
            <span>{{ t('keys.endpoints.other') }}</span>
            <span class="keys-ep__more-count">{{ extra.length }}</span>
            <svg class="keys-ep__caret" viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </PopoverTrigger>
        <PopoverPortal>
          <PopoverContent
            class="keys-ep__panel"
            :reference="barRef ?? undefined"
            align="end"
            :side-offset="8"
            :collision-padding="12"
            :aria-label="t('keys.endpoints.other')"
          >
            <div class="keys-ep__panel-head">
              <span class="keys-ep__panel-title">{{ t('keys.endpoints.other') }} · {{ extra.length }}</span>
              <span class="keys-ep__panel-hint">{{ t('keys.endpoints.listHint') }}</span>
            </div>
            <ul class="keys-ep__list">
              <li v-for="(item, index) in extra" :key="`${item.endpoint}-${index}`" class="keys-ep__item">
                <div class="keys-ep__item-top">
                  <span class="keys-ep__item-name" :title="item.name">{{ item.name }}</span>
                  <div class="keys-ep__item-acts">
                    <a
                      :href="speedTestUrl(item.endpoint)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="keys-ep__icon keys-ep__icon--test"
                      :title="t('keys.endpoints.speedTest')"
                      :aria-label="t('keys.endpoints.speedTest')"
                    >
                      <svg class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </a>
                    <button
                      type="button"
                      class="keys-ep__icon"
                      :class="{ 'keys-ep__icon--done': copiedEndpoint === item.endpoint }"
                      :aria-label="`${tooltipHint(item.endpoint)}: ${item.endpoint}`"
                      :title="tooltipHint(item.endpoint)"
                      @click="copy(item.endpoint)"
                    >
                      <svg v-if="copiedEndpoint === item.endpoint" class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <svg v-else class="keys-ep__glyph" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <code
                  class="keys-ep__item-url"
                  :class="{ 'keys-ep__item-url--copied': copiedEndpoint === item.endpoint }"
                  :title="item.endpoint"
                  :aria-label="`${tooltipHint(item.endpoint)}: ${item.endpoint}`"
                  role="button"
                  tabindex="0"
                  @click="copy(item.endpoint)"
                  @keydown.enter.prevent="copy(item.endpoint)"
                  @keydown.space.prevent="copy(item.endpoint)"
                >{{ item.endpoint }}</code>
                <p v-if="item.description" class="keys-ep__item-desc">{{ item.description }}</p>
              </li>
            </ul>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
    </div>
  </div>
</template>

<style scoped>
.keys-ep { min-width: 0; max-width: 100%; }

.keys-ep__bar {
  display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;
  min-height: 48px; min-width: 0; max-width: 100%;
  padding: 8px 10px 8px 12px;
  border-radius: var(--st-r-md); border: 1px solid var(--st-line);
  background: var(--st-bg); font-size: 0.85rem;
  transition: border-color var(--st-t) var(--st-ease);
}
.keys-ep__bar:hover { border-color: var(--st-line-2); }

.keys-ep__id { display: inline-flex; align-items: center; gap: 6px; flex: none; min-width: 0; }
.keys-ep__name {
  max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: var(--st-ink); font-weight: 550;
}
.keys-ep__tag {
  flex: none; padding: 1px 6px; border-radius: 5px;
  background: var(--st-brand-soft); color: var(--st-brand-text);
  font-size: 0.72rem; font-weight: 600; white-space: nowrap;
}
.keys-ep__div { flex: none; color: var(--st-ink-3); }

.keys-ep__value { display: flex; flex: 1 1 auto; align-items: center; gap: 4px; min-width: 0; }
.keys-ep__code {
  flex: 1 1 auto; min-width: 0;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: var(--st-font-mono); font-size: 0.82rem; color: var(--st-ink-2);
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease);
}
.keys-ep__code:hover, .keys-ep__code:focus { color: var(--st-ink); }
.keys-ep__code--copied { color: var(--st-ok); }

.keys-ep__icon {
  display: inline-grid; place-items: center; flex: none;
  width: 28px; height: 28px; padding: 0;
  border: 0; border-radius: var(--st-r-xs); background: none; cursor: pointer;
  color: var(--st-ink-3); text-decoration: none;
  transition: color var(--st-t) var(--st-ease), background-color var(--st-t) var(--st-ease);
}
.keys-ep__icon:hover { color: var(--st-ink); background: var(--st-bg-soft); }
.keys-ep__code:focus-visible, .keys-ep__icon:focus-visible, .keys-ep__more:focus-visible {
  outline: 2px solid var(--st-brand-text); outline-offset: 2px;
}
.keys-ep__icon--done, .keys-ep__icon--done:hover { color: var(--st-ok); }
.keys-ep__icon--test:hover { color: var(--st-warn); }
.keys-ep__glyph { width: 15px; height: 15px; }

.keys-ep__more {
  flex: none; display: inline-flex; align-items: center; gap: 6px;
  height: 30px; padding: 0 9px 0 11px;
  border: 1px solid var(--st-line); border-radius: 999px;
  background: var(--st-bg-soft); color: var(--st-ink-2);
  font-family: inherit; font-size: 0.76rem; line-height: 1; white-space: nowrap;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease),
    background-color var(--st-t-fast) var(--st-ease);
}
.keys-ep__more:hover, .keys-ep__more[data-state='open'] {
  color: var(--st-ink); border-color: var(--st-line-2); background: var(--st-bg);
}
.keys-ep__more-count {
  display: inline-grid; place-items: center; min-width: 17px; height: 17px; padding: 0 5px;
  border-radius: 999px; background: var(--st-brand-soft); color: var(--st-brand-text);
  font-size: 0.68rem; font-weight: 600; font-variant-numeric: tabular-nums;
}
.keys-ep__caret { transition: transform var(--st-t-fast) var(--st-ease); }
.keys-ep__more[data-state='open'] .keys-ep__caret { transform: rotate(180deg); }

@media (max-width: 639px) {
  .keys-ep__bar { flex-wrap: wrap; row-gap: 4px; padding: 8px 10px; }
  .keys-ep__value { order: 1; flex: 1 1 100%; }
  .keys-ep__id { order: 2; flex: 0 1 auto; }
  .keys-ep__more { order: 3; margin-left: auto; height: 34px; }
  .keys-ep__div { display: none; }
  .keys-ep__code { white-space: normal; overflow: visible; overflow-wrap: anywhere; }
  .keys-ep__icon { width: 44px; height: 44px; }
}
</style>

<style>
/* PopoverContent 被 Teleport 到 body，拿不到组件 scoped 属性，浮层内部样式必须写成全局规则 */
.keys-ep__panel {
  display: flex; flex-direction: column;
  width: min(400px, calc(100vw - 24px));
  max-height: min(60dvh, 360px);
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--st-line);
  background: var(--st-bg);
  color: var(--st-ink-2);
}
.keys-ep__panel:focus { outline: none; }
.keys-ep__panel[data-state='open'] { animation: keys-ep-in 150ms var(--st-ease); }
@keyframes keys-ep-in {
  from { opacity: 0; transform: translateY(-4px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .keys-ep__panel[data-state='open'] { animation: none !important; }
}

.keys-ep__panel-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex: none;
  padding: 10px 14px; border-bottom: 1px solid var(--st-line);
}
.keys-ep__panel-title { font-size: 0.76rem; font-weight: 600; color: var(--st-ink-2); }
.keys-ep__panel-hint { font-size: 0.7rem; color: var(--st-ink-3); white-space: nowrap; }

.keys-ep__list {
  flex: 1 1 auto; min-height: 0; margin: 0; padding: 6px;
  list-style: none; overflow-y: auto; overscroll-behavior: contain;
}
.keys-ep__item {
  padding: 8px 8px 9px; border-radius: var(--st-r-sm);
  transition: background-color var(--st-t-fast) var(--st-ease);
}
.keys-ep__item + .keys-ep__item { margin-top: 2px; }
.keys-ep__item:hover { background: var(--st-bg-soft); }
.keys-ep__item-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
.keys-ep__item-name {
  flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: 0.84rem; font-weight: 550; color: var(--st-ink);
}
.keys-ep__item-acts { display: inline-flex; align-items: center; gap: 2px; flex: none; }

.keys-ep__panel .keys-ep__icon {
  display: inline-grid; place-items: center; flex: none;
  width: 28px; height: 28px; padding: 0;
  border: 0; border-radius: var(--st-r-xs); background: none; cursor: pointer;
  color: var(--st-ink-3); text-decoration: none;
  transition: color var(--st-t) var(--st-ease), background-color var(--st-t) var(--st-ease);
}
.keys-ep__panel .keys-ep__icon:hover { color: var(--st-ink); background: var(--st-bg-soft); }
.keys-ep__panel .keys-ep__icon:focus-visible,
.keys-ep__panel .keys-ep__item-url:focus-visible { outline: 2px solid var(--st-brand-text); outline-offset: 2px; }
.keys-ep__panel .keys-ep__icon--done, .keys-ep__panel .keys-ep__icon--done:hover { color: var(--st-ok); }
.keys-ep__panel .keys-ep__icon--test:hover { color: var(--st-warn); }
.keys-ep__panel .keys-ep__glyph { width: 15px; height: 15px; }

.keys-ep__item-url {
  display: block; margin-top: 2px;
  font-family: var(--st-font-mono); font-size: 0.78rem; line-height: 1.5;
  color: var(--st-ink-2); overflow-wrap: anywhere; cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease);
}
.keys-ep__item-url:hover, .keys-ep__item-url:focus { color: var(--st-ink); }
.keys-ep__item-url--copied, .keys-ep__item-url--copied:hover { color: var(--st-ok); }
.keys-ep__item-desc { margin: 3px 0 0; font-size: 0.74rem; line-height: 1.5; color: var(--st-ink-3); overflow-wrap: anywhere; }

@media (max-width: 639px) {
  .keys-ep__panel { width: min(400px, calc(100vw - 32px)); }
  .keys-ep__panel-head { flex-wrap: wrap; row-gap: 2px; }
  .keys-ep__panel .keys-ep__icon { width: 44px; height: 44px; }
}
</style>
