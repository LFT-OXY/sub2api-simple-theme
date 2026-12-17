<template>
  <UserShell>
    <section class="st-section profile-page">
      <div class="st-shell">
        <div class="profile-sections" data-testid="profile-shell">
          <!-- 身份与绑定 -->
          <section class="profile-section st-reveal" style="--i: 3">
            <ProfileInfoCard
              :user="user"
              :linuxdo-enabled="linuxdoOAuthEnabled"
              :dingtalk-enabled="dingtalkOAuthEnabled"
              :oidc-enabled="oidcOAuthEnabled"
              :oidc-provider-name="oidcOAuthProviderName"
              :wechat-enabled="wechatOAuthEnabled"
              :wechat-open-enabled="wechatOAuthOpenEnabled"
              :wechat-mp-enabled="wechatOAuthMPEnabled"
            />
          </section>

          <!-- 安全：首屏下方区块，接近视口后再挂载并加载组件 -->
          <section ref="securityAnchor" class="profile-section st-reveal" style="--i: 4">
            <div v-if="securityMounted" class="profile-security">
              <ProfilePasswordForm class="profile-security__password" />
              <ProfileTotpCard />
              <ProfilePasskeyCard :enabled="passkeyEnabled" />
            </div>
          </section>

          <!-- 余额提醒 -->
          <section v-if="user && balanceLowNotifyEnabled && securityMounted" class="profile-section st-reveal" style="--i: 5">
            <ProfileBalanceNotifyCard
              :enabled="user.balance_notify_enabled ?? true"
              :threshold="user.balance_notify_threshold"
              :extra-emails="user.balance_notify_extra_emails ?? []"
              :system-default-threshold="systemDefaultThreshold"
              :user-email="user.email"
            />
          </section>

        </div>
      </div>
    </section>
  </UserShell>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import UserShell from '@/theme/components/shell/UserShell.vue'
import ProfileInfoCard from '@/theme/components/user/profile/ProfileInfoCard.vue'
// 安全与余额提醒区块都在首屏下方：按需加载组件与接口。
const ProfilePasswordForm = defineAsyncComponent(() => import('@/theme/components/user/profile/ProfilePasswordForm.vue'))
const ProfileTotpCard = defineAsyncComponent(() => import('@/theme/components/user/profile/ProfileTotpCard.vue'))
const ProfilePasskeyCard = defineAsyncComponent(() => import('@/theme/components/user/profile/ProfilePasskeyCard.vue'))
const ProfileBalanceNotifyCard = defineAsyncComponent(() => import('@/theme/components/user/profile/ProfileBalanceNotifyCard.vue'))
import { isWeChatWebOAuthEnabled } from '@/utils/wechatOAuth'
import type { PublicSettings } from '@/types'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'


const appStore = useAppStore()
const authStore = useAuthStore()
const user = computed(() => authStore.user)

const balanceLowNotifyEnabled = ref(false)
const systemDefaultThreshold = ref(0)
const linuxdoOAuthEnabled = ref(false)
const dingtalkOAuthEnabled = ref(false)
const wechatOAuthEnabled = ref(false)
const wechatOAuthOpenEnabled = ref<boolean | undefined>(undefined)
const wechatOAuthMPEnabled = ref<boolean | undefined>(undefined)
const oidcOAuthEnabled = ref(false)
const oidcOAuthProviderName = ref('OIDC')
const passkeyEnabled = ref(false)
const securityAnchor = ref<HTMLElement | null>(null)
const securityMounted = ref(false)
let securityObserver: IntersectionObserver | null = null
function afterFirstPaint(delay = 250): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => { window.setTimeout(resolve, delay) })
  })
}
function armSecurityMount() {
  const el = securityAnchor.value
  if (!el || typeof IntersectionObserver === 'undefined') {
    securityMounted.value = true
    return
  }
  securityObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    securityMounted.value = true
    securityObserver?.disconnect()
    securityObserver = null
  }, { rootMargin: '80px 0px' })
  securityObserver.observe(el)
}
onBeforeUnmount(() => {
  securityObserver?.disconnect()
  securityObserver = null
})

function applyPublicSettings(settings: PublicSettings): void {
  balanceLowNotifyEnabled.value = settings.balance_low_notify_enabled ?? false
  systemDefaultThreshold.value = settings.balance_low_notify_threshold ?? 0
  linuxdoOAuthEnabled.value = settings.linuxdo_oauth_enabled ?? false
  dingtalkOAuthEnabled.value = settings.dingtalk_oauth_enabled ?? false
  wechatOAuthEnabled.value = isWeChatWebOAuthEnabled(settings)
  wechatOAuthOpenEnabled.value = typeof settings.wechat_oauth_open_enabled === 'boolean'
    ? settings.wechat_oauth_open_enabled
    : undefined
  wechatOAuthMPEnabled.value = typeof settings.wechat_oauth_mp_enabled === 'boolean'
    ? settings.wechat_oauth_mp_enabled
    : undefined
  oidcOAuthEnabled.value = settings.oidc_oauth_enabled ?? false
  oidcOAuthProviderName.value = settings.oidc_oauth_provider_name || 'OIDC'
  passkeyEnabled.value = settings.passkey_enabled === true
}

const cachedSettings = appStore.cachedPublicSettings
if (cachedSettings) applyPublicSettings(cachedSettings)
// 公开配置已由 HTML 预取，提前挂好回调让启用状态在首帧前就位。
void appStore.fetchPublicSettings()
  .then((settings) => {
    if (settings) applyPublicSettings(settings)
  })
  .catch((error) => {
    console.error('Failed to load settings:', error)
  })

onMounted(() => {
  void afterFirstPaint(0).then(armSecurityMount)
  // 用户资料刷新延后到首屏绘制之后，避免 auth API 进入 FCP 关键路径。
  window.requestAnimationFrame(() => window.setTimeout(() => {
    void authStore.refreshUser().catch((error) => {
      console.error('Failed to refresh profile:', error)
    })
  }, 250))
})
</script>

<style scoped>
.profile-page { padding-top: clamp(16px, 2vw, 24px); }
.profile-head { margin-bottom: clamp(14px, 1.6vw, 20px); }
.profile-head .st-display-2 { margin-top: 14px; }
.profile-head .st-lede { margin-top: 14px; }

/* ---- 段落节奏：细线 + 序号，靠排版分层，不再堆卡片 ---- */
.profile-sections { display: flex; flex-direction: column; gap: var(--st-console-gap, 16px); min-width: 0; }
.profile-section { display: flex; flex-direction: column; gap: var(--st-console-gap, 16px); min-width: 0; }
/* ---- 安全：左右两列，密码表单纵向占两格，避免右下留空 ---- */
.profile-security { display: grid; grid-template-columns: 1fr; gap: var(--st-console-gap, 16px); align-items: start; }
@media (min-width: 960px) {
  .profile-security { grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); }
  .profile-security__password { grid-row: span 2; }
}

:deep(.st-card) { box-shadow: var(--st-shadow-2); }
:deep(.profile-hero) { box-shadow: var(--st-shadow-2); }
@media (max-width: 719px) {
  :deep(.st-btn) { min-height: 44px; }
  :deep(.profile-switch) { min-height: 44px; }
}

/* 禁用态主按钮：保持品牌色 + 半透明，与其他主按钮一致 */
:deep(.st-btn--primary[disabled]),
:deep(.st-btn--primary[aria-disabled="true"]) {
  background: var(--st-brand);
  border-color: var(--st-brand-text);
  color: var(--st-brand-ink);
  opacity: 0.4;
}
</style>
