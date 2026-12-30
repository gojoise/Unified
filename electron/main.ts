import { app, BrowserWindow, Tray, Menu,shell,ipcMain,nativeTheme } from 'electron'
import { fileURLToPath } from 'node:url'
import { addGame,addGames,deleteGame,downloadPendingCovers,extractExeIcon,launchGame,loadLibrary,revealInExplorer,setGameFavorite,type GameSelection } from './libraryManager'
import { chooseEmulator, listEmulators, removeEmulator } from './emulators'
import { handleCoverProtocol, registerCoverScheme } from './covers'
import { loadSettings, saveSettingValue, addSearchLocation, getSettingValue } from './settings'
import { scanLocations, abortScan } from './gameScanner'
import { loadWindowState, trackWindowState, MIN_WINDOW_SIZE } from './windowState'
import { openGameDatabase } from './gameDb/gameDatabase'
import { clearUserData } from './userData'
import { suggestSearchLocations } from './locationSuggestions'
import path from 'node:path'


const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

/** Documentation en ligne, ouverte par F1 et par le menu du tray. */
const WIKI_URL = "https://github.com/gojoise/Unified/wiki"

let win: BrowserWindow | null
// Référence conservée au niveau module : un Tray collecté par le GC disparaît de
// la zone de notification, or « Fermer dans le tray » en dépend pour rouvrir la fenêtre.
let tray: Tray | null = null

// Distingue une vraie sortie d'une fermeture de fenêtre : sans ce drapeau,
// « Minimiser dans le tray » masquerait aussi la fenêtre quand on veut quitter.
let isQuitting = false

/** Sortie franche de l'application, quel que soit le paramètre de tray. */
function quitApp() {
  isQuitting = true
  app.quit()
}

/** Ramène la fenêtre au premier plan, qu'elle soit réduite ou masquée dans le tray. */
function showWindow() {
  if (!win) return
  if (!win.isVisible()) win.show()
  if (win.isMinimized()) win.restore()
  win.focus()
}

/**
 * Applique le paramètre « Comportement au lancement d'un jeu », une fois le jeu
 * démarré : l'utilisateur choisit si le launcher reste affiché ou s'efface.
 */
function applyGameStartBehavior() {
  switch (getSettingValue('gameStartBehavior')) {
    case 'minimize':
      win?.minimize()
      break
    case 'close-to-tray':
      // Simple masquage : l'icône du tray reste le moyen de revenir à la fenêtre.
      win?.hide()
      break
    case 'close':
      quitApp()
      break
    // 'nothing' et valeur absente : la fenêtre ne bouge pas.
  }
}

// Instance unique : l'application masquée dans le tray n'a plus de fenêtre à
// l'écran, relancer le raccourci doit donc ramener celle qui existe déjà plutôt
// que d'ouvrir un second Unified avec sa propre icône de notification.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)
}

registerCoverScheme()

/**
 * Télécharge les covers en attente en arrière-plan, et prévient le renderer
 * qu'il doit recharger la bibliothèque si l'une d'elles est arrivée.
 */
function refreshCovers() {
  downloadPendingCovers()
    .then((changed) => {
      if (changed) win?.webContents.send('library-changed')
    })
    .catch((error) => console.error('refreshCovers error:', error))
}

// Fonds de page des deux thèmes (src/theme.ts) : la fenêtre les reprend pour
// qu'aucun flash d'une autre couleur ne précède le premier rendu de Vue.
const WINDOW_BACKGROUND = { dark: '#141b2d', light: '#f4f5f8' }

/**
 * Aligne la barre de titre native et les menus du système sur le thème choisi
 * dans l'appli plutôt que sur celui de Windows. Un réglage absent vaut le
 * défaut du renderer : sombre.
 */
function applyNativeTheme(): 'dark' | 'light' {
  const theme = getSettingValue('enableDarkTheme') === false ? 'light' : 'dark'
  nativeTheme.themeSource = theme
  win?.setBackgroundColor(WINDOW_BACKGROUND[theme])
  return theme
}

// Argument posé par l'inscription au démarrage de Windows : Unified démarre
// alors dans le tray, sans ouvrir sa fenêtre au milieu de l'écran.
const HIDDEN_ARG = '--hidden'
const startHidden = process.argv.includes(HIDDEN_ARG)

/**
 * Inscrit ou retire Unified du démarrage de Windows (clé Run de l'utilisateur,
 * sans droits administrateur), selon le réglage. Appelée à chaque lancement,
 * ce qui resynchronise le registre si settings.json a changé entre-temps.
 *
 * Ignorée en `npm run dev` : c'est l'electron.exe du projet qui serait inscrit.
 */
function applyLaunchAtBoot() {
  if (!app.isPackaged) return
  app.setLoginItemSettings({
    openAtLogin: getSettingValue('launchAtWindowsBoot') === true,
    // Nom fixe plutôt que l'AppUserModelId par défaut : build/installer.nsh
    // doit connaître la valeur exacte à supprimer à la désinstallation.
    name: 'Unified',
    args: [HIDDEN_ARG],
  })
}

