<template>
  <AuthLayout>
    <div class="auth-form">
      <div class="auth-form__head">
        <h2 class="st-display-3 auth-form__title">
          {{ tt('callbackTitle', { providerName }) }}
        </h2>
        <p class="st-body auth-form__lede">
          {{
            isProcessing
              ? tt('callbackProcessing', { providerName })
              : tt('callbackHint')
          }}
        </p>
      </div>

      <transition name="fade">
        <div v-if="authFlowVisible" class="auth-form__body">
          <div
            v-if="adoptionRequired && (suggestedDisplayName || suggestedAvatarUrl)"
            class="rounded-xl border border-line bg-ui-soft p-4"
          >
            <div class="auth-alt__list">
              <div class="space-y-1">
                <p class="text-sm font-medium text-ui dark:text-white">
                  {{ t('auth.oauthFlow.profileDetailsTitle', { providerName }) }}
                </p>
                <p class="text-xs text-ui-2">
                  {{ t('auth.oauthFlow.profileDetailsDescription', { providerName }) }}
                </p>
              </div>

              <label
                v-if="suggestedDisplayName"
                class="flex items-start gap-3 rounded-lg border border-line bg-ui-bg p-3 text-sm"
              >
                <input v-model="adoptDisplayName" type="checkbox" class="mt-1 h-4 w-4" />
                <span class="space-y-1">
                  <span class="block font-medium text-ui dark:text-white">
                    {{ t('auth.oauthFlow.useDisplayName') }}
                  </span>
                  <span class="block text-ui-2">
                    {{ suggestedDisplayName }}
                  </span>
                </span>
              </label>

              <label
                v-if="suggestedAvatarUrl"
                class="flex items-start gap-3 rounded-lg border border-line bg-ui-bg p-3 text-sm"
              >
                <input v-model="adoptAvatar" type="checkbox" class="mt-1 h-4 w-4" />
                <img
                  :src="suggestedAvatarUrl"
                  :alt="t('auth.oauthFlow.avatarAlt', { providerName })"
                  class="h-10 w-10 rounded-full border border-line object-cover"
                />
                <span class="space-y-1">
                  <span class="block font-medium text-ui dark:text-white">
                    {{ t('auth.oauthFlow.useAvatar') }}
                  </span>
                  <span class="block break-all text-ui-2">
                    {{ suggestedAvatarUrl }}
                  </span>
                </span>
              </label>
            </div>
          </div>

          <template v-if="needsInvitation">
            <p class="text-sm text-ui-2">
              {{ tt('invitationRequired', { providerName }) }}
            </p>
            <div>
              <input
                v-model="invitationCode"
                type="text"
                class="st-input w-full"
                :placeholder="t('auth.invitationCodePlaceholder')"
                :disabled="isSubmitting"
                @keyup.enter="handleSubmitInvitation"
              />
            </div>
            <button
              class="st-btn st-btn--primary st-btn--lg auth-form__submit"
              :disabled="isSubmitting || !invitationCode.trim()"
              @click="handleSubmitInvitation"
            >
              {{
                isSubmitting
                  ? tt('completing')
                  : tt('completeRegistration')
              }}
            </button>

            <div v-if="isWechat" class="rounded-xl border border-line bg-ui-soft p-4">
              <div class="auth-alt__list">
                <div class="space-y-1">
                  <p class="text-sm font-medium text-ui dark:text-white">
                    {{ t('auth.alreadyHaveAccount') }}
                  </p>
                  <p class="text-xs text-ui-2">
                    {{
                      hasCurrentAuthToken
                        ? t('auth.oauthFlow.bindCurrentAccountDescription', { providerName })
                        : t('auth.oauthFlow.signInThenBindDescription', { providerName })
                    }}
                  </p>
                </div>

                <input
                  v-if="!hasCurrentAuthToken"
                  v-model="existingAccountEmail"
                  data-testid="existing-account-email"
                  type="email"
                  class="st-input w-full"
                  :placeholder="t('auth.emailPlaceholder')"
                  :disabled="isSubmitting"
                />

                <button
                  data-testid="existing-account-submit"
                  type="button"
                  class="st-btn auth-alt__btn"
                  :disabled="isSubmitting"
                  @click="handleExistingAccountBinding"
                >
                  {{ hasCurrentAuthToken ? t('auth.oauthFlow.bindCurrentAccount') : t('auth.signIn') }}
                </button>
              </div>
            </div>
          </template>

          <template v-else-if="isWechat && needsChooser">
            <div class="rounded-xl border border-line bg-ui-soft p-4">
              <div class="auth-form__body">
                <div class="space-y-1">
                  <p class="text-sm font-medium text-ui dark:text-white">
                    {{ t('auth.oauthFlow.chooseHowToContinue') }}
                  </p>
                  <p class="text-xs text-ui-2">
                    {{ t('auth.oauthFlow.chooseAccountActionHint') }}
                  </p>
                </div>

                <button
                  data-testid="wechat-choice-bind-existing"
                  type="button"
                  class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                  :disabled="isSubmitting"
                  @click="switchToBindLoginMode()"
                >
                  {{ t('auth.oauthFlow.bindExistingAccount') }}
                </button>

                <button
                  data-testid="wechat-choice-create-account"
                  type="button"
                  class="st-btn auth-alt__btn"
                  :disabled="isSubmitting"
                  @click="switchToCreateAccountMode()"
                >
                  {{ t('auth.oauthFlow.createNewAccount') }}
                </button>
              </div>
            </div>
          </template>

          <template v-else-if="needsAdoptionConfirmation">
            <p class="text-sm text-ui-2">
              {{ t('auth.oauthFlow.reviewProfileBeforeContinue', { providerName }) }}
            </p>
            <button class="st-btn st-btn--primary st-btn--lg auth-form__submit" :disabled="isSubmitting" @click="handleContinueLogin">
              {{ isSubmitting ? t('common.processing') : t('auth.continue') }}
            </button>
          </template>

          <template v-else-if="needsChooser">
            <div class="rounded-xl border border-line bg-ui-soft p-4">
              <div class="auth-form__body">
                <div class="space-y-1">
                  <p class="text-sm font-medium text-ui dark:text-white">
                    {{ t('auth.oauthFlow.chooseHowToContinue') }}
                  </p>
                  <p class="text-xs text-ui-2">
                    {{
                      pendingAccountEmail
                        ? t('auth.oauthFlow.suggestedEmail', { email: pendingAccountEmail })
                        : t('auth.oauthFlow.chooseAccountActionHint')
                    }}
                  </p>
                </div>

                <div class="grid gap-3 sm:grid-cols-2">
                  <button
                    class="st-btn auth-alt__btn"
                    :disabled="isSubmitting"
                    @click="switchToBindLoginMode()"
                  >
                    {{ t('auth.oauthFlow.bindExistingAccount') }}
                  </button>
                  <button
                    class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                    :disabled="isSubmitting"
                    @click="switchToCreateAccountMode"
                  >
                    {{ t('auth.oauthFlow.createNewAccount') }}
                  </button>
                </div>
              </div>
            </div>
          </template>

          <template v-else-if="needsCreateAccount">
            <p class="text-sm text-ui-2">
              {{ t('auth.oauthFlow.createAccountHint') }}
            </p>
            <PendingOAuthCreateAccountForm
              :test-id-prefix="provider"
              :initial-email="pendingAccountEmail"
              :is-submitting="isSubmitting"
              :error-message="accountActionError"
              @submit="handleCreateAccount"
              @switch-to-bind="switchToBindLoginMode"
            />
            <button
              v-if="isWechat && showBackToChooser"
              class="st-btn auth-alt__btn"
              :disabled="isSubmitting"
              @click="switchToCreateAccountMode()"
            >
              {{ t('auth.oauthFlow.createNewAccount') }}
            </button>
          </template>

          <template v-else-if="needsBindLogin">
            <template v-if="isWechat">
              <p class="text-sm text-ui-2">
                {{ t('auth.oauthFlow.bindSignInToExistingAccount', { providerName }) }}
              </p>
              <div
                v-if="hasCurrentAuthToken"
                class="rounded-xl border border-line bg-ui-soft p-4"
              >
                <div class="auth-alt__list">
                  <div class="space-y-1">
                    <p class="text-sm font-medium text-ui dark:text-white">
                      {{ t('auth.oauthFlow.bindCurrentAccountTitle') }}
                    </p>
                    <p class="text-xs text-ui-2">
                      {{ t('auth.oauthFlow.bindCurrentAccountDescription', { providerName }) }}
                    </p>
                  </div>

                  <button
                    data-testid="existing-account-submit"
                    type="button"
                    class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                    :disabled="isSubmitting"
                    @click="handleBindCurrentAccount"
                  >
                    {{ isSubmitting ? t('common.processing') : t('auth.oauthFlow.bindCurrentAccount') }}
                  </button>
                </div>
              </div>
              <div v-else class="auth-alt__list">
                <input
                  v-model="bindLoginEmail"
                  data-testid="wechat-bind-login-email"
                  type="email"
                  class="st-input w-full"
                  :placeholder="t('auth.emailPlaceholder')"
                  :disabled="isSubmitting"
                  @keyup.enter="handleBindLogin"
                />
                <input
                  v-model="bindLoginPassword"
                  data-testid="wechat-bind-login-password"
                  type="password"
                  class="st-input w-full"
                  :placeholder="t('auth.passwordPlaceholder')"
                  :disabled="isSubmitting"
                  @keyup.enter="handleBindLogin"
                />
                <button
                  data-testid="wechat-bind-login-submit"
                  class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                  :disabled="isSubmitting || !bindLoginEmail.trim() || !bindLoginPassword"
                  @click="handleBindLogin"
                >
                  {{ isSubmitting ? t('common.processing') : t('auth.oauthFlow.logInAndBind') }}
                </button>
              </div>
              <button
                v-if="showBackToChooser"
                class="st-btn auth-alt__btn"
                :disabled="isSubmitting"
                @click="switchToCreateAccountMode()"
              >
                {{ t('auth.oauthFlow.createNewAccount') }}
              </button>
            </template>

            <template v-else>
              <p class="text-sm text-ui-2">
                {{ t('auth.oauthFlow.bindLoginHint', { providerName }) }}
              </p>
              <div class="auth-alt__list">
                <input
                  v-model="bindLoginEmail"
                  :data-testid="provider + '-bind-login-email'"
                  type="email"
                  class="st-input w-full"
                  :placeholder="t('auth.emailPlaceholder')"
                  :disabled="isSubmitting"
                  @keyup.enter="handleBindLogin"
                />
                <input
                  v-model="bindLoginPassword"
                  :data-testid="provider + '-bind-login-password'"
                  type="password"
                  class="st-input w-full"
                  :placeholder="t('auth.passwordPlaceholder')"
                  :disabled="isSubmitting"
                  @keyup.enter="handleBindLogin"
                />
                <button
                  :data-testid="provider + '-bind-login-submit'"
                  class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                  :disabled="isSubmitting || !bindLoginEmail.trim() || !bindLoginPassword"
                  @click="handleBindLogin"
                >
                  {{ isSubmitting ? t('common.processing') : t('auth.oauthFlow.logInAndBind') }}
                </button>
                <button
                  v-if="canReturnToCreateAccount"
                  class="st-btn auth-alt__btn"
                  :disabled="isSubmitting"
                  @click="switchToCreateAccountMode"
                >
                  {{ t('auth.oauthFlow.useDifferentEmail') }}
                </button>
              </div>
            </template>
          </template>

          <template v-else-if="needsTotpChallenge">
            <p class="text-sm text-ui-2">
              {{
                t('auth.oauthFlow.totpHint', {
                  providerName,
                  account: totpUserEmailMasked || t('auth.oauthFlow.yourAccount')
                })
              }}
            </p>
            <div class="auth-alt__list">
              <input
                v-model="totpCode"
                :data-testid="provider + '-bind-login-totp'"
                type="text"
                inputmode="numeric"
                maxlength="6"
                class="st-input w-full"
                placeholder="123456"
                :disabled="isSubmitting"
                @keyup.enter="handleSubmitTotpChallenge"
              />
              <button
                :data-testid="provider + '-bind-login-totp-submit'"
                class="st-btn st-btn--primary st-btn--lg auth-form__submit"
                :disabled="isSubmitting || totpCode.trim().length !== 6"
                @click="handleSubmitTotpChallenge"
              >
                {{ isSubmitting ? t('common.processing') : t('auth.oauthFlow.verifyAndContinue') }}
              </button>
            </div>
          </template>
        </div>
      </transition>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { extractI18nErrorMessage } from '@/utils/apiError'
