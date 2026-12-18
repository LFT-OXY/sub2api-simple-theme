<template>
  <div ref="rootRef" class="relative flex flex-none items-center" @click.stop>
    <button
      ref="triggerRef"
      type="button"
      class="ann__btn"
      :class="{ 'ann__btn--active': open }"
      :aria-label="t('announcements.title')"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="toggleOpen"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <path d="M18 8a6 6 0 10-12 0c0 6-2 7-2 7h16s-2-1-2-7" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M10.3 20a2 2 0 003.4 0" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span v-if="unreadCount > 0" class="ann__badge">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
    </button>

    <div
      v-if="open"
      ref="panelRef"
      class="ann__card"
      role="dialog"
      tabindex="-1"
      :aria-label="t('announcements.title')"
      :style="panelStyle"
      @keydown="onPanelKeydown"
    >
      <header class="ann__head">
        <span class="ann__title">{{ t('announcements.title') }}</span>
        <span v-if="unreadCount > 0" class="ann__unread">{{ t('announcements.newCount', { count: unreadCount }, unreadCount) }}</span>
        <button v-if="unreadCount > 0" type="button" class="ann__markall" :disabled="loading" @click="markAll">
          {{ t('announcements.markAllRead') }}
        </button>
      </header>

      <div v-if="loading && announcements.length === 0" class="ann__state">{{ t('common.loading') }}</div>

      <div v-else-if="announcements.length === 0" class="ann__state">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
          <path d="M4 6h16M4 12h10M4 18h7" stroke-linecap="round" />
        </svg>
        <span>{{ t('announcements.empty') }}</span>
      </div>

      <ul v-else class="ann__list">
        <li v-for="item in announcements" :key="item.id">
          <button type="button" class="ann__item" @click="openDetail(item)">
            <span class="flex items-center gap-2 min-w-0">
              <span class="ann__dot" :class="{ 'ann__dot--on': !item.read_at }" aria-hidden="true"></span>
              <span class="ann__item-title">{{ item.title }}</span>
              <span class="ann__item-date st-num">{{ formatDate(item.created_at) }}</span>
            </span>
            <span class="ann__item-body">{{ excerpt(item.content) }}</span>
          </button>
        </li>
      </ul>
    </div>

    <!-- 详情：点条目后开弹窗，正文长文在这里读 -->
    <AnnouncementDetailDialog v-if="detailMounted" :show="detailOpen" :item="detailItem" @close="closeDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAnnouncementStore } from '@/stores/announcements'
import { announcementPlainText } from '@/theme/utils/announcementText'
import type { UserAnnouncement } from '@/types'

// 详情弹窗才需要 marked + DOMPurify，首次点开公告再下载。
const AnnouncementDetailDialog = defineAsyncComponent(
  () => import('@/theme/components/user/common/AnnouncementDetailDialog.vue'),
)

const { t } = useI18n()
const store = useAnnouncementStore()

const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const open = ref(false)
const detailOpen = ref(false)
const detailMounted = ref(false)
const detailItem = ref<UserAnnouncement | null>(null)
const panelStyle = ref<Record<string, string>>({})

const announcements = computed<UserAnnouncement[]>(() => store.announcements)
const unreadCount = computed<number>(() => store.unreadCount)
const loading = computed<boolean>(() => store.loading)

function updatePosition() {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const compact = window.matchMedia('(max-width: 640px)').matches
  let right = window.innerWidth - rect.right
  if (compact) {
    const container = trigger.closest<HTMLElement>('.cc__top-content, .nv__in')
    const containerRect = container?.getBoundingClientRect()
    if (containerRect) right = window.innerWidth - containerRect.right
  }
  const top = Math.round(rect.bottom + 10)
  const available = Math.max(160, window.innerHeight - top - 16)
  const maxHeight = compact
    ? Math.min(560, Math.round(window.innerHeight * 0.72), available)
    : Math.min(440, Math.round(window.innerHeight * 0.56), available)
  panelStyle.value = {
    position: 'fixed',
    top: top + 'px',
    right: Math.max(0, Math.round(right)) + 'px',
    left: 'auto',
    zIndex: '90',
    maxHeight: maxHeight + 'px',
  }
}

function toggleOpen() {
  if (open.value) {
    close()
    return
  }
  // 先按触发按钮当前位置算好固定定位，再挂载面板；面板默认也是 position: fixed，
  // 不会在插入瞬间参与顶栏 flex 布局而把按钮挤走，导致测到错误的坐标。
  updatePosition()
  open.value = true
  void store.fetchAnnouncements()
  void nextTick(() => {
    updatePosition()
    panelRef.value?.focus({ preventScroll: true })
  })
}