function createWindow() {
  const theme = applyNativeTheme()
  applyLaunchAtBoot()

  // Géométrie de la session précédente, ou 1280x720 (16/9) au premier lancement.
  const windowState = loadWindowState()

  win = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    minWidth: MIN_WINDOW_SIZE.width,
    minHeight: MIN_WINDOW_SIZE.height,
    // La fenêtre n'est affichée qu'une fois le rendu prêt : évite le flash blanc
    // et le saut visuel quand on restaure l'état maximisé.
    show: false,
    backgroundColor: WINDOW_BACKGROUND[theme],
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
       nodeIntegration: false,
       contextIsolation: true,
    },
  })

  // Sous Windows, maximize() rend la fenêtre visible : lancée avec Windows,
  // elle n'est maximisée qu'au moment où l'utilisateur l'ouvre depuis le tray.
  if (windowState.maximized) {
    if (startHidden) win.once('show', () => win?.maximize())
    else win.maximize()
  }
  win.once('ready-to-show', () => {
    if (!startHidden) win?.show()
    scheduleAutoScan()
    // Covers restées en attente à la session précédente (réseau absent).
    refreshCovers()
  })
  trackWindowState(win)
  registerWindowShortcuts(win)

  // « Minimiser dans le tray au lieu de fermer » : le bouton X masque la fenêtre
  // au lieu de terminer l'application. Les sorties explicites (menu du tray,
  // Ctrl+Q, comportement « Fermer l'application ») passent par quitApp et ne
  // sont donc pas interceptées.
  win.on('close', (event) => {
    if (isQuitting || !getSettingValue('minimizeToTray')) return
    event.preventDefault()
    win?.hide()
  })

  // Liens externes du renderer (target="_blank") : ouverts dans le navigateur
  // par défaut, jamais dans une nouvelle fenêtre Electron sans pont preload.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }

  win.removeMenu();
}

/**
 * Icône du tray : celle de l'exécutable, extraite à la taille native du tray.
 * Une image réduite depuis un grand PNG sort floue en 16 px ; l'icône de l'exe
 * est un .ico multi-tailles, et elle suivra build/icon.ico le jour où il
 * existera, sans toucher à ce code.
 */
async function createTray() {
  const icon = await app.getFileIcon(process.execPath, { size: 'small' })
  tray = new Tray(icon);
  tray.setToolTip("Unified");
  const trayMenu = Menu.buildFromTemplate([
    {
      label: "Ouvrir Unified",
      click: showWindow,
    },
    {
      label: "Ouvrir le wiki",
      click: () => {
        shell.openExternal(WIKI_URL); // Ouvre l'url dans le navigateur par défaut
      },
    },
    {
      label: "Quitter",
      click: quitApp,
    },
  ]);
  tray.setContextMenu(trayMenu);
  // Clic simple sur l'icône : raccourci attendu pour ressortir du tray.
  tray.on('click', showWindow);
}

/**
 * Raccourcis de l'application :
 *   Ctrl+I  — DevTools (mode dev uniquement)
 *   F1      — Wiki GitHub
 *   Ctrl+Q  — Quitter
 *
 * Volontairement locaux à la fenêtre plutôt que globaux (globalShortcut) : un
 * raccourci global est capté par Unified même quand il n'a pas le focus, ce qui
 * confisquerait F1 à toutes les autres applications et couperait Ctrl+Q dans le
 * jeu qu'on vient de lancer. Ici, rien n'est intercepté hors du launcher.
 *
 * La fenêtre n'ayant pas de menu (win.removeMenu), on écoute les frappes du
 * renderer plutôt que de passer par des accélérateurs de menu.
 */
function registerWindowShortcuts(window: BrowserWindow) {
  window.webContents.on('before-input-event', (event, input) => {
    // Touche maintenue : seul le premier appui compte, sinon F1 ouvrirait un
    // onglet du wiki par répétition.
    if (input.type !== 'keyDown' || input.isAutoRepeat) return

    // meta couvre Cmd sur macOS, comme le faisait « CommandOrControl ».
    // Combinaisons exactes : Ctrl+Maj+Q ou Ctrl+Alt+I ne déclenchent rien.
    const modifier = (input.control || input.meta) && !input.alt && !input.shift
    const noModifier = !input.control && !input.meta && !input.alt && !input.shift
    // input.key suit la disposition du clavier (Ctrl+Q reste Ctrl+Q en AZERTY,
    // ce que input.code ne ferait pas) ; la minuscule neutralise Verr. Maj.
    const key = input.key.toLowerCase()

    // Outils de développement réservés au mode dev : la version installée ne
    // les ouvre pas.
    if (modifier && key === 'i' && !app.isPackaged) {
      window.webContents.openDevTools()
    } else if (noModifier && key === 'f1') {
      shell.openExternal(WIKI_URL)
    } else if (modifier && key === 'q') {
      quitApp()
    } else {
      // Frappe ordinaire : elle doit continuer sa route jusqu'au renderer.
      return
    }

    event.preventDefault()
  })
}