import AuthLayout from '@/theme/components/shell/AuthLayout.vue'
import PendingOAuthCreateAccountForm, {
  type PendingOAuthCreateAccountPayload
} from '@/theme/components/auth/PendingOAuthCreateAccountForm.vue'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import {
  completeLinuxDoOAuthRegistration,
  completeOIDCOAuthRegistration,
  completeWeChatOAuthRegistration,
  exchangePendingOAuthCompletion,
  getAuthToken,
  getOAuthCompletionKind,
  getPublicSettings,
  hasExplicitWeChatOAuthCapabilities,
  isOAuthLoginCompletion,
  login2FA,
  persistOAuthTokenContext,
  prepareOAuthBindAccessTokenCookie,
  resolveWeChatOAuthStartStrict,
  type OAuthAdoptionDecision,
  type OAuthTokenResponse,
  type PendingOAuthExchangeResponse
} from '@/api/auth'
import {
  clearAllAffiliateReferralCodes,
  loadOAuthAffiliateCode,
  oauthAffiliatePayload
} from '@/utils/oauthAffiliate'

type ProviderId = 'linuxdo' | 'oidc' | 'dingtalk' | 'wechat'
const props = defineProps<{ provider: ProviderId }>()

const route = useRoute()
const router = useRouter()
const { t, te } = useI18n()
const authStore = useAuthStore()
const appStore = useAppStore()

