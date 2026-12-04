import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { authApi, type LoginPayload, type PublicUser, type RegisterPayload } from '@/api/auth';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<PublicUser | null>(null);
  const initialized = ref(false);

  const isAuthenticated = computed(() => user.value !== null);
  const isEmailVerified = computed(() => Boolean(user.value?.emailVerified));
  const isCaregiver = computed(() => user.value?.role === 'caregiver');

  async function fetchMe(): Promise<void> {
    try {
      const { user: me } = await authApi.me();
      user.value = me;
    } catch {
      // API momentaneamente non raggiungibile: trattiamo l'utente come non
      // autenticato, cosi' il guard del router reindirizza al login invece di
      // abortire la navigazione (che lascerebbe topbar + pagina vuota).
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  async function login(payload: LoginPayload): Promise<void> {
    const { user: me } = await authApi.login(payload);
    user.value = me;
  }

  async function register(payload: RegisterPayload): Promise<void> {
    await authApi.register(payload);
  }

  async function registerCaregiver(
    payload: Parameters<typeof authApi.registerCaregiver>[0],
  ): Promise<void> {
    const { user: me } = await authApi.registerCaregiver(payload);
    user.value = me;
    initialized.value = true;
  }

  async function logout(): Promise<void> {
    try {
      await authApi.logout();
    } finally {
      user.value = null;
    }
  }

  async function deleteAccount(password: string): Promise<void> {
    await authApi.deleteAccount(password);
    user.value = null;
  }

  return {
    user,
    initialized,
    isAuthenticated,
    isEmailVerified,
    isCaregiver,
    fetchMe,
    login,
    register,
    registerCaregiver,
    logout,
    deleteAccount,
  };
});
