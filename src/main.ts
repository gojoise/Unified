import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import 'vuetify/styles';
import { createVuetify } from 'vuetify';
import * as components from 'vuetify/components';
import * as directives from 'vuetify/directives';
import '@mdi/font/css/materialdesignicons.css'; // Ensure you are using css-loader
import './assets/app.css';
import { darkTheme, lightTheme } from './theme';

import { initSettings, useSettingsStore } from './services/settings.service';
import { startCoverSync } from './services/library.service';

// Components
import Library from './components/library.vue';
import Settings from './components/settings.vue';
import Unified from './components/unified.vue';
import Welcome from './components/welcome.vue';

// Configure Vue Router
// Historique par hash : en production la page est chargée en file://, où
// createWebHistory lirait le chemin du fichier (/C:/.../index.html) comme route
// et n'afficherait rien.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'Library',
      component: Library,
    },
    {
      path: '/settings',
      name: 'Settings',
      component: Settings,
    },
    {
      path: '/welcome',
      name: 'Welcome',
      component: Welcome,
    },
  ],
});

// Premier lancement : toute navigation mène au wizard tant qu'il n'a été ni
// validé ni reporté. La garde couvre aussi la route initiale.
router.beforeEach((to) => {
  if (!useSettingsStore().setupWizardSeen && to.name !== 'Welcome') {
    return { name: 'Welcome' };
  }
});

const vuetify = createVuetify({
  components,
  directives,
  icons: {
    defaultSet: 'mdi',
  },
  // Thème actif piloté par le réglage « Thème sombre » (voir unified.vue).
  theme: {
    defaultTheme: 'dark',
    themes: { dark: darkTheme, light: lightTheme },
  },
});

const app = createApp(Unified);

app.use(vuetify);

// Le routeur n'est installé qu'une fois les paramètres chargés : son
// installation déclenche la navigation initiale, dont la garde lit le store.
initSettings().then(() => {
  app.use(router);
  app.mount('#app');
  startCoverSync();
});