const isWechat = props.provider === 'wechat'
const isOidc = props.provider === 'oidc'
const isDingtalk = props.provider === 'dingtalk'
/** WeChat 回调复用 OIDC 的通用回调文案 key。 */
const i18nNs = isWechat ? 'oidc' : props.provider
const tt = (key: string, params?: Record<string, unknown>) => t('auth.' + i18nNs + '.' + key, params ?? {})

const isProcessing = ref(true)
const errorMessage = ref('')
const needsInvitation = ref(false)
const invitationCode = ref('')
const isSubmitting = ref(false)
const invitationError = ref('')
const redirectTo = ref('/dashboard')
const adoptionRequired = ref(false)
const suggestedDisplayName = ref('')
const suggestedAvatarUrl = ref('')
const existingAccountEmail = ref('')
const adoptDisplayName = ref(true)
const adoptAvatar = ref(true)
const needsAdoptionConfirmation = ref(false)
const pendingAccountAction = ref<'none' | 'choice' | 'choose_account_action' | 'create_account' | 'bind_login'>('none')
const wechatChooser = ref(false)
const pendingAccountEmail = ref('')
const bindLoginEmail = ref('')
const bindLoginPassword = ref('')
const legacyPendingOAuthToken = ref('')
const accountActionError = ref('')
const canReturnToCreateAccount = ref(false)
const needsTotpChallenge = ref(false)
const totpTempToken = ref('')
const totpCode = ref('')
const totpError = ref('')
const totpUserEmailMasked = ref('')
const bindSuccessMessage = t('auth.bindSuccess')

