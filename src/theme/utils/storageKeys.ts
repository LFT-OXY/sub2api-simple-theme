/**
 * Simple Theme 用户端本地存储键统一入口。
 *
 * 约定：仅用户端自有偏好 / 引导状态使用 `simple-theme-<字段名>` 前缀。
 * 不接管以下键：
 * - 后端契约 / 登录态：auth_token、refresh_token、token_expires_at、auth_user 等；
 * - 上游管理端键与共享语言 / 主题键：theme、LOCALE_STORAGE_KEY、管理端表格偏好等。
 */
export const STORAGE_KEYS = {
  palette: 'simple-theme-palette',
  railCollapsed: 'simple-theme-rail-collapsed',
  keysView: 'simple-theme-keys-view',
  keysTableHiddenColumns: 'simple-theme-keys-table-hidden-columns',
  apiKeyHiddenColumns: 'simple-theme-api-key-hidden-columns',
  apiKeyColumnSettingsVersion: 'simple-theme-api-key-column-settings-version',
  usageHiddenColumns: 'simple-theme-usage-hidden-columns',
  usageErrorHiddenColumns: 'simple-theme-usage-error-hidden-columns',
  tablePageSize: 'simple-theme-table-page-size',
  loginRememberEmail: 'simple-theme-login-remember-email',
  loginAgreement: 'simple-theme-login-agreement',
  tourStatus: 'simple-theme-tour-status',
  tourSandbox: 'simple-theme-tour-sandbox',
  tourOrigAuth: 'simple-theme-tour-orig-auth',
  tourOrigKeysView: 'simple-theme-tour-orig-keys-view',
} as const
