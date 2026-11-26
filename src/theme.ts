import type { ThemeDefinition } from 'vuetify';

// Palette de l'appli. Le fond de page (`background`) est repris tel quel par la
// fenêtre Electron (WINDOW_BACKGROUND dans electron/main.ts) : changer l'un
// sans l'autre ferait réapparaître un flash au démarrage.

export const darkTheme: ThemeDefinition = {
  dark: true,
  colors: {
    // Bleu nuit plutôt que noir : plus doux à l'œil sur une longue session.
    background: '#141b2d',
    surface: '#1c2538',
    'surface-bright': '#273149',
    'surface-variant': '#2c3752',
    'on-surface-variant': '#c9cedb',
    primary: '#7c8cff',
    secondary: '#5eead4',
    error: '#ff5c7a',
    info: '#60a5fa',
    success: '#4ade80',
    warning: '#fbbf24',
  },
};

export const lightTheme: ThemeDefinition = {
  dark: false,
  colors: {
    background: '#f4f5f8',
    surface: '#ffffff',
    'surface-bright': '#ffffff',
    'surface-variant': '#e4e6ee',
    'on-surface-variant': '#3b4152',
    primary: '#4f5bd5',
    secondary: '#0d9488',
    error: '#d92d4f',
    info: '#2563eb',
    success: '#16a34a',
    warning: '#d97706',
  },
};