const providerName = ref(
  props.provider === 'linuxdo'
    ? 'LinuxDo'
    : props.provider === 'oidc'
      ? 'OIDC'
      : props.provider === 'dingtalk'
        ? t('auth.dingtalkProviderName')
        : t('auth.wechatProviderName')
)
const showBackToChooser = computed(
  () => pendingAccountAction.value === 'create_account' || pendingAccountAction.value === 'bind_login'
)
const needsCreateAccount = computed(() => pendingAccountAction.value === 'create_account')
const needsChooser = computed(() =>
  isWechat ? wechatChooser.value : pendingAccountAction.value === 'choose_account_action'
)
const needsBindLogin = computed(() => pendingAccountAction.value === 'bind_login')
const hasCurrentAuthToken = computed(() => Boolean(getAuthToken()))
const authFlowVisible = computed(() =>
  needsInvitation.value ||
  needsChooser.value ||
  needsAdoptionConfirmation.value ||
  needsCreateAccount.value ||
  needsBindLogin.value ||
  needsTotpChallenge.value
)

watch(invitationError, value => {
  if (value) appStore.showError(value)
})
watch(accountActionError, value => {
  if (value) appStore.showError(value)
})
watch(totpError, value => {
  if (value) appStore.showError(value)
})
watch(errorMessage, value => {
  if (value) appStore.showError(value)
})

type PendingActionResponse = PendingOAuthExchangeResponse & {
  step?: string
  status?: string
  state?: string
  intent?: string
  email?: string
  compat_email?: string
  resolved_email?: string
  pending_email?: string
  existing_account_email?: string
  suggested_email?: string
  requires_2fa?: boolean
  temp_token?: string
  user_email_masked?: string
}

function persistPendingAuthSession(redirect?: string) {
  authStore.setPendingAuthSession({
    token: '',
    token_field: 'pending_oauth_token',
    provider: props.provider,
    redirect: sanitizeRedirectPath(redirect || redirectTo.value)
  })
}

function clearPendingAuthSession() {
  authStore.clearPendingAuthSession()
}

function parseFragmentParams(): URLSearchParams {
  const raw = typeof window !== 'undefined' ? window.location.hash : ''
  const hash = raw.startsWith('#') ? raw.slice(1) : raw
  return new URLSearchParams(hash)
}

function readLegacyFragmentLogin(params: URLSearchParams): OAuthTokenResponse | null {
  const accessToken = params.get('access_token')?.trim() || ''
  if (!accessToken) return null

  const completion: OAuthTokenResponse = { access_token: accessToken }
  const refreshToken = params.get('refresh_token')?.trim() || ''
  if (refreshToken) completion.refresh_token = refreshToken
  const expiresIn = Number.parseInt(params.get('expires_in')?.trim() || '', 10)
  if (Number.isFinite(expiresIn) && expiresIn > 0) completion.expires_in = expiresIn
  const tokenType = params.get('token_type')?.trim() || ''
  if (tokenType) completion.token_type = tokenType
  return completion
}

function sanitizeRedirectPath(path: string | null | undefined): string {
  if (!path) return '/dashboard'
  if (!path.startsWith('/')) return '/dashboard'
  if (path.startsWith('//')) return '/dashboard'
  if (path.includes('://')) return '/dashboard'
  if (path.includes('\n') || path.includes('\r')) return '/dashboard'
  return path
}

async function loadProviderName() {
  try {
    const settings = await getPublicSettings()
    const name = settings.oidc_oauth_provider_name?.trim()
    if (name) providerName.value = name
  } catch {
    // Ignore; fallback remains OIDC
  }
}

async function ensurePublicSettingsLoaded(): Promise<void> {
  if (hasExplicitWeChatOAuthCapabilities(appStore.cachedPublicSettings)) return
  if (appStore.publicSettingsLoaded) return
  await appStore.fetchPublicSettings()
}

function resolveConfiguredWeChatOAuthMode(): 'open' | 'mp' | null {
  if (!hasExplicitWeChatOAuthCapabilities(appStore.cachedPublicSettings)) return null
  return resolveWeChatOAuthStartStrict(appStore.cachedPublicSettings).mode
}

function resolveWeChatOAuthUnavailableMessage(): string {
  const resolved = resolveWeChatOAuthStartStrict(appStore.cachedPublicSettings)
  switch (resolved.unavailableReason) {
    case 'capability_unknown':
      return t('auth.oauthFlow.wechatAvailabilityUnknown')
    case 'external_browser_required':
      return t('auth.oauthFlow.wechatSystemBrowserOnly')
    case 'wechat_browser_required':
      return t('auth.oauthFlow.wechatBrowserOnly')
    case 'native_app_required':
      return 'This WeChat sign-in flow is only available from the native mobile app.'
    case 'not_configured':
      return t('auth.oauthFlow.wechatNotConfigured')
    default:
      return t('auth.loginFailed')
  }
}

function resolveRuntimeWeChatOAuthMode(): 'open' | 'mp' {
  if (typeof navigator === 'undefined') return 'open'
  return /MicroMessenger/i.test(navigator.userAgent) ? 'mp' : 'open'
}

function normalizeWeChatOAuthMode(value: unknown): 'open' | 'mp' | null {
  return value === 'open' || value === 'mp' ? value : null
}

