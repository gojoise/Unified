import fs from 'node:fs'
import path from 'node:path'
import { app, type BrowserWindow } from 'electron'
import { resetWindowGeometry } from './windowState'

/**
 * Ce qu'Unified écrit dans userData. Les dossiers de Chromium qui y cohabitent
 * (Cache, Local Storage...) ne contiennent rien de l'utilisateur et restent en
 * place. Toute nouvelle donnée persistée doit être ajoutée ici.
 */
const USER_DATA_ENTRIES = [
  'user-library.json',
  'settings.json',
  'window-state.json',
  // Cache des covers téléchargées.
  'covers',
]

/**
 * Efface les données utilisateur et remet l'application dans l'état d'une
 * première installation, sans la redémarrer : en `npm run dev`, le plugin Vite
 * arrête le serveur de développement avec Electron, et une app relancée
 * s'ouvrirait sur une page vide. Le main process relit ses fichiers à chaque
 * appel, il n'a donc rien en mémoire à réinitialiser ; seuls la fenêtre et la
 * page sont remises à zéro.
 *
 * Une suppression qui échoue (fichier verrouillé) interrompt l'opération, et
 * l'erreur remonte jusqu'à l'interface.
 */
export function clearUserData(win: BrowserWindow | null): void {
  const userDataPath = app.getPath('userData')
  for (const entry of USER_DATA_ENTRIES) {
    fs.rmSync(path.join(userDataPath, entry), { recursive: true, force: true })
  }

  if (!win) return
  resetWindowGeometry(win)
  // Le renderer repart de zéro : bibliothèque vide, paramètres par défaut.
  win.webContents.reload()
}