function close() {
  open.value = false
}

function onPanelKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    triggerRef.value?.focus({ preventScroll: true })
  }
}

function onDocumentClick(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && rootRef.value?.contains(target)) return
  close()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    close()
    triggerRef.value?.focus({ preventScroll: true })
  }
}

function onViewportChange() {
  if (open.value) updatePosition()
}

/** 点条目：开弹窗看全文，并顺手标记已读 */
function openDetail(item: UserAnnouncement) {
  detailMounted.value = true
  detailItem.value = item
  detailOpen.value = true
  close()
  if (!item.read_at) void store.markAsRead(item.id)
}

function closeDetail() {
  detailOpen.value = false
}

async function markAll() {
  try {
    await store.markAllAsRead()
  } catch {
    /* store 已打印错误 */
  }
}

onMounted(() => {
  void store.fetchAnnouncements()
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
  window.addEventListener('resize', onViewportChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
  window.removeEventListener('resize', onViewportChange)
})

function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })
}

function excerpt(content: string): string {
  const text = announcementPlainText(content)
  return text.length > 160 ? text.slice(0, 160) + '…' : text
}
</script>

<style scoped>
.ann__btn {
  position: relative;
  display: grid; place-items: center;
  width: 34px; height: 34px; padding: 0;
  border: 1px solid transparent; border-radius: 50%;
  background: none; color: var(--st-ink-2); cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease);
}
.ann__btn:hover, .ann__btn--active { color: var(--st-ink); background: var(--st-bg-soft); border-color: var(--st-line); }
.ann__btn:focus { outline: none; }
.ann__btn:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }
.ann__badge {
  position: absolute; top: 0; right: 0;
  min-width: 15px; height: 15px; padding: 0 4px;
  display: grid; place-items: center;
  border-radius: 999px; background: var(--st-brand); color: var(--st-brand-ink);
  font-size: 0.58rem; font-weight: 700; font-variant-numeric: tabular-nums;
}

.ann__card {
  position: fixed;
  z-index: 90;
  outline: none;
  width: min(420px, calc(100vw - 32px));
  display: flex; flex-direction: column;
  border: 1px solid var(--st-line); border-radius: 16px;
  background: var(--st-bg); box-shadow: var(--st-shadow-3);
  overflow: hidden;
  animation: ann-enter 160ms var(--st-ease) both;
}
.ann__head { display: flex; align-items: center; gap: 8px; padding: 14px 16px; border-bottom: 1px solid var(--st-line); }
.ann__title { font-size: 0.92rem; font-weight: 600; color: var(--st-ink); }
.ann__unread { font-size: 0.74rem; color: var(--st-ink-3); }
.ann__markall {
  margin-left: auto; padding: 4px 10px; border: 1px solid var(--st-line); border-radius: 999px;
  background: none; font-family: inherit; font-size: 0.72rem; color: var(--st-ink-2); cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease);
}
.ann__markall:hover:not(:disabled) { color: var(--st-ink); border-color: var(--st-line-2); }
.ann__markall:disabled { opacity: 0.5; cursor: not-allowed; }

.ann__state {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 44px 16px; color: var(--st-ink-3); font-size: 0.84rem;
}

.ann__list { display: flex; flex-direction: column; margin: 0; padding: 8px; list-style: none; overflow-y: auto; overscroll-behavior: contain; }
.ann__item {
  display: flex; flex-direction: column; gap: 5px; width: 100%;
  padding: 11px 12px; border: 0; border-radius: 10px; background: none;
  font-family: inherit; text-align: left; cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease);
}
.ann__item:hover { background: var(--st-bg-soft); }
.ann__item:focus-visible { outline: 2px solid var(--st-brand); outline-offset: -2px; }

.ann__dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--st-line-2); }
.ann__dot--on { background: var(--st-brand); box-shadow: 0 0 0 3px var(--st-brand-soft); }
.ann__item-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.86rem; font-weight: 550; color: var(--st-ink); }
.ann__item-date { flex: none; font-size: 0.7rem; color: var(--st-ink-3); }
.ann__item-body { display: block; padding-inline-start: 14px; font-size: 0.78rem; line-height: 1.5; color: var(--st-ink-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

@media (min-width: 1024px) {
  .ann__card {
    width: min(560px, calc(100vw - 32px));
  }
  .ann__item-body {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 0.85rem;
    color: var(--st-ink-2);
  }
}

@keyframes ann-enter { from { opacity: 0; transform: translateY(-6px) scale(0.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ann__card { animation: none; } }
</style>
