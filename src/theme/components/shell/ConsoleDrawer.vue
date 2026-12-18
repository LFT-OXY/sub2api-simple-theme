<template>
  <Transition name="cc-drawer">
    <div v-if="open" id="cc-drawer" class="cc__drawer" @click.stop>
      <nav ref="drawerLinksEl" class="cc__drawer-links" data-tour="drawer-nav" :aria-label="c('console.navigation')" @click.capture="navCapture">
        <span class="cc__drawer-slider" :class="{ 'cc__drawer-slider--motion': drawerSliderMoving }"
          :style="drawerSliderStyle" aria-hidden="true"></span>
        <div v-for="group in groups" :key="group.key" class="cc__drawer-group" role="group" :aria-label="group.label">
          <span class="cc__nav-caption" aria-hidden="true">{{ group.label }}</span>
          <router-link
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="cc__drawer-item"
            :data-tour="item.to === '/keys' ? 'drawer-keys' : undefined"
            :class="{ 'cc__drawer-item--on': pendingTo !== null ? pendingTo === item.to : isActive(item.to) }"
            @pointerenter="preloadRoute(item.to)"
            @pointerdown="preloadRoute(item.to)"
          >
            <span class="cc__drawer-ico" aria-hidden="true">
              <span v-if="item.iconSvg" class="cc__custom-ico" v-html="item.iconSvg"></span>
              <Icon v-else :name="iconForNav(item.to)" size="md" :stroke-width="1.6" />
            </span>
            <span class="cc__drawer-label">{{ item.label }}</span>
          </router-link>
        </div>
      </nav>
      <div class="cc__drawer-prefs">
        <div class="cc__drawer-row">
          <span class="cc__drawer-row-label">{{ c('console.theme') }}</span>
          <ThemeToggle variant="tabs" class="cc__drawer-theme" />
        </div>
        <div class="cc__drawer-row">
          <span class="cc__drawer-row-label">{{ c('console.language') }}</span>
          <LocaleSwitcher block class="cc__drawer-lang" />
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSimpleCopy } from '@/composables/useSimpleCopy'
import ThemeToggle from './ThemeToggle.vue'
import LocaleSwitcher from '@/theme/components/common/LocaleSwitcher.vue'
import { Icon } from '@/theme/components/icons'
import { iconForNav } from './navIcons'
import { useSlidingIndicator } from '@/theme/composables/useSlidingIndicator'

interface NavItem { to: string; label: string; iconSvg?: string }
interface NavGroup { key: string; label: string; items: NavItem[] }

const props = defineProps<{
  open: boolean
  groups: NavGroup[]
  pendingTo: string | null
  navCapture: (event: MouseEvent) => void
  preloadRoute: (to: string) => void
}>()

const route = useRoute()
const { c } = useSimpleCopy()
function isActive(to: string) {
  return route.path === to || route.path.startsWith(to + '/')
}

const drawerLinksEl = ref<HTMLElement | null>(null)
const {
  style: drawerSliderStyle,
  moving: drawerSliderMoving,
  place: placeDrawerSlider,
  reset: resetDrawerSlider,
} = useSlidingIndicator({ axis: 'y', size: 'height' })

function syncDrawerSlider(): void {
  const links = drawerLinksEl.value
  if (!links) return
  placeDrawerSlider(links.offsetWidth > 0 ? links.querySelector<HTMLElement>('.cc__drawer-item--on') : null)
}

function scrollDrawerToActive(): void {
  const container = drawerLinksEl.value
  const el = container?.querySelector<HTMLElement>('.cc__drawer-item--on')
  if (!container || !el) return
  const max = container.scrollHeight - container.clientHeight
  if (max <= 1) return
  const centered = el.offsetTop - (container.clientHeight - el.offsetHeight) / 2
  const previousBehavior = container.style.scrollBehavior
  container.style.scrollBehavior = 'auto'
  container.scrollTop = Math.max(0, Math.min(centered, max))
  container.style.scrollBehavior = previousBehavior
}

watch(() => props.open, (open) => {
  if (!open) {
    resetDrawerSlider()
    return
  }
  void nextTick().then(() => {
    scrollDrawerToActive()
    syncDrawerSlider()
    requestAnimationFrame(syncDrawerSlider)
  })
})

watch(
  [() => route.fullPath, () => props.pendingTo, () => props.groups.length],
  () => {
    if (!props.open) return
    void nextTick().then(() => {
      syncDrawerSlider()
      requestAnimationFrame(syncDrawerSlider)
    })
  },
)

onMounted(() => {
  window.addEventListener('resize', syncDrawerSlider)
  if (props.open) syncDrawerSlider()
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', syncDrawerSlider)
})
</script>

<style scoped src="./console-drawer.css"></style>