// Sortie déclenchée ailleurs (fermeture de session Windows, app.quit() d'Electron) :
// la fenêtre doit se fermer pour de bon, pas retomber dans le tray.
app.on('before-quit', () => {
  isQuitting = true
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

// Base IGDB : livrée dans resources/ par electron-builder, lue dans data/ en
// développement (générée par `npm run syncDB`).
openGameDatabase(
  app.isPackaged
    ? path.join(process.resourcesPath, 'games.db')
    : path.join(process.env.APP_ROOT, 'data', 'games.db')
)

app.whenReady().then(() => {
  handleCoverProtocol()
  createWindow()
  createTray()
})

/** Délai avant le scan de démarrage : la bibliothèque doit s'afficher en premier. */
const AUTO_SCAN_DELAY = 2000

/**
 * Scan silencieux au démarrage, si le paramètre autoScan est actif.
 * Aucun dialogue n'est ouvert d'office : le renderer reçoit les candidats et
 * se contente d'une notification cliquable s'il y a des nouveautés.
 */
function scheduleAutoScan() {
  if (!getSettingValue('autoScan')) return
  const locations = (getSettingValue('searchLocations') as string[]) ?? []
  if (locations.length === 0) return

  setTimeout(async () => {
    try {
      const candidates = await scanLocations(undefined, (progress) => {
        win?.webContents.send('scan-progress', progress)
      })
      if (candidates.length > 0) win?.webContents.send('auto-scan-result', candidates)
    } catch (error) {
      console.error('scheduleAutoScan error:', error)
    }
  }, AUTO_SCAN_DELAY)
}

// --- Handlers IPC : Library ---
ipcMain.handle('add-game', async () => {
  const result = await addGame();
  if (result === 'added') refreshCovers();
  return result;
});
ipcMain.handle('load-library', () => {
  return loadLibrary();
});
ipcMain.handle('launch-game', (_event, path: string) => {
  return launchGame(path);
});
ipcMain.handle('delete-game', (_event, path: string) => {
  return deleteGame(path);
})
ipcMain.handle('set-game-favorite', (_event, path: string, favorite: boolean) => {
  return setGameFavorite(path, favorite);
})
/** Applique le comportement configuré après qu'un jeu a été lancé. */
ipcMain.handle('apply-game-start-behavior', () => {
  applyGameStartBehavior();
})

// --- Handlers IPC : Scan ---
ipcMain.handle('scan-locations', (event, locations?: string[]) => {
  return scanLocations(locations, (progress) => event.sender.send('scan-progress', progress));
});
ipcMain.handle('abort-scan', () => {
  abortScan();
});
ipcMain.handle('add-games', async (_event, selections: GameSelection[]) => {
  const added = await addGames(selections);
  refreshCovers();
  return added;
});
/** Le renderer signale le retour du réseau : les covers en attente sont retentées. */
ipcMain.handle('retry-pending-covers', () => {
  refreshCovers();
});
ipcMain.handle('extract-exe-icon', (_event, exePath: string) => {
  return extractExeIcon(exePath);
});
ipcMain.handle('reveal-in-explorer', (_event, target: string) => {
  revealInExplorer(target);
});
/**
 * Ouvre les licences (Unified et composants tiers) dans l'éditeur de texte du
 * système. Généré par le build Vite : en `npm run dev`, il n'existe qu'après un
 * premier `npm run build`. Retourne le message d'erreur, vide si tout va bien.
 */
ipcMain.handle('open-licenses', () => {
  const file = app.isPackaged
    ? path.join(process.resourcesPath, 'LICENSES.txt')
    : path.join(RENDERER_DIST, 'LICENSES.txt')
  return shell.openPath(file);
});
// --- Handlers IPC : Settings ---
ipcMain.handle('load-settings', () => {
  return loadSettings();
});
ipcMain.handle('save-setting-value', (_event, code: string, value: any) => {
  saveSettingValue(code, value);
  if (code === 'enableDarkTheme') applyNativeTheme();
  if (code === 'launchAtWindowsBoot') applyLaunchAtBoot();
});
ipcMain.handle('add-search-location', async () => {
  return await addSearchLocation();
});
ipcMain.handle('suggest-search-locations', () => {
  return suggestSearchLocations();
});
ipcMain.handle('get-setting-value', (_event, code: string) => {
  return getSettingValue(code);
});
// --- Handlers IPC : Émulateurs ---
ipcMain.handle('list-emulators', () => {
  return listEmulators();
});
ipcMain.handle('choose-emulator', (_event, platform: string) => {
  return chooseEmulator(platform);
});
ipcMain.handle('remove-emulator', (_event, platform: string) => {
  removeEmulator(platform);
});
ipcMain.handle('clear-user-data', () => {
  clearUserData(win);
  // Les paramètres sont revenus à leurs défauts, mais ce qu'ils avaient réglé
  // hors des fichiers (registre, barre de titre) doit suivre.
  applyLaunchAtBoot();
  applyNativeTheme();
});