function resolveRequestedWeChatOAuthMode(): 'open' | 'mp' | null {
  const configuredMode = resolveConfiguredWeChatOAuthMode()
  if (configuredMode) return configuredMode
  const queryMode = normalizeWeChatOAuthMode(route.query.mode)
  if (queryMode) return queryMode
  return resolveRuntimeWeChatOAuthMode()
}

function resolveRedirectTarget(): string {
  return sanitizeRedirectPath(
    (route.query.redirect as string | undefined) || redirectTo.value || '/dashboard'
  )
}

function resolveWeChatStartURL(intent: 'bind_current_user' | 'adopt_existing_user_by_email'): string | null {
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1'
  const normalized = apiBase.replace(/\/$/, '')
  const mode = resolveRequestedWeChatOAuthMode()
  if (!mode) return null
  const params = new URLSearchParams({
    mode,
    redirect: resolveRedirectTarget(),
    intent
  })
  return normalized + '/auth/oauth/wechat/bind/start?' + params.toString()
}

function buildExistingAccountResumePath(): string | null {
  const mode = resolveRequestedWeChatOAuthMode()
  if (!mode) return null
  const params = new URLSearchParams({
    wechat_bind_existing: '1',
    redirect: resolveRedirectTarget(),
    mode
  })
  const email = existingAccountEmail.value.trim()
  if (email) params.set('email', email)
  return '/auth/wechat/callback?' + params.toString()
}

function resolveResumeEmail(): string {
  return typeof route.query.email === 'string' ? route.query.email.trim() : ''
}

async function handleBindCurrentAccount() {
  const unavailableMessage = resolveConfiguredWeChatOAuthMode() === null
    ? resolveWeChatOAuthUnavailableMessage()
    : ''
  const startURL = resolveWeChatStartURL('bind_current_user')
  if (!startURL) {
    errorMessage.value = unavailableMessage || resolveWeChatOAuthUnavailableMessage()
    return
  }
  try {
    await prepareOAuthBindAccessTokenCookie()
    window.location.href = startURL
  } catch (e: unknown) {
    errorMessage.value = getRequestErrorMessage(e, t('auth.loginFailed'))
  }
}

async function handleExistingAccountBinding() {
  if (getAuthToken()) {
    await handleBindCurrentAccount()
    return
  }
  const resumePath = buildExistingAccountResumePath()
  if (!resumePath) {
    errorMessage.value = resolveWeChatOAuthUnavailableMessage()
    return
  }
  const params = new URLSearchParams({ redirect: resumePath })
  const email = existingAccountEmail.value.trim()
  if (email) params.set('email', email)
  await router.replace('/login?' + params.toString())
}

function currentAdoptionDecision(): OAuthAdoptionDecision {
  return {
    adoptDisplayName: adoptDisplayName.value,
    adoptAvatar: adoptAvatar.value
  }
}

function serializeAdoptionDecision(decision: OAuthAdoptionDecision): Record<string, boolean> {
  const payload: Record<string, boolean> = {}
  if (typeof decision.adoptDisplayName === 'boolean') payload.adopt_display_name = decision.adoptDisplayName
  if (typeof decision.adoptAvatar === 'boolean') payload.adopt_avatar = decision.adoptAvatar
  return payload
}

function applyAdoptionSuggestionState(completion: PendingOAuthExchangeResponse) {
  adoptionRequired.value = completion.adoption_required === true
  suggestedDisplayName.value = completion.suggested_display_name || ''
  suggestedAvatarUrl.value = completion.suggested_avatar_url || ''
  if (!suggestedDisplayName.value) adoptDisplayName.value = false
  if (!suggestedAvatarUrl.value) adoptAvatar.value = false
}

function hasSuggestedProfile(completion: PendingOAuthExchangeResponse): boolean {
  return Boolean(completion.suggested_display_name || completion.suggested_avatar_url)
}

function normalizedPendingState(value: string | null | undefined): string {
  return value?.trim().toLowerCase() || ''
}

function extractPendingAccountEmail(completion: PendingActionResponse): string {
  if (isWechat) {
    return (
      completion.pending_email ||
      completion.existing_account_email ||
      completion.resolved_email ||
      completion.email ||
      resolveResumeEmail() ||
      ''
    ).trim()
  }
  if (isOidc) {
    return (
      completion.pending_email ||
      completion.existing_account_email ||
      completion.compat_email ||
      completion.resolved_email ||
      completion.email ||
      completion.suggested_email ||
      ''
    ).trim()
  }
  return (
    completion.pending_email ||
    completion.existing_account_email ||
    completion.email ||
    completion.resolved_email ||
    completion.suggested_email ||
    ''
  ).trim()
}

