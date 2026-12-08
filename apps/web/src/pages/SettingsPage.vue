<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  BellOff,
  BellRing,
  Check,
  Copy,
  Download,
  Eye,
  HeartPulse,
  KeyRound,
  Link2,
  Loader2,
  MonitorSmartphone,
  Palette,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Target,
  Trash2,
  TriangleAlert,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import Badge from '@/components/ui/Badge.vue';
import Select from '@/components/ui/Select.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import { settingsApi, type UserSettings, type GlucoseUnit } from '@/api/settings';
import { glucoseApi, type ConnectionStatus } from '@/api/glucose';
import { authApi, type AuthSession } from '@/api/auth';
import { notificationsApi, type AlertHistoryItem, type NotificationPreferences } from '@/api/notifications';
import { sharingApi, type AccessLogEntry, type OutgoingShare, type IncomingShare } from '@/api/sharing';
import { consentApi, type ConsentStatus } from '@/api/consent';
import { isPushSupported, subscribeToPush, unsubscribeFromPush } from '@/lib/push';
import { ApiError } from '@/lib/api';
import { translateError, setLocale, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n';
import { useTheme, type Theme } from '@/composables/useTheme';
import { useAuthStore } from '@/stores/auth';
import { formatGlucose, fromMgdl, toMgdl } from '@/lib/glucose';
import { formatRelative } from '@/lib/format';

const { t, locale } = useI18n();
const { setTheme } = useTheme();
const auth = useAuthStore();
const router = useRouter();
const isCaregiver = computed(() => auth.user?.role === 'caregiver');

const loading = ref(true);
const saving = ref(false);
const saved = ref(false);
const error = ref<string | null>(null);

const localeOptions = computed(() =>
  SUPPORTED_LOCALES.map((value) => ({
    value,
    label: value === 'it' ? 'Italiano' : 'English',
    flag: value,
  })),
);
const unitOptions = computed(() => [
  { value: 'mg_dl', label: t('settings.unitMgdl') },
  { value: 'mmol_l', label: t('settings.unitMmol') },
]);
const themeOptions = computed(() => [
  { value: 'system', label: t('settings.themeSystem') },
  { value: 'light', label: t('settings.themeLight') },
  { value: 'dark', label: t('settings.themeDark') },
]);

const sections = [
  { id: 'preferences', labelKey: 'settings.navPreferences', icon: Palette },
  { id: 'profile', labelKey: 'settings.navProfile', icon: UserRound },
  { id: 'gluroo', labelKey: 'settings.navGluroo', icon: Link2 },
  { id: 'security', labelKey: 'settings.navSecurity', icon: KeyRound },
  { id: 'ranges', labelKey: 'settings.navRanges', icon: Target },
  { id: 'notifications', labelKey: 'settings.navNotifications', icon: BellRing },
  { id: 'sharing', labelKey: 'settings.navSharing', icon: Share2 },
  { id: 'consent', labelKey: 'settings.navConsent', icon: HeartPulse },
  { id: 'account', labelKey: 'settings.navAccount', icon: UserRound },
];

const visibleSections = computed(() =>
  isCaregiver.value
    ? sections.filter((section) =>
        ['preferences', 'profile', 'security', 'account'].includes(section.id),
      )
    : sections,
);

// --- Sicurezza account -----------------------------------------------------

const showPasswordForm = ref(false);
const passwordForm = reactive({ current: '', next: '', confirm: '' });
const passwordBusy = ref(false);
const passwordError = ref<string | null>(null);
const passwordNotice = ref<string | null>(null);

const newPasswordsMatch = computed(
  () => passwordForm.next.length > 0 && passwordForm.next === passwordForm.confirm,
);

const canChangePassword = computed(
  () => passwordForm.current.length > 0 && newPasswordsMatch.value,
);

const twoFactorEnabled = computed(() => auth.user?.totpEnabled === true);
const twoFaSetup = ref<{ secret: string; otpauthUrl: string } | null>(null);
const twoFaCode = ref('');
const twoFaPassword = ref('');
const twoFaBusy = ref(false);
const twoFaError = ref<string | null>(null);
const twoFaNotice = ref<string | null>(null);
const recoveryCodes = ref<string[]>([]);
const showDisable2fa = ref(false);
const disable2faPassword = ref('');
const disable2faCode = ref('');
const copiedKey = ref<string | null>(null);

const displayName = ref(auth.user?.displayName ?? '');
const profileBusy = ref(false);
const profileNotice = ref<string | null>(null);
const profileError = ref<string | null>(null);
const emailForm = reactive({ email: '', password: '' });
const emailBusy = ref(false);
const emailNotice = ref<string | null>(null);
const emailError = ref<string | null>(null);
const upgradeHealth = ref(false);
const upgradeBusy = ref(false);
const upgradeError = ref<string | null>(null);

const sessions = ref<AuthSession[]>([]);
const sessionsLoading = ref(false);
const sessionsNotice = ref<string | null>(null);
const sessionsError = ref<string | null>(null);

function securityError(err: unknown): string {
  return err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
}

function sessionDevice(session: AuthSession): string {
  const ua = session.userAgent ?? '';
  const browser =
    /\bEdg\//.test(ua) ? 'Edge'
    : /\bOPR\//.test(ua) ? 'Opera'
    : /\bSamsungBrowser\//.test(ua) ? 'Samsung Internet'
    : /\bFirefox\//.test(ua) ? 'Firefox'
    : /\bChrome\//.test(ua) ? 'Chrome'
    : /\bSafari\//.test(ua) ? 'Safari'
    : null;
  const os =
    /iPhone|iPad|iPod/.test(ua) ? 'iPhone/iPad'
    : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux'
    : null;
  const label = [browser, os].filter(Boolean).join(' · ');
  return label || t('accountSecurity.unknownDevice');
}

function maskedIp(ip: string | null): string {
  if (!ip) return '';
  if (ip.includes(':')) {
    const groups = ip.split(':').filter(Boolean);
    return `${groups.slice(0, 4).join(':')}:…`;
  }
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts.slice(0, 3).join('.')}.x` : '…';
}

async function saveProfile(): Promise<void> {
  profileBusy.value = true;
  profileNotice.value = null;
  profileError.value = null;
  try {
    await authApi.updateProfile(displayName.value.trim() || null);
    await auth.fetchMe();
    profileNotice.value = t('profile.nameSaved');
  } catch (err) {
    profileError.value = securityError(err);
  } finally {
    profileBusy.value = false;
  }
}

async function requestEmailChange(): Promise<void> {
  if (!emailForm.email || !emailForm.password) return;
  emailBusy.value = true;
  emailNotice.value = null;
  emailError.value = null;
  try {
    const result = await authApi.changeEmail(emailForm.email, emailForm.password);
    emailNotice.value = t('profile.emailSent', { email: result.pendingEmail });
    emailForm.email = '';
    emailForm.password = '';
    await auth.fetchMe();
  } catch (err) {
    emailError.value = securityError(err);
  } finally {
    emailBusy.value = false;
  }
}

async function upgradeToOwner(): Promise<void> {
  if (!upgradeHealth.value) return;
  upgradeBusy.value = true;
  upgradeError.value = null;
  try {
    await authApi.upgradeOwner(true);
    await auth.fetchMe();
    await router.replace('/');
  } catch (err) {
    upgradeError.value = securityError(err);
  } finally {
    upgradeBusy.value = false;
  }
}

async function loadSessions(): Promise<void> {  sessionsLoading.value = true;
  sessionsError.value = null;
  try {
    const result = await authApi.sessions();
    sessions.value = result.sessions;
  } catch (err) {
    // La pagina impostazioni resta utilizzabile anche se la lista sessioni
    // non è disponibile (es. API non ancora aggiornata).
    sessionsError.value = securityError(err);
  } finally {
    sessionsLoading.value = false;
  }
}

async function revokeSession(session: AuthSession): Promise<void> {
  sessionsNotice.value = null;
  sessionsError.value = null;
  try {
    const result = await authApi.revokeSession(session.id);
    if (result.current) {
      await router.push('/login');
      return;
    }
    sessionsNotice.value = t('accountSecurity.sessionRevoked');
    await loadSessions();
  } catch (err) {
    sessionsError.value = securityError(err);
  }
}

async function revokeOtherSessions(): Promise<void> {
  sessionsNotice.value = null;
  sessionsError.value = null;
  try {
    await authApi.revokeOtherSessions();
    sessionsNotice.value = t('accountSecurity.sessionsRevoked');
    await loadSessions();
  } catch (err) {
    sessionsError.value = securityError(err);
  }
}

function resetPasswordForm(): void {
  passwordForm.current = '';
  passwordForm.next = '';
  passwordForm.confirm = '';
}

async function changePassword(): Promise<void> {
  if (!canChangePassword.value) return;
  passwordBusy.value = true;
  passwordError.value = null;
  passwordNotice.value = null;
  try {
    await authApi.changePassword(passwordForm.current, passwordForm.next);
    resetPasswordForm();
    showPasswordForm.value = false;
    passwordNotice.value = t('accountSecurity.passwordChanged');
  } catch (err) {
    passwordError.value = securityError(err);
  } finally {
    passwordBusy.value = false;
  }
}

async function start2fa(): Promise<void> {
  if (!twoFaPassword.value) return;
  twoFaBusy.value = true;
  twoFaError.value = null;
  twoFaNotice.value = null;
  try {
    twoFaSetup.value = await authApi.setup2fa(twoFaPassword.value);
    twoFaCode.value = '';
    twoFaPassword.value = '';
  } catch (err) {
    twoFaError.value = securityError(err);
  } finally {
    twoFaBusy.value = false;
  }
}

async function confirm2fa(): Promise<void> {
  if (!twoFaCode.value.trim()) return;
  twoFaBusy.value = true;
  twoFaError.value = null;
  try {
    const result = await authApi.confirm2fa(twoFaCode.value.trim());
    recoveryCodes.value = result.recoveryCodes;
    twoFaSetup.value = null;
    twoFaCode.value = '';
    await auth.fetchMe();
    twoFaNotice.value = t('accountSecurity.enabledNotice');
  } catch (err) {
    twoFaError.value = securityError(err);
  } finally {
    twoFaBusy.value = false;
  }
}

function cancel2faSetup(): void {
  twoFaSetup.value = null;
  twoFaCode.value = '';
}

async function disable2fa(): Promise<void> {
  if (!disable2faPassword.value || !disable2faCode.value.trim()) return;
  twoFaBusy.value = true;
  twoFaError.value = null;
  try {
    await authApi.disable2fa(disable2faPassword.value, disable2faCode.value.trim());
    showDisable2fa.value = false;
    disable2faPassword.value = '';
    disable2faCode.value = '';
    recoveryCodes.value = [];
    await auth.fetchMe();
    twoFaNotice.value = t('accountSecurity.disabledNotice');
  } catch (err) {
    twoFaError.value = securityError(err);
  } finally {
    twoFaBusy.value = false;
  }
}

async function copyToClipboard(value: string, key: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    copiedKey.value = key;
    window.setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null;
    }, 2000);
  } catch {
    /* clipboard non disponibile */
  }
}

function dismissRecoveryCodes(): void {
  recoveryCodes.value = [];
}

function scrollToSection(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const timezones = ((): string[] => {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
    if (typeof intl.supportedValuesOf === 'function') {
      return intl.supportedValuesOf('timeZone');
    }
  } catch {
    /* fallback sotto */
  }
  return ['Europe/Rome', 'Europe/London', 'UTC', 'America/New_York'];
})();

const timezoneOptions = timezones.map((zone) => ({ value: zone, label: zone }));

const form = reactive({
  locale: 'it' as SupportedLocale,
  timezone: 'Europe/Rome',
  glucoseUnit: 'mg_dl' as GlucoseUnit,
  theme: 'system' as Theme,
  ranges: { veryLow: 54, low: 70, high: 180, veryHigh: 250 },
});

function setLocaleForm(value: string): void {
  form.locale = value as SupportedLocale;
}
function setUnit(value: string): void {
  form.glucoseUnit = value as GlucoseUnit;
  syncRangeInputs();
}
function setThemeForm(value: string): void {
  form.theme = value as Theme;
}

const unitLabel = computed(() => (form.glucoseUnit === 'mmol_l' ? 'mmol/L' : 'mg/dL'));

/** Valori dei limiti nell'unita' corrente, per gli input. */
const rangeInputs = reactive({
  veryLow: 0,
  low: 0,
  high: 0,
  veryHigh: 0,
});

function syncRangeInputs(): void {
  rangeInputs.veryLow = fromMgdl(form.ranges.veryLow, form.glucoseUnit);
  rangeInputs.low = fromMgdl(form.ranges.low, form.glucoseUnit);
  rangeInputs.high = fromMgdl(form.ranges.high, form.glucoseUnit);
  rangeInputs.veryHigh = fromMgdl(form.ranges.veryHigh, form.glucoseUnit);
}

/** Barra clinica: posizione relativa delle soglie su una scala 40-300 mg/dL. */
const RANGE_DOMAIN = { min: 40, max: 300 };

function rangePosition(valueMgdl: number): number {
  const ratio = (valueMgdl - RANGE_DOMAIN.min) / (RANGE_DOMAIN.max - RANGE_DOMAIN.min);
  return Math.min(100, Math.max(0, ratio * 100));
}

const rangeSegments = computed(() => {
  const veryLow = toMgdl(Number(rangeInputs.veryLow), form.glucoseUnit);
  const low = toMgdl(Number(rangeInputs.low), form.glucoseUnit);
  const high = toMgdl(Number(rangeInputs.high), form.glucoseUnit);
  const veryHigh = toMgdl(Number(rangeInputs.veryHigh), form.glucoseUnit);
  const pVeryLow = rangePosition(veryLow);
  const pLow = rangePosition(low);
  const pHigh = rangePosition(high);
  const pVeryHigh = rangePosition(veryHigh);
  return [
    { width: pVeryLow, class: 'bg-glucose-veryLow' },
    { width: Math.max(0, pLow - pVeryLow), class: 'bg-glucose-low' },
    { width: Math.max(0, pHigh - pLow), class: 'bg-glucose-inRange' },
    { width: Math.max(0, pVeryHigh - pHigh), class: 'bg-glucose-high' },
    { width: Math.max(0, 100 - pVeryHigh), class: 'bg-glucose-veryHigh' },
  ];
});

function applySettings(s: UserSettings): void {
  form.locale = s.locale as SupportedLocale;
  form.timezone = s.timezone;
  form.glucoseUnit = s.glucoseUnit;
  form.theme = s.theme;
  form.ranges = { ...s.glucoseRanges };
  syncRangeInputs();
}

const notif = reactive({
  pushEnabled: false,
  emailAlertsEnabled: false,
  alertCooldownMinutes: 30,
  quietHoursStart: '' as string,
  quietHoursEnd: '' as string,
});

const notifSaved = ref(false);
const notifError = ref<string | null>(null);
const subscriptions = ref(0);
const pushConfigured = ref(false);
const vapidPublicKey = ref<string | null>(null);
const alertHistory = ref<AlertHistoryItem[]>([]);
const snoozedUntil = ref<string | null>(null);
const snoozeBusy = ref(false);
const snoozedActive = computed(
  () => Boolean(snoozedUntil.value) && new Date(snoozedUntil.value!).getTime() > Date.now(),
);
const pushSupported = isPushSupported();
const pushBusy = ref(false);
const testing = ref(false);
const testResult = ref<{ push: number; email: boolean } | null>(null);

// Condivisione caregiver
const inviteEmail = ref('');
const inviting = ref(false);
const outgoing = ref<OutgoingShare[]>([]);
const incoming = ref<IncomingShare[]>([]);
const accessLog = ref<AccessLogEntry[]>([]);
const accessLogError = ref<string | null>(null);
const sharingError = ref<string | null>(null);
const sharingNotice = ref<string | null>(null);
const exporting = ref(false);

function sharingErrorFrom(err: unknown): string {
  return err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
}

async function loadSharing(): Promise<void> {
  const [out, inc] = await Promise.all([
    sharingApi.listOutgoing(),
    sharingApi.listIncoming(),
  ]);
  outgoing.value = out.shares;
  incoming.value = inc.shares;
}

async function loadAccessLog(): Promise<void> {
  try {
    const result = await sharingApi.accessLog();
    accessLog.value = result.entries;
  } catch (err) {
    accessLogError.value = sharingErrorFrom(err);
  }
}

async function invite(): Promise<void> {
  if (!inviteEmail.value) return;
  inviting.value = true;
  sharingError.value = null;
  sharingNotice.value = null;
  try {
    await sharingApi.invite(inviteEmail.value);
    inviteEmail.value = '';
    sharingNotice.value = t('sharing.inviteSent');
    await loadSharing();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  } finally {
    inviting.value = false;
  }
}

async function revoke(id: string): Promise<void> {
  if (!window.confirm(t('sharing.revokeConfirm'))) return;
  sharingError.value = null;
  try {
    await sharingApi.revoke(id);
    await loadSharing();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  }
}

async function exportData(): Promise<void> {
  exporting.value = true;
  sharingError.value = null;
  try {
    await sharingApi.exportData();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  } finally {
    exporting.value = false;
  }
}

function statusKey(status: string): string {
  return `sharing.status_${status}`;
}

function statusVariant(status: string): 'success' | 'warning' | 'neutral' {
  if (status === 'accepted') return 'success';
  if (status === 'pending') return 'warning';
  return 'neutral';
}

// Cancellazione account
const deletePassword = ref('');
const deleting = ref(false);
const deleteError = ref<string | null>(null);
const showDeleteConfirm = ref(false);

async function deleteAccount(): Promise<void> {
  if (!deletePassword.value) return;
  deleting.value = true;
  deleteError.value = null;
  try {
    await auth.deleteAccount(deletePassword.value);
    await router.push({ name: 'login' });
  } catch (err) {
    deleteError.value = sharingErrorFrom(err);
  } finally {
    deleting.value = false;
  }
}

// Consenso esplicito ai dati sanitari (art. 9 GDPR)
const consent = ref<ConsentStatus | null>(null);
const gluroo = ref<ConnectionStatus | null>(null);
const glurooBaseUrl = ref('');
const glurooApiSecret = ref('');
const glurooToken = ref('');
const glurooBusy = ref(false);
const glurooError = ref<string | null>(null);
const glurooNotice = ref<string | null>(null);
const consentBusy = ref(false);
const consentError = ref<string | null>(null);
const consentNotice = ref<string | null>(null);

async function loadConsent(): Promise<void> {
  consent.value = await consentApi.get();
}

async function grantConsent(): Promise<void> {
  consentBusy.value = true;
  consentError.value = null;
  consentNotice.value = null;
  try {
    await consentApi.grant();
    consent.value = await consentApi.get();
    consentNotice.value = t('consent.granted');
  } catch (err) {
    consentError.value = sharingErrorFrom(err);
  } finally {
    consentBusy.value = false;
  }
}

async function revokeConsent(): Promise<void> {
  if (!window.confirm(t('consent.revokeConfirm'))) return;
  consentBusy.value = true;
  consentError.value = null;
  consentNotice.value = null;
  try {
    await consentApi.revoke();
    consent.value = await consentApi.get();
    consentNotice.value = t('consent.revoked');
  } catch (err) {
    consentError.value = sharingErrorFrom(err);
  } finally {
    consentBusy.value = false;
  }
}

function applyPreferences(p: NotificationPreferences): void {
  notif.pushEnabled = p.pushEnabled;
  notif.emailAlertsEnabled = p.emailAlertsEnabled;
  notif.alertCooldownMinutes = p.alertCooldownMinutes;
  notif.quietHoursStart = p.quietHoursStart ?? '';
  notif.quietHoursEnd = p.quietHoursEnd ?? '';
  snoozedUntil.value = p.snoozedUntil;
}

async function loadNotifications(): Promise<void> {
  const state = await notificationsApi.get();
  applyPreferences(state.preferences);
  subscriptions.value = state.subscriptions;
  pushConfigured.value = state.pushConfigured;
  vapidPublicKey.value = state.vapidPublicKey;
  void loadAlertHistory();
}

async function loadAlertHistory(): Promise<void> {
  try {
    const result = await notificationsApi.history();
    alertHistory.value = result.entries;
    snoozedUntil.value = result.snoozedUntil;
  } catch {
    alertHistory.value = [];
  }
}

async function snooze(minutes: number): Promise<void> {
  snoozeBusy.value = true;
  try {
    const result = await notificationsApi.snooze(minutes);
    applyPreferences(result.preferences);
    await loadAlertHistory();
  } finally {
    snoozeBusy.value = false;
  }
}

async function clearSnooze(): Promise<void> {
  snoozeBusy.value = true;
  try {
    const result = await notificationsApi.clearSnooze();
    applyPreferences(result.preferences);
    await loadAlertHistory();
  } finally {
    snoozeBusy.value = false;
  }
}

async function loadGluroo(): Promise<void> {
  if (isCaregiver.value) return;
  try {
    const result = await glucoseApi.getConnection();
    gluroo.value = result.connection;
    glurooBaseUrl.value = result.connection.baseUrl ?? '';
  } catch {
    gluroo.value = null;
  }
}

async function saveGluroo(): Promise<void> {
  glurooBusy.value = true;
  glurooError.value = null;
  glurooNotice.value = null;
  try {
    const result = await glucoseApi.saveConnection({
      baseUrl: glurooBaseUrl.value.trim(),
      apiSecretHeader: glurooApiSecret.value || undefined,
      token: glurooToken.value || undefined,
    });
    gluroo.value = result.connection;
    glurooApiSecret.value = '';
    glurooToken.value = '';
    glurooNotice.value = t('settings.glurooSaved');
    if (!result.sync.ok) glurooError.value = t('dashboard.syncErrorShort');
  } catch (err) {
    glurooError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    glurooBusy.value = false;
  }
}

async function syncGluroo(): Promise<void> {
  glurooBusy.value = true;
  glurooError.value = null;
  glurooNotice.value = null;
  try {
    await glucoseApi.sync();
    await loadGluroo();
    glurooNotice.value = t('settings.glurooSynced');
  } catch (err) {
    glurooError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    glurooBusy.value = false;
  }
}

async function disconnectGluroo(): Promise<void> {
  if (!window.confirm(t('settings.glurooDisconnectConfirm'))) return;
  glurooBusy.value = true;
  glurooError.value = null;
  try {
    await glucoseApi.deleteConnection();
    gluroo.value = null;
    glurooBaseUrl.value = '';
    glurooApiSecret.value = '';
    glurooToken.value = '';
    glurooNotice.value = t('settings.glurooDisconnectedNotice');
  } catch (err) {
    glurooError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    glurooBusy.value = false;
  }
}

onMounted(async () => {
  try {
    const [{ settings }] = await Promise.all([
      settingsApi.get(),
      loadNotifications(),
      loadSharing(),
      loadConsent(),
      loadGluroo(),
    ]);
    applySettings(settings);
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
  void loadSessions();
  if (!isCaregiver.value) void loadAccessLog();
});

async function save(): Promise<void> {
  saving.value = true;
  saved.value = false;
  error.value = null;
  notifSaved.value = false;
  notifError.value = null;
  try {
    const [{ settings }, { preferences }] = await Promise.all([
      settingsApi.update({
        locale: form.locale,
        timezone: form.timezone,
        glucoseUnit: form.glucoseUnit,
        theme: form.theme,
        glucoseRanges: {
          veryLow: toMgdl(rangeInputs.veryLow, form.glucoseUnit),
          low: toMgdl(rangeInputs.low, form.glucoseUnit),
          high: toMgdl(rangeInputs.high, form.glucoseUnit),
          veryHigh: toMgdl(rangeInputs.veryHigh, form.glucoseUnit),
        },
      }),
      notificationsApi.update({
        pushEnabled: notif.pushEnabled,
        emailAlertsEnabled: notif.emailAlertsEnabled,
        alertCooldownMinutes: notif.alertCooldownMinutes,
        quietHoursStart: notif.quietHoursStart || null,
        quietHoursEnd: notif.quietHoursEnd || null,
      }),
    ]);
    applySettings(settings);
    applyPreferences(preferences);
    setLocale(form.locale);
    setTheme(form.theme);
    saved.value = true;
    notifSaved.value = true;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    saving.value = false;
  }
}

async function enableDevicePush(): Promise<void> {
  if (!vapidPublicKey.value) return;
  pushBusy.value = true;
  notifError.value = null;
  try {
    const sub = await subscribeToPush(vapidPublicKey.value);
    if (!sub) {
      notifError.value = t('notifications.permissionDenied');
      return;
    }
    await notificationsApi.subscribe(sub);
    await loadNotifications();
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    pushBusy.value = false;
  }
}

async function disableDevicePush(): Promise<void> {
  pushBusy.value = true;
  notifError.value = null;
  try {
    const endpoint = await unsubscribeFromPush();
    if (endpoint) await notificationsApi.unsubscribe(endpoint);
    await loadNotifications();
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    pushBusy.value = false;
  }
}

async function sendTest(): Promise<void> {
  testing.value = true;
  testResult.value = null;
  notifError.value = null;
  try {
    const { test } = await notificationsApi.test();
    testResult.value = test;
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    testing.value = false;
  }
}

async function reopenSetup(): Promise<void> {
  try {
    await settingsApi.resetSetup();
    await router.push({ path: '/', query: { setup: '1' } });
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  }
}

async function resetRanges(): Promise<void> {
  const { settings } = await settingsApi.resetRanges();
  applySettings(settings);
}

function rangeSummary(mgdl: number): string {
  return `${formatGlucose(mgdl, form.glucoseUnit)} ${unitLabel.value}`;
}

const rangeTargetLabel = computed(
  () =>
    `${rangeSummary(toMgdl(Number(rangeInputs.low), form.glucoseUnit))} – ${rangeSummary(
      toMgdl(Number(rangeInputs.high), form.glucoseUnit),
    )}`,
);
</script>

<template>
  <div class="space-y-6">
    <PageHeader :eyebrow="t('nav.settings')" :title="t('settings.title')">
      <template #actions>
        <Button type="submit" form="settings-form" :loading="saving">
          <Check v-if="!saving" class="h-4 w-4" />
          {{ t('common.save') }}
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="saved" variant="success">
      <div class="flex items-center gap-2">
        <Check class="h-4 w-4 text-glucose-inRange" />
        {{ t('settings.saved') }}
      </div>
    </Alert>

    <div v-if="loading" class="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <div v-else class="grid gap-6 xl:grid-cols-[13rem_minmax(0,1fr)] xl:items-start">
      <aside class="hidden xl:sticky xl:top-24 xl:block">
        <p class="eyebrow mb-2 px-3">{{ t('settings.sectionNav') }}</p>
        <nav class="space-y-0.5">
          <button
            v-for="section in visibleSections"
            :key="section.id"
            type="button"
            class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            @click="scrollToSection(section.id)"
          >
            <component :is="section.icon" class="h-4 w-4 shrink-0" />
            {{ t(section.labelKey) }}
          </button>
        </nav>
      </aside>

      <form id="settings-form" class="min-w-0 space-y-5" @submit.prevent="save">
        <Card v-if="isCaregiver" padding="lg" class="border-primary/20 bg-primary/[0.04]">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <Users class="h-4 w-4" />
              </span>
              <div>
                <h2 class="text-base font-semibold">{{ t('settings.caregiverTitle') }}</h2>
                <p class="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {{ t('settings.caregiverText') }}
                </p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" @click="router.push('/caregiver')">
              {{ t('settings.caregiverButton') }}
            </Button>
          </div>
        </Card>

        <!-- Preferenze -->
        <Card id="preferences" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <Palette class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('settings.preferences') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t('settings.preferencesHint') }}
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="locale">{{ t('settings.language') }}</Label>
              <Select
                id="locale"
                :model-value="form.locale"
                :options="localeOptions"
                @update:model-value="setLocaleForm"
              />
            </div>

            <div class="space-y-2">
              <Label for="timezone">{{ t('settings.timezone') }}</Label>
              <Select
                id="timezone"
                :model-value="form.timezone"
                :options="timezoneOptions"
                @update:model-value="form.timezone = $event"
              />
            </div>

            <div class="space-y-2">
              <Label for="unit">{{ t('settings.glucoseUnit') }}</Label>
              <Select
                id="unit"
                :model-value="form.glucoseUnit"
                :options="unitOptions"
                @update:model-value="setUnit"
              />
            </div>

            <div class="space-y-2">
              <Label for="theme">{{ t('settings.theme') }}</Label>
              <Select
                id="theme"
                :model-value="form.theme"
                :options="themeOptions"
                @update:model-value="setThemeForm"
              />
            </div>
            <div v-if="!isCaregiver" class="space-y-2 border-t border-border/70 pt-4">
              <p class="text-sm font-medium">{{ t('settings.setupTitle') }}</p>
              <p class="text-xs text-muted-foreground">{{ t('settings.setupHint') }}</p>
              <Button type="button" variant="outline" size="sm" @click="reopenSetup">
                {{ t('settings.setupReopen') }}
              </Button>
            </div>
          </div>
        </Card>

        <!-- Profilo -->
        <Card id="profile" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <UserRound class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('profile.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('profile.subtitle') }}</p>
            </div>
          </div>

          <form class="space-y-3" @submit.prevent="saveProfile">
            <div class="space-y-2">
              <Label for="displayName">{{ t('profile.displayName') }}</Label>
              <Input
                id="displayName"
                v-model="displayName"
                maxlength="80"
                class="max-w-sm"
                :placeholder="auth.user?.username"
              />
              <p class="text-xs text-muted-foreground">{{ t('profile.displayNameHint') }}</p>
            </div>
            <Alert v-if="profileError" variant="destructive">{{ profileError }}</Alert>
            <Alert v-if="profileNotice" variant="success">{{ profileNotice }}</Alert>
            <Button type="submit" variant="outline" size="sm" :loading="profileBusy">
              {{ t('profile.saveName') }}
            </Button>
          </form>

          <div class="border-t border-border/70 pt-4">
            <h3 class="text-sm font-semibold">{{ t('profile.emailTitle') }}</h3>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ t('profile.emailHint', { email: auth.user?.email ?? '' }) }}
            </p>
            <Alert v-if="auth.user?.pendingEmail" variant="info" class="mt-3">
              {{ t('profile.pendingEmail', { email: auth.user.pendingEmail }) }}
            </Alert>
            <form class="mt-3 space-y-3" @submit.prevent="requestEmailChange">
              <div class="space-y-2">
                <Label for="newEmail">{{ t('profile.newEmail') }}</Label>
                <Input id="newEmail" v-model="emailForm.email" type="email" autocomplete="email" required />
              </div>
              <div class="space-y-2">
                <Label for="emailPassword">{{ t('profile.currentPassword') }}</Label>
                <Input
                  id="emailPassword"
                  v-model="emailForm.password"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <Alert v-if="emailError" variant="destructive">{{ emailError }}</Alert>
              <Alert v-if="emailNotice" variant="success">{{ emailNotice }}</Alert>
              <Button type="submit" variant="outline" size="sm" :loading="emailBusy">
                {{ t('profile.changeEmail') }}
              </Button>
            </form>
          </div>
        </Card>

        <Card v-if="!isCaregiver" id="gluroo" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <Link2 class="h-4 w-4" />
              </span>
              <div>
                <h2 class="text-base font-semibold">{{ t('settings.glurooTitle') }}</h2>
                <p class="mt-0.5 text-xs text-muted-foreground">
                  {{ t('settings.glurooText') }}
                </p>
              </div>
            </div>
            <Badge :variant="gluroo?.connected ? 'success' : 'neutral'" dot>
              {{ gluroo?.connected ? t('settings.glurooConnected') : t('settings.glurooDisconnected') }}
            </Badge>
          </div>

          <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            {{ t('settings.glurooHint') }}
          </div>

          <form class="space-y-4" @submit.prevent="saveGluroo">
            <div class="space-y-2">
              <Label for="glurooBaseUrl">{{ t('settings.glurooUrl') }}</Label>
              <Input
                id="glurooBaseUrl"
                v-model="glurooBaseUrl"
                type="url"
                required
                placeholder="https://xxxx.ns.gluroo.com"
              />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="glurooApiSecret">{{ t('settings.glurooApiSecret') }}</Label>
                <Input
                  id="glurooApiSecret"
                  v-model="glurooApiSecret"
                  type="password"
                  autocomplete="off"
                  :placeholder="t('settings.glurooKeepPlaceholder')"
                />
              </div>
              <div class="space-y-2">
                <Label for="glurooToken">{{ t('settings.glurooToken') }}</Label>
                <Input
                  id="glurooToken"
                  v-model="glurooToken"
                  type="password"
                  autocomplete="off"
                  :placeholder="t('settings.glurooKeepPlaceholder')"
                />
              </div>
            </div>
            <p class="text-xs text-muted-foreground">{{ t('settings.glurooCredentialHint') }}</p>

            <Alert v-if="glurooError" variant="destructive">{{ glurooError }}</Alert>
            <Alert v-if="glurooNotice" variant="success">{{ glurooNotice }}</Alert>

            <div class="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" :loading="glurooBusy">
                {{ gluroo?.connected ? t('settings.glurooUpdate') : t('settings.glurooConnect') }}
              </Button>
              <Button
                v-if="gluroo?.connected"
                type="button"
                variant="outline"
                size="sm"
                :loading="glurooBusy"
                @click="syncGluroo"
              >
                {{ t('settings.glurooSync') }}
              </Button>
              <Button
                v-if="gluroo?.connected"
                type="button"
                variant="ghost"
                size="sm"
                class="text-destructive"
                :loading="glurooBusy"
                @click="disconnectGluroo"
              >
                {{ t('settings.glurooDisconnect') }}
              </Button>
            </div>
          </form>

          <RouterLink
            to="/guide#libre"
            class="inline-flex text-xs font-medium text-primary hover:underline"
          >
            {{ t('settings.glurooGuide') }}
          </RouterLink>
        </Card>

        <Card v-if="isCaregiver" id="upgrade" padding="lg" class="scroll-mt-24 space-y-4 border-primary/20 bg-primary/[0.03]">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <Users class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('profile.upgradeTitle') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('profile.upgradeText') }}</p>
            </div>
          </div>
          <label class="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
            <Checkbox v-model="upgradeHealth" class="mt-0.5" />
            <span>{{ t('profile.upgradeConsent') }}</span>
          </label>
          <Alert v-if="upgradeError" variant="destructive">{{ upgradeError }}</Alert>
          <Button
            type="button"
            :disabled="!upgradeHealth"
            :loading="upgradeBusy"
            @click="upgradeToOwner"
          >
            {{ t('profile.upgradeButton') }}
          </Button>
        </Card>

        <!-- Sicurezza account -->
        <Card id="security" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <ShieldCheck class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('accountSecurity.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t('accountSecurity.subtitle') }}
              </p>
            </div>
          </div>

          <!-- Password -->
          <div class="rounded-xl border border-border/70 p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span
                  class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
                >
                  <KeyRound class="h-4 w-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold">{{ t('accountSecurity.passwordTitle') }}</p>
                  <p class="mt-0.5 text-xs text-muted-foreground">
                    {{ t('accountSecurity.passwordHint') }}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                @click="showPasswordForm = !showPasswordForm"
              >
                {{ t('accountSecurity.changePassword') }}
              </Button>
            </div>

            <Alert v-if="passwordError" variant="destructive" class="mt-3">
              {{ passwordError }}
            </Alert>
            <Alert v-if="passwordNotice" variant="success" class="mt-3">
              {{ passwordNotice }}
            </Alert>

            <form v-if="showPasswordForm" class="mt-4 space-y-3" @submit.prevent="changePassword">
              <div class="space-y-2">
                <Label for="currentPassword">{{ t('accountSecurity.currentPassword') }}</Label>
                <Input
                  id="currentPassword"
                  v-model="passwordForm.current"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="space-y-2">
                  <Label for="newPassword">{{ t('accountSecurity.newPassword') }}</Label>
                  <Input
                    id="newPassword"
                    v-model="passwordForm.next"
                    type="password"
                    autocomplete="new-password"
                    required
                  />
                </div>
                <div class="space-y-2">
                  <Label for="confirmNewPassword">
                    {{ t('accountSecurity.confirmNewPassword') }}
                  </Label>
                  <Input
                    id="confirmNewPassword"
                    v-model="passwordForm.confirm"
                    type="password"
                    autocomplete="new-password"
                    required
                  />
                </div>
              </div>
              <p v-if="passwordForm.next && !newPasswordsMatch" class="text-xs text-destructive">
                {{ t('auth.passwordsMismatch') }}
              </p>
              <p v-else class="text-xs text-muted-foreground">{{ t('auth.passwordHint') }}</p>
              <div class="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  size="sm"
                  :loading="passwordBusy"
                  :disabled="!canChangePassword"
                >
                  {{ t('accountSecurity.updatePassword') }}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  @click="showPasswordForm = false; resetPasswordForm()"
                >
                  {{ t('common.cancel') }}
                </Button>
              </div>
            </form>
          </div>

          <!-- Sessioni attive -->
          <div class="rounded-xl border border-border/70 p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span
                  class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
                >
                  <MonitorSmartphone class="h-4 w-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold">{{ t('accountSecurity.sessionsTitle') }}</p>
                  <p class="mt-0.5 max-w-lg text-xs leading-relaxed text-muted-foreground">
                    {{ t('accountSecurity.sessionsHint') }}
                  </p>
                </div>
              </div>
              <Button
                v-if="sessions.length > 1"
                type="button"
                variant="outline"
                size="sm"
                @click="revokeOtherSessions"
              >
                {{ t('accountSecurity.revokeOthers') }}
              </Button>
            </div>

            <div v-if="sessionsLoading" class="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 class="h-3.5 w-3.5 animate-spin" />
              {{ t('common.loading') }}
            </div>
            <Alert v-else-if="sessionsError" variant="destructive" class="mt-4">
              {{ sessionsError }}
            </Alert>
            <Alert v-else-if="sessionsNotice" variant="success" class="mt-4">
              {{ sessionsNotice }}
            </Alert>
            <p v-else-if="!sessions.length" class="mt-4 text-xs text-muted-foreground">
              {{ t('accountSecurity.sessionsEmpty') }}
            </p>
            <ul v-else class="mt-3 divide-y divide-border/70">
              <li
                v-for="session in sessions"
                :key="session.id"
                class="flex items-start justify-between gap-3 py-3"
              >
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-2 text-sm font-medium">
                    <span class="truncate">{{ sessionDevice(session) }}</span>
                    <Badge v-if="session.current" size="sm" variant="primary">
                      {{ t('accountSecurity.currentSession') }}
                    </Badge>
                  </p>
                  <p class="mt-0.5 text-xs text-muted-foreground">
                    {{ t('accountSecurity.lastUsed') }}
                    {{ formatRelative(session.lastUsedAt, locale) }}
                    <span v-if="session.ipAddress"> · {{ maskedIp(session.ipAddress) }}</span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="shrink-0 text-destructive hover:text-destructive"
                  @click="revokeSession(session)"
                >
                  {{ session.current ? t('accountSecurity.logout') : t('accountSecurity.revoke') }}
                </Button>
              </li>
            </ul>
          </div>

          <!-- 2FA -->
          <div class="rounded-xl border border-border/70 p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span
                  class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
                >
                  <Smartphone class="h-4 w-4" />
                </span>
                <div>
                  <p class="text-sm font-semibold">{{ t('accountSecurity.twoFactor') }}</p>
                  <p class="mt-0.5 max-w-lg text-xs leading-relaxed text-muted-foreground">
                    {{ t('accountSecurity.twoFactorHint') }}
                  </p>
                </div>
              </div>
              <div v-if="!twoFactorEnabled && !twoFaSetup" class="mt-4 space-y-2">
                <Label for="twoFaPassword">{{ t('common.password') }}</Label>
                <Input
                  id="twoFaPassword"
                  v-model="twoFaPassword"
                  type="password"
                  autocomplete="current-password"
                />
                <p class="text-xs text-muted-foreground">
                  {{ t('accountSecurity.enablePasswordHint') }}
                </p>
              </div>
              <div class="mt-3 flex items-center gap-2">
                <Badge :variant="twoFactorEnabled ? 'success' : 'neutral'" dot>
                  {{ twoFactorEnabled ? t('accountSecurity.enabled') : t('accountSecurity.disabled') }}
                </Badge>
                <Button
                  v-if="!twoFactorEnabled && !twoFaSetup"
                  type="button"
                  variant="outline"
                  size="sm"
                  :loading="twoFaBusy"
                  :disabled="!twoFaPassword"
                  @click="start2fa"
                >
                  {{ t('accountSecurity.enable') }}
                </Button>
                <Button
                  v-if="twoFactorEnabled && !showDisable2fa"
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="showDisable2fa = true"
                >
                  {{ t('accountSecurity.disable') }}
                </Button>
              </div>
            </div>

            <Alert v-if="twoFaError" variant="destructive" class="mt-3">{{ twoFaError }}</Alert>
            <Alert v-if="twoFaNotice" variant="success" class="mt-3">{{ twoFaNotice }}</Alert>

            <div
              v-if="twoFaSetup"
              class="mt-4 space-y-3 rounded-xl border border-border/70 bg-surface-muted/40 p-4"
            >
              <p class="text-xs leading-relaxed text-muted-foreground">
                {{ t('accountSecurity.setupHint') }}
              </p>
              <div class="flex flex-wrap items-center gap-2">
                <code class="min-w-0 flex-1 break-all rounded-lg border border-border/70 bg-surface px-3 py-2 font-mono text-xs">
                  {{ twoFaSetup.secret }}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  :aria-label="t('accountSecurity.copy')"
                  :title="t('accountSecurity.copy')"
                  @click="copyToClipboard(twoFaSetup.secret, 'secret')"
                >
                  <Check v-if="copiedKey === 'secret'" class="h-4 w-4 text-glucose-inRange" />
                  <Copy v-else class="h-4 w-4" />
                </Button>
              </div>
              <a
                :href="twoFaSetup.otpauthUrl"
                class="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                {{ t('accountSecurity.openAuthenticator') }}
              </a>
              <div class="flex flex-col gap-2 sm:flex-row">
                <Input
                  v-model="twoFaCode"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  :placeholder="t('accountSecurity.codePlaceholder')"
                  class="flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  :loading="twoFaBusy"
                  :disabled="!twoFaCode.trim()"
                  @click="confirm2fa"
                >
                  {{ t('accountSecurity.confirm') }}
                </Button>
                <Button type="button" variant="ghost" size="sm" @click="cancel2faSetup">
                  {{ t('common.cancel') }}
                </Button>
              </div>
            </div>

            <div
              v-if="recoveryCodes.length"
              class="mt-4 space-y-3 rounded-xl border border-glucose-high/30 bg-glucose-high/[0.06] p-4"
            >
              <div>
                <p class="text-sm font-semibold">{{ t('accountSecurity.recoveryTitle') }}</p>
                <p class="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {{ t('accountSecurity.recoveryHint') }}
                </p>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <code
                  v-for="code in recoveryCodes"
                  :key="code"
                  class="rounded-lg border border-border/70 bg-surface px-2 py-1.5 text-center font-mono text-xs"
                >
                  {{ code }}
                </code>
              </div>
              <div class="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="copyToClipboard(recoveryCodes.join('\n'), 'recovery')"
                >
                  <Check v-if="copiedKey === 'recovery'" class="h-4 w-4 text-glucose-inRange" />
                  <Copy v-else class="h-4 w-4" />
                  {{ copiedKey === 'recovery' ? t('accountSecurity.copied') : t('accountSecurity.copyAll') }}
                </Button>
                <Button type="button" size="sm" @click="dismissRecoveryCodes">
                  {{ t('accountSecurity.saved') }}
                </Button>
              </div>
            </div>

            <form
              v-if="showDisable2fa"
              class="mt-4 space-y-3 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-4"
              @submit.prevent="disable2fa"
            >
              <p class="text-xs leading-relaxed text-muted-foreground">
                {{ t('accountSecurity.disableHint') }}
              </p>
              <div class="space-y-2">
                <Label for="disable2faPassword">{{ t('common.password') }}</Label>
                <Input
                  id="disable2faPassword"
                  v-model="disable2faPassword"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <div class="space-y-2">
                <Label for="disable2faCode">{{ t('accountSecurity.codeOrRecovery') }}</Label>
                <Input
                  id="disable2faCode"
                  v-model="disable2faCode"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  :placeholder="t('accountSecurity.codePlaceholder')"
                  required
                />
              </div>
              <div class="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  :loading="twoFaBusy"
                  :disabled="!disable2faPassword || !disable2faCode.trim()"
                >
                  {{ t('accountSecurity.disableConfirm') }}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="showDisable2fa = false; disable2faPassword = ''; disable2faCode = ''"
                >
                  {{ t('common.cancel') }}
                </Button>
              </div>
            </form>
          </div>
        </Card>

        <!-- Fasce glicemiche -->
        <Card v-if="!isCaregiver" id="ranges" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-glucose-inRange/10 text-glucose-inRange"
              >
                <Target class="h-4 w-4" />
              </span>
              <div>
                <h2 class="text-base font-semibold">
                  {{ t('settings.ranges') }}
                  <span class="font-normal text-muted-foreground">({{ unitLabel }})</span>
                </h2>
                <p class="mt-0.5 text-xs text-muted-foreground">{{ t('settings.rangesHint') }}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" @click="resetRanges">
              <RotateCcw class="h-4 w-4" />
              {{ t('settings.resetRanges') }}
            </Button>
          </div>

          <div>
            <div class="flex h-2.5 overflow-hidden rounded-full bg-surface-muted">
              <span
                v-for="(segment, index) in rangeSegments"
                :key="index"
                class="h-full transition-all duration-300"
                :class="segment.class"
                :style="{ width: `${segment.width}%` }"
              />
            </div>
            <div class="mt-2 flex items-center justify-between text-[0.6875rem] text-muted-foreground">
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2 w-2 rounded-full bg-glucose-inRange" />
                {{ rangeTargetLabel }}
              </span>
              <span>{{ t('glucose.target') }}</span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div class="space-y-2">
              <Label for="rVeryLow">{{ t('settings.rangeVeryLow') }}</Label>
              <Input id="rVeryLow" v-model.number="rangeInputs.veryLow" type="number" step="any" />
            </div>
            <div class="space-y-2">
              <Label for="rLow">{{ t('settings.rangeLow') }}</Label>
              <Input id="rLow" v-model.number="rangeInputs.low" type="number" step="any" />
            </div>
            <div class="space-y-2">
              <Label for="rHigh">{{ t('settings.rangeHigh') }}</Label>
              <Input id="rHigh" v-model.number="rangeInputs.high" type="number" step="any" />
            </div>
            <div class="space-y-2">
              <Label for="rVeryHigh">{{ t('settings.rangeVeryHigh') }}</Label>
              <Input id="rVeryHigh" v-model.number="rangeInputs.veryHigh" type="number" step="any" />
            </div>
          </div>
        </Card>

        <!-- Notifiche -->
        <Card v-if="!isCaregiver" id="notifications" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <BellRing class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('notifications.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('notifications.subtitle') }}</p>
            </div>
          </div>

          <Alert v-if="notifError" variant="destructive">{{ notifError }}</Alert>
          <Alert v-if="testResult" variant="info">
            {{
              t('notifications.testSent', {
                push: testResult.push,
                email: testResult.email ? t('common.yes') : t('common.no'),
              })
            }}
          </Alert>

          <div class="grid gap-3 sm:grid-cols-2">
            <label
              class="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface p-4"
            >
              <span class="flex items-center gap-2 text-sm font-medium">
                <BellRing class="h-4 w-4 text-muted-foreground" />
                {{ t('notifications.pushEnabled') }}
              </span>
              <Checkbox v-model="notif.pushEnabled" />
            </label>
            <label
              class="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface p-4"
            >
              <span class="flex items-center gap-2 text-sm font-medium">
                <Send class="h-4 w-4 text-muted-foreground" />
                {{ t('notifications.emailAlertsEnabled') }}
              </span>
              <Checkbox v-model="notif.emailAlertsEnabled" />
            </label>
          </div>

          <div class="rounded-xl border border-border/70 bg-surface-muted/50 p-4 text-sm">
            <template v-if="!pushSupported">
              <span class="text-muted-foreground">{{ t('notifications.pushUnsupported') }}</span>
            </template>
            <template v-else-if="!pushConfigured">
              <span class="text-muted-foreground">{{ t('notifications.pushNotConfigured') }}</span>
            </template>
            <template v-else>
              <div class="flex flex-wrap items-center justify-between gap-3">
                <span class="inline-flex items-center gap-2 text-muted-foreground">
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="subscriptions > 0 ? 'bg-glucose-inRange' : 'bg-muted-foreground/50'"
                  />
                  {{
                    subscriptions > 0
                      ? t('notifications.deviceSubscribed')
                      : t('notifications.deviceNotSubscribed')
                  }}
                </span>
                <Button
                  v-if="subscriptions > 0"
                  type="button"
                  variant="outline"
                  size="sm"
                  :loading="pushBusy"
                  @click="disableDevicePush"
                >
                  <BellOff class="h-4 w-4" />
                  {{ t('notifications.disableDevice') }}
                </Button>
                <Button
                  v-else
                  type="button"
                  variant="outline"
                  size="sm"
                  :loading="pushBusy"
                  @click="enableDevicePush"
                >
                  <BellRing class="h-4 w-4" />
                  {{ t('notifications.enableDevice') }}
                </Button>
              </div>
            </template>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="cooldown">{{ t('notifications.cooldown') }}</Label>
              <Input
                id="cooldown"
                v-model.number="notif.alertCooldownMinutes"
                type="number"
                min="5"
                max="1440"
              />
              <p class="text-xs text-muted-foreground">{{ t('notifications.cooldownHint') }}</p>
            </div>

            <div class="space-y-2">
              <Label>{{ t('notifications.quietHours') }}</Label>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="min-w-0 space-y-1">
                  <span class="text-[0.6875rem] text-muted-foreground">
                    {{ t('notifications.quietFrom') }}
                  </span>
                  <Input v-model="notif.quietHoursStart" type="time" class="w-full min-w-0" />
                </div>
                <div class="min-w-0 space-y-1">
                  <span class="text-[0.6875rem] text-muted-foreground">
                    {{ t('notifications.quietTo') }}
                  </span>
                  <Input v-model="notif.quietHoursEnd" type="time" class="w-full min-w-0" />
                </div>
              </div>
              <p class="text-xs text-muted-foreground">{{ t('notifications.quietHoursHint') }}</p>
            </div>
          </div>

          <div>
            <Button type="button" variant="outline" size="sm" :loading="testing" @click="sendTest">
              <Send class="h-4 w-4" />
              {{ t('notifications.test') }}
            </Button>
          </div>

          <div class="space-y-3 border-t border-border/70 pt-4">
            <div>
              <p class="text-sm font-medium">{{ t('notifications.snoozeTitle') }}</p>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ snoozedActive ? t('notifications.snoozed') : t('notifications.snoozeHint') }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                :loading="snoozeBusy"
                @click="snooze(60)"
              >
                {{ t('notifications.snooze1h') }}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                :loading="snoozeBusy"
                @click="snooze(240)"
              >
                {{ t('notifications.snooze4h') }}
              </Button>
              <Button
                v-if="snoozedActive"
                type="button"
                variant="ghost"
                size="sm"
                :loading="snoozeBusy"
                @click="clearSnooze"
              >
                {{ t('notifications.snoozeResume') }}
              </Button>
            </div>

            <div>
              <p class="text-sm font-medium">{{ t('notifications.historyTitle') }}</p>
              <ul
                v-if="alertHistory.length"
                class="mt-2 divide-y divide-border/70 rounded-xl border border-border/70"
              >
                <li
                  v-for="entry in alertHistory"
                  :key="entry.id"
                  class="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <span>
                    {{ entry.kind === 'test' ? t('notifications.test') : t('notifications.alertKind') }}
                  </span>
                  <span class="flex items-center gap-2 text-xs text-muted-foreground">
                    <span v-if="entry.pushSent > 0">Push</span>
                    <span v-if="entry.emailSent">Email</span>
                    <span v-if="entry.pushSent === 0 && !entry.emailSent">
                      {{ t('notifications.notDelivered') }}
                    </span>
                    {{ formatRelative(entry.createdAt, locale) }}
                  </span>
                </li>
              </ul>
              <p v-else class="mt-2 text-xs text-muted-foreground">
                {{ t('notifications.historyEmpty') }}
              </p>
            </div>
          </div>
        </Card>

        <!-- Condivisione -->
        <Card v-if="!isCaregiver" id="sharing" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <Share2 class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('sharing.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('sharing.subtitle') }}</p>
            </div>
          </div>

          <Alert v-if="sharingError" variant="destructive">{{ sharingError }}</Alert>
          <Alert v-if="sharingNotice" variant="success">{{ sharingNotice }}</Alert>

          <form class="flex flex-col gap-2 sm:flex-row" @submit.prevent="invite">
            <Input
              v-model="inviteEmail"
              type="email"
              required
              :placeholder="t('sharing.emailPlaceholder')"
              class="flex-1"
            />
            <Button type="submit" :loading="inviting">
              <UserPlus class="h-4 w-4" />
              {{ t('sharing.invite') }}
            </Button>
          </form>

          <div v-if="outgoing.length" class="space-y-2">
            <p class="text-sm font-medium">{{ t('sharing.outgoing') }}</p>
            <ul class="divide-y divide-border/70 rounded-xl border border-border/70">
              <li
                v-for="share in outgoing"
                :key="share.id"
                class="flex items-center justify-between gap-3 p-3 text-sm"
              >
                <div class="min-w-0">
                  <p class="truncate">{{ share.invitedEmail }}</p>
                  <Badge size="sm" :variant="statusVariant(share.status)" class="mt-1">
                    {{ t(statusKey(share.status)) }}
                  </Badge>
                </div>
                <Button
                  v-if="share.status !== 'revoked'"
                  type="button"
                  variant="ghost"
                  size="sm"
                  @click="revoke(share.id)"
                >
                  <Trash2 class="h-4 w-4" />
                  {{ t('sharing.revoke') }}
                </Button>
              </li>
            </ul>
          </div>

          <div v-if="incoming.length" class="space-y-2">
            <p class="text-sm font-medium">{{ t('sharing.incoming') }}</p>
            <ul class="divide-y divide-border/70 rounded-xl border border-border/70">
              <li
                v-for="share in incoming"
                :key="share.id"
                class="flex items-center justify-between gap-3 p-3 text-sm"
              >
                <span class="truncate">
                  {{ share.owner.displayName || share.owner.username }}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="router.push(`/caregiver/${share.ownerUserId}`)"
                >
                  <Eye class="h-4 w-4" />
                  {{ t('sharing.open') }}
                </Button>
              </li>
            </ul>
          </div>

          <div class="space-y-2">
            <p class="text-sm font-medium">{{ t('sharing.accessLogTitle') }}</p>
            <p class="text-xs text-muted-foreground">{{ t('sharing.accessLogHint') }}</p>
            <ul
              v-if="accessLog.length"
              class="divide-y divide-border/70 rounded-xl border border-border/70"
            >
              <li
                v-for="entry in accessLog"
                :key="entry.id"
                class="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span class="truncate">
                  {{ entry.actor ? entry.actor.displayName || entry.actor.username : t('sharing.accessLogUnknown') }}
                </span>
                <span class="text-xs text-muted-foreground">
                  {{ formatRelative(entry.at, locale) }}
                </span>
              </li>
            </ul>
            <p v-else class="text-xs text-muted-foreground">
              {{ t('sharing.accessLogEmpty') }}
            </p>
          </div>

          <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-4">
            <p class="text-sm font-medium">{{ t('sharing.exportTitle') }}</p>
            <p class="mt-1 text-xs text-muted-foreground">{{ t('sharing.exportHint') }}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="mt-3"
              :loading="exporting"
              @click="exportData"
            >
              <Download class="h-4 w-4" />
              {{ t('sharing.export') }}
            </Button>
          </div>
        </Card>

        <!-- Consenso -->
        <Card v-if="!isCaregiver" id="consent" padding="lg" class="scroll-mt-24 space-y-5">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-glucose-inRange/10 text-glucose-inRange"
            >
              <HeartPulse class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold">{{ t('consent.title') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('consent.subtitle') }}</p>
            </div>
          </div>

          <Alert v-if="consentError" variant="destructive">{{ consentError }}</Alert>
          <Alert v-if="consentNotice" variant="success">{{ consentNotice }}</Alert>

          <template v-if="consent">
            <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-4 text-sm">
              <p v-if="consent.health.granted" class="font-medium">
                {{ t('consent.statusGranted', { version: consent.health.version ?? '' }) }}
              </p>
              <p v-else class="font-medium">{{ t('consent.statusRevoked') }}</p>
              <p v-if="consent.health.requiresRenewal" class="mt-1 text-destructive">
                {{ t('consent.renewalNeeded') }}
              </p>
              <p class="mt-2 text-xs leading-relaxed text-muted-foreground">
                {{ t('consent.revokeConsequences') }}
              </p>
            </div>

            <div>
              <Button
                v-if="consent.health.granted"
                type="button"
                variant="outline"
                size="sm"
                :loading="consentBusy"
                @click="revokeConsent"
              >
                {{ t('consent.revoke') }}
              </Button>
              <Button
                v-else
                type="button"
                size="sm"
                :loading="consentBusy"
                @click="grantConsent"
              >
                {{ t('consent.grant') }}
              </Button>
            </div>

            <div v-if="consent.history.length" class="space-y-2">
              <p class="text-sm font-medium">{{ t('consent.history') }}</p>
              <ul class="divide-y divide-border/70 rounded-xl border border-border/70 text-sm">
                <li
                  v-for="item in consent.history"
                  :key="item.id"
                  class="flex items-center justify-between gap-3 p-3"
                >
                  <span>
                    <Badge size="sm" variant="neutral" class="mr-2">
                      {{ t(`consent.type_${item.type}`) }}
                    </Badge>
                    v{{ item.version }}
                  </span>
                  <span class="text-right text-xs text-muted-foreground">
                    {{ new Date(item.acceptedAt).toLocaleString() }}
                    <template v-if="item.revokedAt">
                      <br />
                      {{ t('consent.revokedOn', { date: new Date(item.revokedAt).toLocaleString() }) }}
                    </template>
                  </span>
                </li>
              </ul>
            </div>
          </template>
        </Card>

        <!-- Account -->
        <Card id="account" padding="lg" class="scroll-mt-24 space-y-4 border-destructive/30">
          <div class="flex items-start gap-3">
            <span
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive"
            >
              <TriangleAlert class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-semibold text-destructive">{{ t('account.deleteTitle') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('settings.accountHint') }}</p>
            </div>
          </div>

          <p class="text-sm leading-relaxed text-muted-foreground">{{ t('account.deleteHint') }}</p>

          <Alert v-if="deleteError" variant="destructive">{{ deleteError }}</Alert>

          <div v-if="!showDeleteConfirm">
            <Button type="button" variant="destructive" size="sm" @click="showDeleteConfirm = true">
              <Trash2 class="h-4 w-4" />
              {{ t('account.delete') }}
            </Button>
          </div>
          <form v-else class="space-y-3" @submit.prevent="deleteAccount">
            <div class="space-y-2">
              <Label for="deletePassword">{{ t('account.password') }}</Label>
              <Input
                id="deletePassword"
                v-model="deletePassword"
                type="password"
                required
                autocomplete="current-password"
              />
            </div>
            <div class="flex flex-wrap gap-2">
              <Button type="submit" variant="destructive" :loading="deleting" :disabled="!deletePassword">
                <Trash2 class="h-4 w-4" />
                {{ t('account.confirmDelete') }}
              </Button>
              <Button type="button" variant="outline" @click="showDeleteConfirm = false">
                {{ t('common.cancel') }}
              </Button>
            </div>
          </form>
        </Card>

        <!-- Barra di salvataggio -->
        <div
          class="flex flex-col items-stretch gap-3 rounded-2xl border border-border/70 bg-surface-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p class="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck class="h-4 w-4 shrink-0 text-primary" />
            {{ t('settings.saveBar') }}
          </p>
          <Button type="submit" :loading="saving">
            <Check v-if="!saving" class="h-4 w-4" />
            {{ t('common.save') }}
          </Button>
        </div>
      </form>
    </div>
  </div>
</template>
