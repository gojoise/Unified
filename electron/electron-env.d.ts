/// <reference types="vite-plugin-electron/electron-env" />

declare namespace NodeJS {
  interface ProcessEnv {
    /**
     * The built directory structure
     *
     * ```tree
     * ├─┬─┬ dist
     * │ │ └── index.html
     * │ │
     * │ ├─┬ dist-electron
     * │ │ ├── main.js
     * │ │ └── preload.js
     * │
     * ```
     */
    APP_ROOT: string
    /** /dist/ or /public/ */
    VITE_PUBLIC: string
  }
}

// Used in Renderer process, expose in `preload.ts`
interface Window {
  ipcRenderer: IpcRendererWithCustomMethods;
}

interface IpcRendererWithCustomMethods extends import('electron').IpcRenderer {
  /** Ajout manuel : 'canceled' quand le dialogue est fermé sans choix. */
  addGame: () => Promise<'added' | 'duplicate' | 'canceled'>;
  deleteGame: (path: string) => Promise<any>;
  loadLibrary: () => Promise<any[]>;
  /** Émulateur non configuré ou disparu : le jeu n'est pas lancé, sans que ce soit une erreur. */
  launchGame: (path: string) => Promise<import('./libraryManager').LaunchResult>;
  setGameFavorite: (path: string, favorite: boolean) => Promise<void>;
  applyGameStartBehavior: () => Promise<void>;
  retryPendingCovers: () => Promise<void>;
  onLibraryChanged: (callback: () => void) => () => void;
  addGames: (selections: import('./libraryManager').GameSelection[]) => Promise<number>;
  scanLocations: (locations?: string[]) => Promise<import('./gameScanner').ScanCandidate[]>;
  abortScan: () => Promise<void>;
  extractExeIcon: (exePath: string) => Promise<string>;
  revealInExplorer: (target: string) => Promise<void>;
  /** Message d'erreur de shell.openPath, vide en cas de succès. */
  openLicenses: () => Promise<string>;
  onScanProgress: (callback: (progress: import('./gameScanner').ScanProgress) => void) => () => void;
  onAutoScanResult: (callback: (candidates: import('./gameScanner').ScanCandidate[]) => void) => () => void;
  loadSettings: () => Promise<any[]>;
  saveSettingValue: (code: string, value: any) => Promise<void>;
  addSearchLocation: () => Promise<string | null>;
  getSettingValue: (code: string) => Promise<any>;
  suggestSearchLocations: () => Promise<string[]>;
  listEmulators: () => Promise<import('./emulators').EmulatorSlot[]>;
  /** Faux quand le dialogue est fermé sans choix. */
  chooseEmulator: (platform: string) => Promise<boolean>;
  removeEmulator: (platform: string) => Promise<void>;
  clearUserData: () => Promise<void>;
}