function resolvePendingAccountAction(
  completion: PendingActionResponse
): 'none' | 'choice' | 'choose_account_action' | 'create_account' | 'bind_login' {
  const raw = normalizedPendingState(
    isWechat
      ? completion.step || completion.status || completion.state || completion.error || completion.intent
      : completion.step || completion.error || completion.intent
  )
  if (
    raw === 'choice' ||
    raw === 'choose_account_action_required' ||
    raw === 'choose_account_action' ||
    raw === 'choose_account' ||
    raw === 'choose'
  ) {
    return isWechat ? 'choice' : 'choose_account_action'
  }
  if (raw === 'email_required' || raw === 'create_account_required' || raw === 'create_account') {
    return 'create_account'
  }
  const bindStates = isOidc
    ? ['bind_login_required', 'bind_login', 'existing_account_binding_required', 'existing_account_required', 'adopt_existing_user_by_email']
    : isWechat
      ? ['existing_account', 'existing_account_required', 'existing_account_binding_required', 'adopt_existing_user_by_email', 'bind_login_required', 'bind_login']
      : ['bind_login_required', 'bind_login', 'existing_account', 'existing_account_required', 'existing_account_binding_required', 'adopt_existing_user_by_email']
  if (bindStates.includes(raw)) return 'bind_login'
  return 'none'
}

function applyPendingAccountAction(completion: PendingActionResponse) {
  const action = resolvePendingAccountAction(completion)
  pendingAccountAction.value = action
  accountActionError.value = ''
  if (isWechat) wechatChooser.value = false
  needsTotpChallenge.value = false
  totpTempToken.value = ''
  totpCode.value = ''
  totpError.value = ''
  totpUserEmailMasked.value = ''

  const email = extractPendingAccountEmail(completion)
  if (isWechat) {
    pendingAccountEmail.value = email
    if (action === 'create_account') return
    if (action === 'bind_login') {
      bindLoginEmail.value = email
      bindLoginPassword.value = ''
      return
    }
    if (action === 'choice') {
      wechatChooser.value = true
      bindLoginPassword.value = ''
      return
    }
    return
  }

  if (action === 'choose_account_action') {
    pendingAccountEmail.value = email
    bindLoginEmail.value = email
    bindLoginPassword.value = ''
    canReturnToCreateAccount.value = false
    return
  }
  if (action === 'create_account') {
    pendingAccountEmail.value = email
    canReturnToCreateAccount.value = true
    return
  }
  if (action === 'bind_login') {
    bindLoginEmail.value = email
    bindLoginPassword.value = ''
    canReturnToCreateAccount.value = false
    return
  }
  canReturnToCreateAccount.value = false
}

function applyTotpChallenge(completion: PendingActionResponse): boolean {
  if (completion.requires_2fa !== true || !completion.temp_token) return false
  pendingAccountAction.value = 'none'
  if (isWechat) wechatChooser.value = false
  needsInvitation.value = false
  needsAdoptionConfirmation.value = false
  needsTotpChallenge.value = true
  totpTempToken.value = completion.temp_token
  totpCode.value = ''
  totpError.value = ''
  totpUserEmailMasked.value = completion.user_email_masked || ''
  isProcessing.value = false
  return true
}

function switchToBindLoginMode(nextEmail?: string) {
  pendingAccountAction.value = 'bind_login'
  if (isWechat) wechatChooser.value = false
  bindLoginEmail.value = bindLoginEmail.value.trim() || nextEmail?.trim() || pendingAccountEmail.value.trim()
  bindLoginPassword.value = ''
  accountActionError.value = ''
  if (!isWechat) canReturnToCreateAccount.value = true
}

function switchToCreateAccountMode() {
  pendingAccountAction.value = 'create_account'
  if (isWechat) wechatChooser.value = false
  pendingAccountEmail.value = pendingAccountEmail.value.trim() || bindLoginEmail.value.trim()
  accountActionError.value = ''
}

function getRequestErrorMessage(error: unknown, fallback: string): string {
  return extractI18nErrorMessage(error, t, 'auth.errors', fallback)
}

function isCreateAccountRecoveryError(error: unknown): boolean {
  const data = (error as {
    response?: {
      data?: {
        reason?: string
        error?: string
        code?: string
        step?: string
        intent?: string
      }
    }
  }).response?.data
  const states = [data?.reason, data?.error, data?.code, data?.step, data?.intent]
    .map(value => value?.trim().toLowerCase())
    .filter((value): value is string => Boolean(value))
  return states.includes('email_exists') ||
    states.includes('bind_login_required') ||
    states.includes('bind_login') ||
    states.includes('adopt_existing_user_by_email') ||
    states.includes('existing_account_required') ||
    states.includes('existing_account_binding_required')
}

async function finalizeCompletion(completion: PendingOAuthExchangeResponse, redirect: string) {
  if (getOAuthCompletionKind(completion) === 'bind') {
    const bindRedirect = sanitizeRedirectPath(completion.redirect || '/profile')
    clearPendingAuthSession()
    clearAllAffiliateReferralCodes()
    appStore.showSuccess(bindSuccessMessage)
    await router.replace(bindRedirect)
    return
  }
  if (!isOAuthLoginCompletion(completion)) {
    throw new Error(tt('callbackMissingToken'))
  }
  persistOAuthTokenContext(completion)
  await authStore.setToken(completion.access_token)
  clearAllAffiliateReferralCodes()
  appStore.showSuccess(t('auth.loginSuccess'))
  await router.replace(redirect)
}

