import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'
import { isWeChatWebOAuthEnabled } from '@/utils/authHelpers'
import { normalizeRegistrationEmailSuffixWhitelist } from '@/utils/registrationEmailPolicy'
import type { LoginAgreementDocument, PublicSettings } from '@/types'

const LOGIN_AGREEMENT_STORAGE_KEY = STORAGE_KEYS.loginAgreement

export type AuthPageSettings = Partial<PublicSettings>

/** 登录 / 注册 / 邮箱验证 / 找回密码共享的公开配置、协议与图形验证状态。 */
export function useAuthPageSettings(
  rejectWarningKey = 'legal.loginAgreementPrompt.loginRejectedWarning'
) {
  const appStore = useAppStore()
  const { t } = useI18n()

  const registrationEnabled = ref(false)
  const emailVerifyEnabled = ref(false)
  const promoCodeEnabled = ref(false)
  const invitationCodeEnabled = ref(false)
  const affiliateEnabled = ref(false)
  const turnstileEnabled = ref(false)
  const turnstileSiteKey = ref('')
  const tencentCaptchaEnabled = ref(false)
  const tencentCaptchaAppId = ref('')
  const tencentCaptchaRegion = ref('cn')
  const aliyunCaptchaEnabled = ref(false)
  const aliyunCaptchaSceneId = ref('')
  const aliyunCaptchaPrefix = ref('')
  const aliyunCaptchaRegion = ref('cn')
  const siteName = ref('')
  const linuxdoOAuthEnabled = ref(false)
  const dingtalkOAuthEnabled = ref(false)
  const wechatOAuthEnabled = ref(false)
  const backendModeEnabled = ref(false)
  const oidcOAuthEnabled = ref(false)
  const oidcOAuthProviderName = ref('OIDC')
  const githubOAuthEnabled = ref(false)
  const googleOAuthEnabled = ref(false)
  const passwordResetEnabled = ref(false)
  const passkeyEnabled = ref(false)
  const registrationEmailSuffixWhitelist = ref<string[]>([])
  const emailDomainQuotaEnabled = ref(false)

  const loginAgreementEnabled = ref(false)
  const loginAgreementMode = ref<'modal' | 'checkbox' | string>('modal')
  const loginAgreementUpdatedAt = ref('')
  const loginAgreementRevision = ref('')
  const loginAgreementDocuments = ref<LoginAgreementDocument[]>([])
  const agreementAccepted = ref(false)
  const showAgreementModal = ref(false)

  const aliyunCaptchaReady = computed(
    () =>
      aliyunCaptchaEnabled.value &&
      Boolean(aliyunCaptchaSceneId.value) &&
      Boolean(aliyunCaptchaPrefix.value)
  )
  const actionCaptchaEnabled = computed(
    () =>
      (tencentCaptchaEnabled.value && Boolean(tencentCaptchaAppId.value)) ||
      aliyunCaptchaReady.value
  )
  const captchaEnabled = computed(
    () =>
      (turnstileEnabled.value && Boolean(turnstileSiteKey.value)) ||
      actionCaptchaEnabled.value
  )

  function applyPublicSettings(settings: AuthPageSettings): void {
    registrationEnabled.value = settings.registration_enabled === true
    emailVerifyEnabled.value = settings.email_verify_enabled === true
    promoCodeEnabled.value = settings.promo_code_enabled === true
    invitationCodeEnabled.value = settings.invitation_code_enabled === true
    affiliateEnabled.value = settings.affiliate_enabled === true
    turnstileEnabled.value = settings.turnstile_enabled === true
    turnstileSiteKey.value = settings.turnstile_site_key || ''
    tencentCaptchaEnabled.value = settings.tencent_captcha_enabled === true
    tencentCaptchaAppId.value = settings.tencent_captcha_app_id || ''
    tencentCaptchaRegion.value = settings.tencent_captcha_region || 'cn'
    aliyunCaptchaEnabled.value = settings.aliyun_captcha_enabled === true
    aliyunCaptchaSceneId.value = settings.aliyun_captcha_scene_id || ''
    aliyunCaptchaPrefix.value = settings.aliyun_captcha_prefix || ''
    aliyunCaptchaRegion.value = settings.aliyun_captcha_region || 'cn'
    siteName.value = settings.site_name || ''
    linuxdoOAuthEnabled.value = settings.linuxdo_oauth_enabled === true
    dingtalkOAuthEnabled.value = settings.dingtalk_oauth_enabled === true
    wechatOAuthEnabled.value = isWeChatWebOAuthEnabled(settings as PublicSettings)
    backendModeEnabled.value = settings.backend_mode_enabled === true
    oidcOAuthEnabled.value = settings.oidc_oauth_enabled === true
    oidcOAuthProviderName.value = settings.oidc_oauth_provider_name || 'OIDC'
    githubOAuthEnabled.value = settings.github_oauth_enabled === true
    googleOAuthEnabled.value = settings.google_oauth_enabled === true
    passwordResetEnabled.value = settings.password_reset_enabled === true
    passkeyEnabled.value = settings.passkey_enabled === true
    registrationEmailSuffixWhitelist.value = normalizeRegistrationEmailSuffixWhitelist(
      (settings.registration_email_suffix_whitelist as string[] | undefined) || []
    )
    emailDomainQuotaEnabled.value = settings.registration_email_domain_quota_enabled === true
  }

  function applyLoginAgreementSettings(settings: AuthPageSettings): void {
    const documents = Array.isArray(settings.login_agreement_documents)
      ? (settings.login_agreement_documents as LoginAgreementDocument[]).filter((doc) => doc.title?.trim())
      : []
    loginAgreementDocuments.value = documents
    loginAgreementEnabled.value = settings.login_agreement_enabled === true && documents.length > 0
    loginAgreementMode.value = settings.login_agreement_mode === 'checkbox' ? 'checkbox' : 'modal'
    loginAgreementUpdatedAt.value = (settings.login_agreement_updated_at as string) || ''
    loginAgreementRevision.value =
      (settings.login_agreement_revision as string) ||
      loginAgreementUpdatedAt.value + ':' + documents.map((doc) => doc.id + ':' + doc.title).join('|')

    agreementAccepted.value = !loginAgreementEnabled.value || hasAcceptedLoginAgreement(loginAgreementRevision.value)
    showAgreementModal.value =
      loginAgreementEnabled.value && !agreementAccepted.value && loginAgreementMode.value !== 'checkbox'
  }

  function hasAcceptedLoginAgreement(revision: string): boolean {
    if (!revision) return false
    try {
      const raw = localStorage.getItem(LOGIN_AGREEMENT_STORAGE_KEY)
      if (!raw) return false
      const parsed = JSON.parse(raw) as { revision?: string }
      return parsed.revision === revision
    } catch {
      return false
    }
  }

  function acceptLoginAgreement(): void {
    if (loginAgreementRevision.value) {
      localStorage.setItem(
        LOGIN_AGREEMENT_STORAGE_KEY,
        JSON.stringify({
          revision: loginAgreementRevision.value,
          accepted_at: new Date().toISOString()
        })
      )
    }
    agreementAccepted.value = true
    showAgreementModal.value = false
  }

  function rejectLoginAgreement(): void {
    localStorage.removeItem(LOGIN_AGREEMENT_STORAGE_KEY)
    agreementAccepted.value = false
    showAgreementModal.value = false
    appStore.showWarning(t(rejectWarningKey))
  }

  return {
    registrationEnabled,
    emailVerifyEnabled,
    promoCodeEnabled,
    invitationCodeEnabled,
    affiliateEnabled,
    turnstileEnabled,
    turnstileSiteKey,
    tencentCaptchaEnabled,
    tencentCaptchaAppId,
    tencentCaptchaRegion,
    aliyunCaptchaEnabled,
    aliyunCaptchaSceneId,
    aliyunCaptchaPrefix,
    aliyunCaptchaRegion,
    siteName,
    linuxdoOAuthEnabled,
    dingtalkOAuthEnabled,
    wechatOAuthEnabled,
    backendModeEnabled,
    oidcOAuthEnabled,
    oidcOAuthProviderName,
    githubOAuthEnabled,
    googleOAuthEnabled,
    passwordResetEnabled,
    passkeyEnabled,
    registrationEmailSuffixWhitelist,
    emailDomainQuotaEnabled,
    loginAgreementEnabled,
    loginAgreementMode,
    loginAgreementUpdatedAt,
    loginAgreementRevision,
    loginAgreementDocuments,
    agreementAccepted,
    showAgreementModal,
    aliyunCaptchaReady,
    actionCaptchaEnabled,
    captchaEnabled,
    applyPublicSettings,
    applyLoginAgreementSettings,
    hasAcceptedLoginAgreement,
    acceptLoginAgreement,
    rejectLoginAgreement
  }
}
