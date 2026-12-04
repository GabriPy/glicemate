import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { i18n } from '@/i18n';
import { APP_NAME } from '@/lib/branding';

const routes: RouteRecordRaw[] = [
  {
    path: '/welcome',
    name: 'landing',
    component: () => import('@/pages/LandingPage.vue'),
    meta: { publicLayout: true, titleKey: 'landing.title' },
  },
  {
    path: '/',
    name: 'dashboard',
    component: () => import('@/pages/DashboardPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.dashboard' },
  },
  {
    path: '/day',
    name: 'day',
    component: () => import('@/pages/DayPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.day' },
  },
  {
    path: '/report',
    name: 'report',
    component: () => import('@/pages/ReportPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.report' },
  },
  {
    path: '/guide',
    name: 'guide',
    component: () => import('@/pages/GuidePage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.guide' },
  },
  {
    path: '/security',
    name: 'security',
    component: () => import('@/pages/SecurityPage.vue'),
    meta: { titleKey: 'security.title' },
  },
  {
    path: '/accessibility',
    name: 'accessibility',
    component: () => import('@/pages/AccessibilityPage.vue'),
    meta: { titleKey: 'accessibility.title' },
  },
  {
    path: '/events',
    name: 'events',
    component: () => import('@/pages/EventsPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.events' },
  },
  {
    path: '/devices',
    name: 'devices',
    component: () => import('@/pages/DevicesPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.devices' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('@/pages/SettingsPage.vue'),
    meta: { requiresAuth: true, titleKey: 'nav.settings' },
  },
  {
    path: '/caregiver/accept',
    name: 'caregiver-accept',
    component: () => import('@/pages/CaregiverAcceptPage.vue'),
    meta: { requiresAuth: true, titleKey: 'sharing.acceptTitle' },
  },
  {
    path: '/caregiver/:ownerId',
    name: 'caregiver-view',
    component: () => import('@/pages/CaregiverViewPage.vue'),
    meta: { requiresAuth: true, titleKey: 'sharing.viewTitle' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/LoginPage.vue'),
    meta: { guestOnly: true, titleKey: 'nav.login' },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/pages/RegisterPage.vue'),
    meta: { guestOnly: true, titleKey: 'nav.register' },
  },
  {
    path: '/verify-email',
    name: 'verify-email',
    component: () => import('@/pages/VerifyEmailPage.vue'),
    meta: { titleKey: 'auth.verifyTitle' },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('@/pages/ForgotPasswordPage.vue'),
    meta: { guestOnly: true, titleKey: 'auth.forgotTitle' },
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('@/pages/ResetPasswordPage.vue'),
    meta: { titleKey: 'auth.resetTitle' },
  },
  {
    path: '/privacy',
    name: 'privacy',
    component: () => import('@/pages/PrivacyPage.vue'),
    meta: { titleKey: 'privacy.title' },
  },
  {
    path: '/terms',
    name: 'terms',
    component: () => import('@/pages/TermsPage.vue'),
    meta: { titleKey: 'terms.title' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to) => {
    if (to.hash) {
      return { el: to.hash, top: 88, behavior: 'smooth' };
    }
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (!auth.initialized) {
    await auth.fetchMe();
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'landing', query: { redirect: to.fullPath } };
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'dashboard' };
  }

  return true;
});

router.afterEach((to) => {
  const titleKey = to.meta.titleKey as string | undefined;
  const section = titleKey ? i18n.global.t(titleKey) : '';
  document.title = section ? `${section} · ${APP_NAME}` : APP_NAME;
});