async function finalizePendingAccountResponse(completion: PendingActionResponse) {
  applyAdoptionSuggestionState(completion)
  const redirect = sanitizeRedirectPath(completion.redirect || redirectTo.value)

  if (
    isDingtalk &&
    (completion.step === 'email_completion' ||
      (completion as Record<string, unknown>)['requires_email_completion'] === true)
  ) {
    await router.replace('/auth/dingtalk/email-completion?redirect=' + encodeURIComponent(redirect))
    return
  }

  if (completion.error === 'invitation_required') {
    pendingAccountAction.value = 'none'
    needsInvitation.value = true
    needsAdoptionConfirmation.value = false
    isProcessing.value = false
    persistPendingAuthSession(redirect)
    return
  }
  if (applyTotpChallenge(completion)) {
    persistPendingAuthSession(redirect)
    return
  }
  applyPendingAccountAction(completion)
  if (pendingAccountAction.value !== 'none') {
    needsInvitation.value = false
    needsAdoptionConfirmation.value = false
    isProcessing.value = false
    persistPendingAuthSession(redirect)
    return
  }
  if (completion.auth_result === 'pending_session') {
    needsInvitation.value = false
    needsAdoptionConfirmation.value = false
    isProcessing.value = false
    persistPendingAuthSession(redirect)
    return
  }
  await finalizeCompletion(completion, redirect)
}

async function handleSubmitInvitation() {
  invitationError.value = ''
  if (!invitationCode.value.trim()) return
  isSubmitting.value = true
  try {
    const affCode = loadOAuthAffiliateCode()
    const decision = currentAdoptionDecision()
    let completion: PendingActionResponse
    if (isDingtalk) {
      const { data } = await apiClient.post<PendingActionResponse>(
        '/auth/oauth/dingtalk/complete-registration',
        {
          pending_oauth_token: legacyPendingOAuthToken.value || undefined,
          invitation_code: invitationCode.value.trim(),
          ...oauthAffiliatePayload(affCode),
          ...serializeAdoptionDecision(decision)
        }
      )
      completion = data
    } else {
      completion = legacyPendingOAuthToken.value
        ? (
            await apiClient.post<PendingActionResponse>(
              '/auth/oauth/' + props.provider + '/complete-registration',
              {
                pending_oauth_token: legacyPendingOAuthToken.value,
                invitation_code: invitationCode.value.trim(),
                ...oauthAffiliatePayload(affCode),
                ...serializeAdoptionDecision(decision)
              }
            )
          ).data
        : affCode
          ? await completeProvRegistration(invitationCode.value.trim(), decision, affCode)
          : await completeProvRegistration(invitationCode.value.trim(), decision)
    }
    await finalizePendingAccountResponse(completion)
  } catch (e: unknown) {
    const err = e as { message?: string; response?: { data?: { message?: string } } }
    invitationError.value =
      err.response?.data?.message || err.message || tt('completeRegistrationFailed')
  } finally {
    isSubmitting.value = false
  }
}

async function completeProvRegistration(
  invitationCodeValue: string,
  decision: OAuthAdoptionDecision,
  affiliateCode?: string
): Promise<PendingActionResponse> {
  const fn = props.provider === 'linuxdo'
    ? completeLinuxDoOAuthRegistration
    : props.provider === 'oidc'
      ? completeOIDCOAuthRegistration
      : completeWeChatOAuthRegistration
  return affiliateCode === undefined
    ? await fn(invitationCodeValue, decision)
    : await fn(invitationCodeValue, decision, affiliateCode)
}

async function handleContinueLogin() {
  isSubmitting.value = true
  try {
    const completion = await exchangePendingOAuthCompletion(currentAdoptionDecision()) as PendingActionResponse
    await finalizePendingAccountResponse(completion)
  } catch (e: unknown) {
    errorMessage.value = getRequestErrorMessage(e, t('auth.loginFailed'))
    needsAdoptionConfirmation.value = false
  } finally {
    isSubmitting.value = false
  }
}

async function handleCreateAccount(payload: PendingOAuthCreateAccountPayload) {
  accountActionError.value = ''
  if (!payload.email || !payload.password) return
  isSubmitting.value = true
  try {
    const { data } = await apiClient.post<PendingActionResponse>('/auth/oauth/pending/create-account', {
      email: payload.email,
      password: payload.password,
      verify_code: payload.verifyCode || undefined,
      ...(payload.turnstileToken ? { turnstile_token: payload.turnstileToken } : {}),
      ...(payload.tencentCaptchaTicket
        ? {
            tencent_captcha_ticket: payload.tencentCaptchaTicket,
            tencent_captcha_randstr: payload.tencentCaptchaRandstr
          }
        : {}),
      invitation_code: payload.invitationCode || undefined,
      ...oauthAffiliatePayload(loadOAuthAffiliateCode()),
      ...serializeAdoptionDecision(currentAdoptionDecision())
    })
    await finalizePendingAccountResponse(data)
  } catch (e: unknown) {
    if (isCreateAccountRecoveryError(e)) {
      switchToBindLoginMode(payload.email.trim())
      return
    }
    accountActionError.value = getRequestErrorMessage(e, t('auth.loginFailed'))
  } finally {
    isSubmitting.value = false
  }
}

async function handleBindLogin() {
  accountActionError.value = ''
  const email = bindLoginEmail.value.trim()
  const password = bindLoginPassword.value
  if (!email || !password) return
  isSubmitting.value = true
  try {
    const { data } = await apiClient.post<PendingActionResponse>('/auth/oauth/pending/bind-login', {
      email,
      password,
      ...serializeAdoptionDecision(currentAdoptionDecision())
    })
    await finalizePendingAccountResponse(data)
  } catch (e: unknown) {
    accountActionError.value = getRequestErrorMessage(e, t('auth.loginFailed'))
  } finally {
    isSubmitting.value = false
  }
}

