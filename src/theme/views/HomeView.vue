<template>
  <div v-if="hasHomeContent" class="st-root st-root--user-palette">
    <iframe
      v-if="isHomeContentUrl"
      :src="homeContent.trim()"
      class="home-frame w-full border-0"
      title="home"
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
      referrerpolicy="no-referrer"
    />
    <div v-else v-html="homeContentHtml"></div>
  </div>

  <UserShell v-else>
    <div class="home">
      <!-- ============ 首屏：开局文字逐行升起 ============ -->
      <section ref="heroRef" class="hero">
        <div class="hero__bg" aria-hidden="true"><GridBg /></div>
        <div class="st-shell hero__inner">
          <!-- 左：主张（kicker / 主标题 / 副标题 / 说明 / 按钮）；右：事实清单 -->
          <div class="hero__lead">
            <!-- 只有主标题与副标题做逐字升起；kicker 与说明文字静态呈现，避免整屏都在动 -->
            <p class="hero__kicker">{{ c('home.heroKicker') }}</p>
            <h1 class="hero__title">
              <span class="hero__name"><SplitText :text="siteName" tag="span" /></span>
              <span class="hero__sub"><SplitText :text="c('home.heroSubtitle')" tag="span" :delay="140" /></span>
            </h1>
            <p class="hero__line">{{ c('home.heroDescription') }}</p>
            <div class="hero__cta">
              <router-link :to="primaryTarget" class="st-btn st-btn--primary st-btn--lg">
                {{ isAuthenticated ? c('home.ctaConsole') : c('home.heroGetStarted') }}
              </router-link>
              <a v-if="docUrl" :href="docUrl" target="_blank" rel="noopener noreferrer" class="st-btn st-btn--quiet st-btn--lg">{{ c('home.ctaDocs') }}</a>
            </div>
          </div>
          <!-- 右侧竖排事实清单：编号 + 数字 + 说明，靠分隔线分组 -->
          <dl class="hero__facts">
            <div v-for="(f, i) in facts" :key="f.label" class="hero__fact">
              <dt class="hero__fact-num">{{ f.num }}</dt>
              <dd class="hero__fact-label">
                <span class="hero__fact-idx">{{ String(i + 1).padStart(2, '0') }}</span>
                {{ f.label }}
              </dd>
            </div>
          </dl>
        </div>
        <!-- 下滑提示：圆形描边按钮 + 向下箭头，点击滚到下一区块 -->
        <button type="button" class="hero__scroll" :aria-label="c('home.scrollHint')" @click="scrollToNext">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 5v14m0 0-6-6m6 6 6-6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </section>

      <!-- 下方区块在首帧之后、滚动到附近时才按需加载 -->
      <div ref="belowAnchor" class="home__below-anchor" aria-hidden="true"></div>
      <HomeBelowFold
        v-if="belowMounted"
        :site-name="siteName"
        :primary-target="primaryTarget"
        :doc-url="docUrl"
        :is-authenticated="isAuthenticated"
      />
    </div>
  </UserShell>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import UserShell from '@/theme/components/shell/UserShell.vue'
import { useUserPalette } from '@/theme/components/shell/userPalette'
import { useHomeHeroCopy } from '@/composables/copy/simpleHomeHero'
import { sanitizeUrl } from '@/utils/url'
import GridBg from './home/fx/GridBg.vue'
import SplitText from './home/fx/SplitText.vue'
import { useDeferredMount } from '@/theme/utils/useDeferredMount'
import './home/home.css'

// 下方区块独立 chunk：首屏只留主视觉，滚动到附近再加载。
const HomeBelowFold = defineAsyncComponent(() => import('./home/HomeBelowFold.vue'))

useUserPalette()
const appStore = useAppStore()
const authStore = useAuthStore()
const { c } = useHomeHeroCopy()

const { target: belowAnchor, mounted: belowMounted, mountNow: mountBelowNow } = useDeferredMount<HTMLElement>({ rootMargin: '0px 0px -120px 0px' })

const homeContent = computed(() => appStore.cachedPublicSettings?.home_content || '')

/**
 * 自定义首页 HTML 的净化结果。
 *
 * DOMPurify 约 40 kB(gzip 15 kB)，只有管理员配了 home_content 才用得上，
 * 所以做成按需加载：没配自定义首页的访客完全不下载它，首屏少一个依赖。
 * 净化完成前先不渲染，避免把未净化的 HTML 插进 DOM。
 */
const homeContentHtml = ref('')
watch(homeContent, async (raw) => {
  const content = raw.trim()
  // iframe 模式不走 v-html，无需净化
  if (!content || content.startsWith('http://') || content.startsWith('https://')) {
    homeContentHtml.value = ''
    return
  }
  const { default: DOMPurify } = await import('dompurify')
  homeContentHtml.value = DOMPurify.sanitize(content, { USE_PROFILES: { html: true } })
}, { immediate: true })
const hasHomeContent = computed(() => homeContent.value.trim().length > 0)
const isHomeContentUrl = computed(() => {
  const content = homeContent.value.trim()
  return content.startsWith('http://') || content.startsWith('https://')
})
const docUrl = computed(() => sanitizeUrl(appStore.cachedPublicSettings?.doc_url || appStore.docUrl || '', { allowRelative: true }))
const isAuthenticated = computed(() => authStore.isAuthenticated)
const consoleTarget = computed(() => appStore.backendModeEnabled && authStore.isAdmin ? '/admin/dashboard' : '/dashboard')
// 未登录默认进登录页（与顶栏一致），需要注册的入口在登录页内
const primaryTarget = computed(() => isAuthenticated.value ? consoleTarget.value : '/login')
// 品牌未知时为空：宁可先空着，也不要闪出内置品牌名
const siteName = computed(() => appStore.siteName)
/** 首屏事实标签：数字 + 说明，替代原先的标签行与数据条 */
const facts = computed(() => [
  { num: '3', label: c('home.statProtocols') },
  { num: '1', label: c('home.statBill') },
  { num: '0', label: c('home.statAccounts') },
])

/* ---------- 首屏下滑提示：点击滚到下一区块 ---------- */
const heroRef = ref<HTMLElement | null>(null)
function scrollToNext(): void {
  mountBelowNow()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  belowAnchor.value?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

onMounted(() => {
  if (!authStore.isAuthenticated) authStore.checkAuth?.()
  appStore.fetchPublicSettings()
})
</script>
