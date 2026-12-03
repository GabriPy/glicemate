import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { i18n, currentLocale } from './i18n';
import { initTheme } from './composables/useTheme';
import { ensureCsrf } from './lib/api';
import './style.css';

initTheme();
document.documentElement.setAttribute('lang', currentLocale());

const app = createApp(App);

app.use(createPinia());
app.use(i18n);
app.use(router);

// Recupera il cookie CSRF prima di montare, cosi' le prime richieste
// "mutanti" (login/registrazione) hanno gia' il token.
void ensureCsrf().finally(() => {
  app.mount('#app');
});