async function handleSubmitTotpChallenge() {
  totpError.value = ''
  const code = totpCode.value.trim()
  if (!totpTempToken.value || code.length !== 6) return
  isSubmitting.value = true
  try {
    const completion = await login2FA({
      temp_token: totpTempToken.value,
      totp_code: code
    })
    if (isWechat) persistOAuthTokenContext(completion)
    await authStore.setToken(completion.access_token)
    clearAllAffiliateReferralCodes()
    appStore.showSuccess(t('auth.loginSuccess'))
    await router.replace(redirectTo.value)
  } catch (e: unknown) {
    totpError.value = getRequestErrorMessage(e, t('auth.loginFailed'))
  } finally {
    isSubmitting.value = false
  }
}

onMounted(async () => {
  if (isWechat) {
    try {
      await ensurePublicSettingsLoaded()
    } catch {
      // Binding recovery requires confirmed capability flags. Use the strict guard below.
    }
    if (typeof route.query.email === 'string') {
      const email = route.query.email.trim()
      existingAccountEmail.value = email
      bindLoginEmail.value = email
      pendingAccountEmail.value = email
    }
    if (route.query.wechat_bind_existing === '1') {
      if (getAuthToken()) {
        await handleBindCurrentAccount()
        return
      }
      const resumePath = buildExistingAccountResumePath()
      if (!resumePath) {
        errorMessage.value = resolveWeChatOAuthUnavailableMessage()
        isProcessing.value = false
        return
      }
      const resumeParams = new URLSearchParams({ redirect: resumePath })
      const email = existingAccountEmail.value.trim()
      if (email) resumeParams.set('email', email)
      await router.replace('/login?' + resumeParams.toString())
      return
    }
  }
  if (isOidc) void loadProviderName()

  const params = parseFragmentParams()
  const legacyLogin = readLegacyFragmentLogin(params)
  const legacyPendingToken = params.get('pending_oauth_token')?.trim() || ''
  const error = params.get('error')
  const errorDesc = params.get('error_description') || params.get('error_message') || ''
  const redirect = sanitizeRedirectPath(
    params.get('redirect') || (route.query.redirect as string | undefined) || '/dashboard'
  )

  try {
    if (legacyLogin) {
      persistOAuthTokenContext(legacyLogin)
      await authStore.setToken(legacyLogin.access_token)
      clearAllAffiliateReferralCodes()
      appStore.showSuccess(t('auth.loginSuccess'))
      await router.replace(redirect)
      return
    }
    if (error === 'invitation_required' && legacyPendingToken) {
      legacyPendingOAuthToken.value = legacyPendingToken
      redirectTo.value = redirect
      needsInvitation.value = true
      isProcessing.value = false
      return
    }
    if (error) {
      if (isDingtalk) {
        const i18nKey = 'auth.dingtalk.error.' + error
        errorMessage.value = te(i18nKey) ? t(i18nKey) : (errorDesc || error)
      } else {
        errorMessage.value = errorDesc || error
      }
      isProcessing.value = false
      return
    }

    const completion = await exchangePendingOAuthCompletion() as PendingActionResponse
    const completionRedirect = sanitizeRedirectPath(
      completion.redirect || (route.query.redirect as string | undefined) || '/dashboard'
    )
    applyAdoptionSuggestionState(completion)
    redirectTo.value = completionRedirect

    if (isDingtalk) {
      const wantsBindExisting = (route.query.bind as string | undefined) === '1'
      const presetEmail = ((route.query.email as string | undefined) || '').trim()
      if (
        completion.step === 'email_completion' ||
        (completion as unknown as Record<string, unknown>)['requires_email_completion'] === true
      ) {
        if (wantsBindExisting) {
          pendingAccountAction.value = 'bind_login'
          bindLoginEmail.value = presetEmail
          bindLoginPassword.value = ''
          canReturnToCreateAccount.value = true
          isProcessing.value = false
          persistPendingAuthSession(completionRedirect)
          return
        }
        await router.replace('/auth/dingtalk/email-completion?redirect=' + encodeURIComponent(completionRedirect))
        return
      }
    }

    if (completion.error === 'invitation_required') {
      needsInvitation.value = true
      isProcessing.value = false
      persistPendingAuthSession(completionRedirect)
      return
    }
    if (applyTotpChallenge(completion)) {
      persistPendingAuthSession(completionRedirect)
      return
    }
    applyPendingAccountAction(completion)
    if (pendingAccountAction.value !== 'none') {
      isProcessing.value = false
      persistPendingAuthSession(completionRedirect)
      return
    }
    if (adoptionRequired.value && hasSuggestedProfile(completion)) {
      needsAdoptionConfirmation.value = true
      isProcessing.value = false
      persistPendingAuthSession(completionRedirect)
      return
    }
    await finalizeCompletion(completion, completionRedirect)
  } catch (e: unknown) {
    clearPendingAuthSession()
    errorMessage.value = getRequestErrorMessage(e, t('auth.loginFailed'))
    isProcessing.value = false
  }
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
