export type GameStartBehavior =
  | 'nothing'
  | 'minimize'
  | 'close-to-tray'
  | 'close';

export interface AppSettings {
  enableNotifications: boolean;
  enableAutoUpdate: boolean;
  launchAtWindowsBoot: boolean;
  enableDarkTheme: boolean;
  searchLocations: string[];
  ignoredPaths: string[];
  dismissedPaths: string[];
  confirmBeforeDelete: boolean;
  autoScan: boolean;
  minimizeToTray: boolean;
  gameStartBehavior: GameStartBehavior;
  /** Le wizard du premier lancement a été validé ou reporté. */
  setupWizardSeen: boolean;
}

/** Format de persistance d'un paramètre dans settings.json */
export interface SettingRecord {
  code: string;
  label: string;
  value: unknown;
}

export const SETTINGS_LABELS: Record<keyof AppSettings, string> = {
  enableNotifications: 'Notifications',
  enableAutoUpdate: 'Mises à jour automatiques',
  launchAtWindowsBoot: 'Lancement au démarrage de Windows',
  enableDarkTheme: 'Thème sombre',
  searchLocations: 'Emplacements de recherche',
  ignoredPaths: 'Dossiers exclus de la recherche',
  dismissedPaths: 'Jeux écartés lors des recherches',
  confirmBeforeDelete: 'Confirmation avant suppression',
  autoScan: 'Scan automatique',
  minimizeToTray: 'Minimiser dans le tray',
  gameStartBehavior: "Comportement au lancement d'un jeu",
  setupWizardSeen: 'Wizard du premier lancement',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  enableNotifications: true,
  enableAutoUpdate: false,
  launchAtWindowsBoot: false,
  enableDarkTheme: true,
  searchLocations: [],
  ignoredPaths: [],
  dismissedPaths: [],
  confirmBeforeDelete: false,
  autoScan: false,
  minimizeToTray: false,
  gameStartBehavior: 'nothing',
  // true : seul un settings.json neuf l'écrit à false (electron/settings.ts),
  // une installation antérieure au wizard n'a pas la clé et ne le voit pas.
  setupWizardSeen: true,
};
