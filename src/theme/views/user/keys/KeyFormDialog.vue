<template>
  <BaseDialog
    :show="vm.showCreateModal || vm.showEditModal"
    :title="vm.showEditModal ? t('keys.editKey') : t('keys.createKey')"
    width="normal"
    @close="vm.closeModals"
  >
      <form id="key-form" @submit.prevent="vm.handleSubmit" class="keys-stack keys-stack--loose">
        <div>
          <label class="st-label">{{ t('keys.nameLabel') }}</label>
          <input
            v-model="vm.formData.name"
            type="text"
            required
            class="st-input"
            :placeholder="t('keys.namePlaceholder')"
            data-tour="key-form-name"
          />
        </div>

        <fieldset v-if="!vm.showEditModal" data-tour="key-form-provider">
          <legend class="st-label">{{ t('keys.providerLabel') }}</legend>
          <div class="keys-providers">
            <label
              v-for="provider in vm.createProviderOptions"
              :key="provider.value"
              class="keys-provider"
              :class="{
                'keys-provider--on': vm.createProvider === provider.value,
                'keys-provider--off': provider.count === 0
              }"
              :title="provider.count === 0 ? t('keys.providerNoGroupsHint') : undefined"
            >
              <input
                type="radio"
                name="key-provider"
                :value="provider.value"
                :checked="vm.createProvider === provider.value"
                :disabled="provider.count === 0"
                class="keys-provider__input"
                @change="vm.selectCreateProvider(provider.value)"
              />
              <span class="keys-provider__icons" aria-hidden="true">
                <span
                  v-for="platform in KEY_GROUP_PROVIDER_ICONS[provider.value as KeyGroupProvider]"
                  :key="platform"
                  class="keys-provider__ico"
                  :class="platformBadgeLightClass(platform)"
                >
                  <PlatformIcon :platform="platform" size="lg" />
                </span>
              </span>
              <span class="keys-provider__label">{{ provider.label }}</span>
              <span v-if="provider.count === 0" class="keys-provider__empty">{{ t('keys.providerNoGroups') }}</span>
            </label>
          </div>
          <p class="keys-hint" aria-live="polite">
            {{ vm.groups.length === 0 ? t('common.noGroupsAvailable') : t(`keys.providerHints.${vm.createProvider}`) }}
          </p>
        </fieldset>

        <div>
          <label class="st-label" for="key-form-group">{{ t('keys.groupLabel') }}</label>
          <Select
            :key="vm.showEditModal ? 'edit' : vm.createProvider"
            id="key-form-group"
            :aria-label="t('keys.groupLabel')"
            v-model="vm.formData.group_id"
            :options="vm.formGroupOptions"
            :placeholder="t('keys.selectGroup')"
            :empty-text="t('common.noGroupsAvailable')"
            :searchable="true"
            :search-placeholder="t('keys.searchGroup')"
            match-trigger-width
            data-tour="key-form-group"
          >
            <template #selected="{ option }">
              <GroupBadge
                v-if="option"
                :name="(option as unknown as GroupOption).label"
                :platform="(option as unknown as GroupOption).platform"
                :subscription-type="(option as unknown as GroupOption).subscriptionType"
                :rate-multiplier="(option as unknown as GroupOption).rate"
                :user-rate-multiplier="(option as unknown as GroupOption).userRate"
                :peak-rate-enabled="(option as unknown as GroupOption).peakRateEnabled"
                :peak-start="(option as unknown as GroupOption).peakStart"
                :peak-end="(option as unknown as GroupOption).peakEnd"
                :peak-rate-multiplier="(option as unknown as GroupOption).peakRateMultiplier"
              />
              <span v-else class="keys-hint">{{ t('keys.selectGroup') }}</span>
            </template>
            <template #option="{ option, selected }">
              <!-- 包一层：下拉项里组名可能很长（[CC3]富哥专属满血CC…），
                   需要给徽章一个可收缩的宽度，否则会撑破左列、压到右侧倍率胶囊上 -->
              <div class="keys-group-opt">
              <GroupOptionItem
                :name="(option as unknown as GroupOption).label"
                :platform="(option as unknown as GroupOption).platform"
                :subscription-type="(option as unknown as GroupOption).subscriptionType"
                :rate-multiplier="(option as unknown as GroupOption).rate"
                :user-rate-multiplier="(option as unknown as GroupOption).userRate"
                :peak-rate-enabled="(option as unknown as GroupOption).peakRateEnabled"
                :peak-start="(option as unknown as GroupOption).peakStart"
                :peak-end="(option as unknown as GroupOption).peakEnd"
                :peak-rate-multiplier="(option as unknown as GroupOption).peakRateMultiplier"
                :description="(option as unknown as GroupOption).description"
                :selected="selected"
              />
              </div>
            </template>
          </Select>
        </div>

        <!-- Custom Key Section (only for create) -->
        <div v-if="!vm.showEditModal" class="keys-stack keys-stack--tight">
          <div class="keys-switch-row">
            <label class="st-label keys__label-inline">{{ t('keys.customKeyLabel') }}</label>
            <button type="button" role="switch" :aria-checked="vm.formData.use_custom_key" class="keys-switch" :class="{ 'keys-switch--on': vm.formData.use_custom_key }" @click="vm.formData.use_custom_key = !vm.formData.use_custom_key"><span class="keys-switch__knob" aria-hidden="true"></span></button>
          </div>
          <div v-if="vm.formData.use_custom_key">
            <input
              v-model="vm.formData.custom_key"
              type="text"
              class="st-input keys__mono"
              :placeholder="t('keys.customKeyPlaceholder')"
              :class="{ 'border-danger': vm.customKeyError }"
            />
            <p v-if="vm.customKeyError" class="keys-hint keys-hint--danger">{{ vm.customKeyError }}</p>
            <p v-else class="keys__hint">{{ t('keys.customKeyHint') }}</p>
          </div>
        </div>

        <div v-if="vm.showEditModal">
          <label class="st-label">{{ t('keys.statusLabel') }}</label>
          <Select
            v-model="vm.formData.status"
            :options="vm.statusOptions"
            :placeholder="t('keys.selectStatus')"
          />
        </div>

        <!-- IP Restriction Section -->
        <div class="keys-stack keys-stack--tight">
          <div class="keys-switch-row">
            <label class="st-label keys__label-inline">{{ t('keys.ipRestriction') }}</label>
            <button type="button" role="switch" :aria-checked="vm.formData.enable_ip_restriction" class="keys-switch" :class="{ 'keys-switch--on': vm.formData.enable_ip_restriction }" @click="vm.formData.enable_ip_restriction = !vm.formData.enable_ip_restriction"><span class="keys-switch__knob" aria-hidden="true"></span></button>
          </div>

          <div v-if="vm.formData.enable_ip_restriction" class="keys-stack">
            <div>
              <label class="st-label">{{ t('keys.ipWhitelist') }}</label>
              <textarea
                v-model="vm.formData.ip_whitelist"
                rows="3"
                class="st-input keys__mono"
                :placeholder="t('keys.ipWhitelistPlaceholder')"
              />
              <p class="keys__hint">{{ t('keys.ipWhitelistHint') }}</p>
            </div>

            <div>
              <label class="st-label">{{ t('keys.ipBlacklist') }}</label>
              <textarea
                v-model="vm.formData.ip_blacklist"
                rows="3"
                class="st-input keys__mono"
                :placeholder="t('keys.ipBlacklistPlaceholder')"
              />
              <p class="keys__hint">{{ t('keys.ipBlacklistHint') }}</p>
            </div>
          </div>
        </div>

        <!-- Quota Limit Section -->
        <div class="keys-stack keys-stack--tight">
          <label class="st-label">{{ t('keys.quotaLimit') }}</label>
          <!-- Switch commented out - always show input, 0 = unlimited
          <div class="keys-switch-row">
            <label class="st-label keys__label-inline">{{ t('keys.quotaLimit') }}</label>
            <button type="button" role="switch" :aria-checked="vm.formData.enable_quota" class="keys-switch" :class="{ 'keys-switch--on': vm.formData.enable_quota }" @click="vm.formData.enable_quota = !vm.formData.enable_quota"><span class="keys-switch__knob" aria-hidden="true"></span></button>
          </div>
          -->

          <div class="keys-stack">
            <div>
              <div class="keys-prefixwrap">
                <span class="keys-prefix">$</span>
                <input
                  v-model.number="vm.formData.quota"
                  type="number"
                  step="0.01"
                  min="0"
                  class="st-input keys__pl"
                  :placeholder="t('keys.quotaAmountPlaceholder')"
                />
              </div>
              <p class="keys__hint">{{ t('keys.quotaAmountHint') }}</p>
            </div>

            <!-- Quota used display (only in edit mode) -->
            <div v-if="vm.showEditModal && vm.selectedKey && vm.selectedKey.quota > 0">
              <label class="st-label">{{ t('keys.quotaUsed') }}</label>
              <div class="keys-usage__row">
                <div class="keys__usage-box">
                  <span class="keys-usage__now st-num">
                    ${{ vm.selectedKey.quota_used?.toFixed(4) || '0.0000' }}
                  </span>
                  <span class="keys-usage__sep">/</span>
                  <span class="keys-usage__max st-num">
                    ${{ vm.selectedKey.quota?.toFixed(2) || '0.00' }}
                  </span>
                </div>
                <button
                  type="button"
                  @click="vm.confirmResetQuota"
                  class="st-btn st-btn--quiet st-btn--sm"
                  :title="t('keys.resetQuotaUsed')"
                >
                  {{ t('keys.reset') }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Rate Limit Section -->
        <div class="keys-stack keys-stack--tight">
          <div class="keys-switch-row">
            <label class="st-label keys__label-inline">{{ t('keys.rateLimitSection') }}</label>
            <button type="button" role="switch" :aria-checked="vm.formData.enable_rate_limit" class="keys-switch" :class="{ 'keys-switch--on': vm.formData.enable_rate_limit }" @click="vm.formData.enable_rate_limit = !vm.formData.enable_rate_limit"><span class="keys-switch__knob" aria-hidden="true"></span></button>
          </div>

          <div v-if="vm.formData.enable_rate_limit" class="keys-stack">
            <p class="keys__hint">{{ t('keys.rateLimitHint') }}</p>
            <!-- 5-Hour Limit -->
            <div>
              <label class="st-label">{{ t('keys.rateLimit5h') }}</label>
              <div class="keys-prefixwrap">
                <span class="keys-prefix">$</span>
                <input
                  v-model.number="vm.formData.rate_limit_5h"
                  type="number"
                  step="0.01"
                  min="0"
                  class="st-input keys__pl"
                  :placeholder="'0'"
                />
              </div>
              <!-- Usage info (edit mode only) -->
              <div v-if="vm.showEditModal && vm.selectedKey && vm.selectedKey.rate_limit_5h > 0" class="mt-2">
                <div class="keys-usage__row">
                  <div class="keys__usage-box">
                    <span :class="[
                      'keys-usage__now st-num',
                      vm.selectedKey.usage_5h >= vm.selectedKey.rate_limit_5h ? 'keys-usage__now--danger' :
                      vm.selectedKey.usage_5h >= vm.selectedKey.rate_limit_5h * 0.8 ? 'keys-usage__now--warn' :
                      'keys-usage__now'
                    ]">
                      ${{ vm.selectedKey.usage_5h?.toFixed(4) || '0.0000' }}
                    </span>
                    <span class="keys-usage__sep">/</span>
                    <span class="keys-usage__max st-num">
                      ${{ vm.selectedKey.rate_limit_5h?.toFixed(2) || '0.00' }}
                    </span>
                  </div>
                </div>
                <div class="keys__bar">
                  <div
                    :class="[
                      'keys__bar-fill',
                      vm.selectedKey.usage_5h >= vm.selectedKey.rate_limit_5h ? 'keys__bar-fill--off' :
                      vm.selectedKey.usage_5h >= vm.selectedKey.rate_limit_5h * 0.8 ? 'keys__bar-fill--warn' :
                      'keys__bar-fill--ok'
                    ]"
                    :style="{ width: Math.min((vm.selectedKey.usage_5h / vm.selectedKey.rate_limit_5h) * 100, 100) + '%' }"
                  />
                </div>
              </div>
            </div>

            <!-- Daily Limit -->
            <div>
              <label class="st-label">{{ t('keys.rateLimit1d') }}</label>
              <div class="keys-prefixwrap">
                <span class="keys-prefix">$</span>
                <input
                  v-model.number="vm.formData.rate_limit_1d"
                  type="number"
                  step="0.01"
                  min="0"
                  class="st-input keys__pl"
                  :placeholder="'0'"
                />
              </div>
              <!-- Usage info (edit mode only) -->
              <div v-if="vm.showEditModal && vm.selectedKey && vm.selectedKey.rate_limit_1d > 0" class="mt-2">
                <div class="keys-usage__row">
                  <div class="keys__usage-box">
                    <span :class="[
                      'keys-usage__now st-num',
                      vm.selectedKey.usage_1d >= vm.selectedKey.rate_limit_1d ? 'keys-usage__now--danger' :
                      vm.selectedKey.usage_1d >= vm.selectedKey.rate_limit_1d * 0.8 ? 'keys-usage__now--warn' :
                      'keys-usage__now'
                    ]">
                      ${{ vm.selectedKey.usage_1d?.toFixed(4) || '0.0000' }}
                    </span>
                    <span class="keys-usage__sep">/</span>
                    <span class="keys-usage__max st-num">
                      ${{ vm.selectedKey.rate_limit_1d?.toFixed(2) || '0.00' }}
                    </span>
                  </div>
                </div>
                <div class="keys__bar">
                  <div
                    :class="[
                      'keys__bar-fill',
                      vm.selectedKey.usage_1d >= vm.selectedKey.rate_limit_1d ? 'keys__bar-fill--off' :
                      vm.selectedKey.usage_1d >= vm.selectedKey.rate_limit_1d * 0.8 ? 'keys__bar-fill--warn' :
                      'keys__bar-fill--ok'
                    ]"
                    :style="{ width: Math.min((vm.selectedKey.usage_1d / vm.selectedKey.rate_limit_1d) * 100, 100) + '%' }"
                  />
                </div>
              </div>
            </div>

            <!-- 7-Day Limit -->
            <div>
              <label class="st-label">{{ t('keys.rateLimit7d') }}</label>
              <div class="keys-prefixwrap">
                <span class="keys-prefix">$</span>
                <input
                  v-model.number="vm.formData.rate_limit_7d"
                  type="number"
                  step="0.01"
                  min="0"
                  class="st-input keys__pl"
                  :placeholder="'0'"
                />
              </div>
              <!-- Usage info (edit mode only) -->
              <div v-if="vm.showEditModal && vm.selectedKey && vm.selectedKey.rate_limit_7d > 0" class="mt-2">
                <div class="keys-usage__row">
                  <div class="keys__usage-box">
                    <span :class="[
                      'keys-usage__now st-num',
                      vm.selectedKey.usage_7d >= vm.selectedKey.rate_limit_7d ? 'keys-usage__now--danger' :
                      vm.selectedKey.usage_7d >= vm.selectedKey.rate_limit_7d * 0.8 ? 'keys-usage__now--warn' :
                      'keys-usage__now'
                    ]">
                      ${{ vm.selectedKey.usage_7d?.toFixed(4) || '0.0000' }}
                    </span>
                    <span class="keys-usage__sep">/</span>
                    <span class="keys-usage__max st-num">
                      ${{ vm.selectedKey.rate_limit_7d?.toFixed(2) || '0.00' }}
                    </span>
                  </div>
                </div>
                <div class="keys__bar">
                  <div
                    :class="[
                      'keys__bar-fill',
                      vm.selectedKey.usage_7d >= vm.selectedKey.rate_limit_7d ? 'keys__bar-fill--off' :
                      vm.selectedKey.usage_7d >= vm.selectedKey.rate_limit_7d * 0.8 ? 'keys__bar-fill--warn' :
                      'keys__bar-fill--ok'
                    ]"
                    :style="{ width: Math.min((vm.selectedKey.usage_7d / vm.selectedKey.rate_limit_7d) * 100, 100) + '%' }"
                  />
                </div>
              </div>
            </div>

            <!-- Reset Rate Limit button (edit mode only) -->
            <div v-if="vm.showEditModal && vm.selectedKey && (vm.selectedKey.rate_limit_5h > 0 || vm.selectedKey.rate_limit_1d > 0 || vm.selectedKey.rate_limit_7d > 0)">
              <button
                type="button"
                @click="vm.confirmResetRateLimit"
                class="st-btn st-btn--quiet st-btn--sm"
              >
                {{ t('keys.resetRateLimitUsage') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Expiration Section -->
        <div class="keys-stack keys-stack--tight">
          <div class="keys-switch-row">
            <label class="st-label keys__label-inline">{{ t('keys.expiration') }}</label>
            <button type="button" role="switch" :aria-checked="vm.formData.enable_expiration" class="keys-switch" :class="{ 'keys-switch--on': vm.formData.enable_expiration }" @click="vm.formData.enable_expiration = !vm.formData.enable_expiration"><span class="keys-switch__knob" aria-hidden="true"></span></button>
          </div>

          <div v-if="vm.formData.enable_expiration" class="keys-stack">
            <!-- Quick select buttons (for both create and edit mode) -->
            <div class="keys-chips">
              <button
                v-for="days in ['7', '30', '90']"
                :key="days"
                type="button"
                @click="vm.setExpirationDays(parseInt(days))"
                :class="[
                  'keys-chip',
                  vm.formData.expiration_preset === days
                    ? 'keys-chip--on'
                    : ''
                ]"
              >
                {{ vm.showEditModal ? t('keys.extendDays', { days }) : t('keys.expiresInDays', { days }) }}
              </button>
              <button
                type="button"
                @click="vm.formData.expiration_preset = 'custom'"
                :class="[
                  'keys-chip',
                  vm.formData.expiration_preset === 'custom'
                    ? 'keys-chip--on'
                    : ''
                ]"
              >
                {{ t('keys.customDate') }}
              </button>
            </div>

            <!-- Date picker (always show for precise adjustment) -->
            <div>
              <label class="st-label">{{ t('keys.expirationDate') }}</label>
              <input
                v-model="vm.formData.expiration_date"
                type="datetime-local"
                class="st-input"
              />
              <p class="keys__hint">{{ t('keys.expirationDateHint') }}</p>
            </div>

            <!-- Current expiration display (only in edit mode) -->
            <div v-if="vm.showEditModal && vm.selectedKey?.expires_at" class="keys-note">
              <span class="keys-note__label">{{ t('keys.currentExpiration') }}: </span>
              <span class="keys-usage__now st-num">
                {{ formatDateTime(vm.selectedKey.expires_at) }}
              </span>
            </div>
          </div>
        </div>
      </form>
      <template #footer>
        <div class="keys-form-actions">
          <button @click="vm.closeModals" type="button" class="st-btn st-btn--quiet">
            {{ t('common.cancel') }}
          </button>
          <button
            form="key-form"
            type="submit"
            :disabled="vm.submitting"
            class="st-btn st-btn--primary"
            data-tour="key-form-submit"
          >
            <svg
              v-if="vm.submitting"
              class="keys__spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                class="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                stroke-width="4"
              ></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            {{
              vm.submitting
                ? t('keys.saving')
                : vm.showEditModal
                  ? t('common.update')
                  : t('common.create')
            }}
          </button>
        </div>
      </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BaseDialog from '@/theme/components/common/BaseDialog.vue'
import Select from '@/theme/components/common/Select.vue'
import GroupBadge from '@/theme/components/common/GroupBadge.vue'
import GroupOptionItem from '@/theme/components/common/GroupOptionItem.vue'
import PlatformIcon from '@/theme/components/common/PlatformIcon.vue'
import { KEY_GROUP_PROVIDER_ICONS, type KeyGroupProvider } from '@/utils/keyGroupProviders'
import { platformBadgeLightClass } from '@/utils/platformColors'
import { formatDateTime } from '@/utils/format'
import type { GroupPlatform, SubscriptionType } from '@/types'

interface GroupOption {
  [key: string]: unknown
  value: number
  label: string
  description: string | null
  rate: number
  userRate: number | null
  peakRateEnabled: boolean
  peakStart: string
  peakEnd: string
  peakRateMultiplier: number
  subscriptionType: SubscriptionType
  platform: GroupPlatform
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const props = defineProps<{ vm: any }>()
const vm = props.vm
const { t } = useI18n()
</script>

<style scoped src="./KeyFormDialog.css"></style>
