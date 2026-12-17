<template>
  <aside class="cc__rail" :class="{ 'cc__rail--collapsed': collapsed }">
    <div class="cc__rail-head">
      <BrandMark to="/dashboard" class="cc__brand" :aria-label="collapsed && brandName ? brandName : undefined" />
      <span v-if="railVersion" class="cc__rail-version st-num" :title="railVersion" :aria-hidden="collapsed">{{ railVersion }}</span>
    </div>

    <nav id="cc-rail-nav" ref="railNavEl" class="cc__rail-nav" data-tour="rail-nav" :aria-label="c('console.navigation')" @click.capture="navCapture">
      <span class="cc__rail-slider" :class="{ 'cc__rail-slider--motion': railSliderMoving }"
        :style="railSliderStyle" aria-hidden="true"></span>
      <div v-for="group in groups" :key="group.key" class="cc__rail-group" role="group" :aria-label="group.label">
        <span class="cc__nav-caption" aria-hidden="true">{{ group.label }}</span>
        <router-link
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="cc__rail-item"
          :data-tour="item.to === '/keys' ? 'rail-keys' : undefined"
          :aria-label="item.label"
          :title="collapsed ? item.label : undefined"
          :class="{ 'cc__rail-item--on': pendingTo !== null ? pendingTo === item.to : isActive(item.to) }"
          @pointerenter="preloadRoute(item.to)"
          @pointerdown="preloadRoute(item.to)"
          @focus="preloadRoute(item.to)"
        >
          <span class="cc__rail-ico" aria-hidden="true">
            <span v-if="item.iconSvg" class="cc__custom-ico" v-html="item.iconSvg"></span>
            <Icon v-else :name="iconForNav(item.to)" size="md" :stroke-width="1.6" />
          </span>
          <span class="cc__rail-label">{{ item.label }}</span>
        </router-link>
      </div>
    </nav>

    <div class="cc__rail-prefs">
      <div class="cc__rail-theme">
        <div class="cc__rail-theme-tabs" :inert="collapsed" :aria-hidden="collapsed">
          <ThemeToggle variant="tabs" />
        </div>
        <div class="cc__rail-theme-icon" :inert="!collapsed" :aria-hidden="!collapsed">
          <ThemeToggle variant="icon" />
        </div>
      </div>
      <button
        type="button"
        class="cc__rail-toggle"
        aria-controls="cc-rail-nav"
        :aria-expanded="!collapsed"
        :aria-label="railToggleLabel"
        :title="railToggleLabel"
        @click="emit('update:collapsed', !collapsed)"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
          <path d="M9 5v14" />
          <path class="cc__rail-toggle-chevron" d="m16 9-3 3 3 3" />
        </svg>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSimpleCopy } from '@/composables/useSimpleCopy'
import BrandMark from './BrandMark.vue'
import ThemeToggle from './ThemeToggle.vue'
import { Icon } from '@/theme/components/icons'
import { iconForNav } from './navIcons'
import { useSlidingIndicator } from '@/theme/composables/useSlidingIndicator'

interface NavItem { to: string; label: string; iconSvg?: string }
interface NavGroup { key: string; label: string; items: NavItem[] }

const props = defineProps<{
  collapsed: boolean
  groups: NavGroup[]
  brandName: string
  railVersion: string
  pendingTo: string | null
  navCapture: (event: MouseEvent) => void
  preloadRoute: (to: string) => void
}>()
const emit = defineEmits<{ 'update:collapsed': [value: boolean] }>()

const route = useRoute()
const { c } = useSimpleCopy()
const railToggleLabel = computed(() => c(props.collapsed ? 'console.expand' : 'console.collapse'))
function isActive(to: string) {
  return route.path === to || route.path.startsWith(to + '/')
}

const railNavEl = ref<HTMLElement | null>(null)
const {
  style: railSliderStyle,
  moving: railSliderMoving,
  place: placeRailSlider,
} = useSlidingIndicator({ axis: 'y', size: 'height' })

function syncRailSlider(): void {
  const nav = railNavEl.value
  if (!nav) return
  placeRailSlider(nav.offsetWidth > 0 ? nav.querySelector<HTMLElement>('.cc__rail-item--on') : null)
}

let railSliderSettleTimer: ReturnType<typeof setTimeout> | undefined
function scheduleRailSliderSettle(): void {
  if (railSliderSettleTimer !== undefined) clearTimeout(railSliderSettleTimer)
  const nav = railNavEl.value
  const duration = nav ? parseFloat(getComputedStyle(nav).getPropertyValue('--cc-rail-duration')) : 0
  railSliderSettleTimer = setTimeout(() => {
    railSliderSettleTimer = undefined
    syncRailSlider()
  }, (Number.isFinite(duration) ? duration : 0) + 60)
}

watch(
  [() => route.fullPath, () => props.pendingTo, () => props.collapsed, () => props.groups.length],
  () => {
    void nextTick().then(() => {
      syncRailSlider()
      requestAnimationFrame(syncRailSlider)
      scheduleRailSliderSettle()
    })
  },
  { immediate: true },
)

onMounted(() => {
  syncRailSlider()
  window.addEventListener('resize', syncRailSlider)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', syncRailSlider)
  if (railSliderSettleTimer !== undefined) clearTimeout(railSliderSettleTimer)
})
</script>

<style scoped src="./console-rail.css"></style>
