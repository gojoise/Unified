import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import 'vuetify/styles';
import { createVuetify } from 'vuetify';
import * as components from 'vuetify/components';
import * as directives from 'vuetify/directives';
import '@mdi/font/css/materialdesignicons.css'; // Ensure you are using css-loader
import './assets/app.css';
import { darkTheme, lightTheme } from './theme';

import { initSettings } from './services/settings.service';
import { startCoverSync } from './services/library.service';

// Components
import Library from './components/library.vue';
import Settings from './components/settings.vue';
import Unified from './components/unified.vue';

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
  ],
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
app.use(router);

initSettings().then(() => {
  app.mount('#app');
  startCoverSync();
});
