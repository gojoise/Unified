import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'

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
 * Efface les données utilisateur puis redémarre l'application. Le redémarrage
 * évite de remettre à zéro un à un les états en mémoire (bibliothèque,
 * paramètres, géométrie de la fenêtre) : tout repart des valeurs par défaut.
 *
 * Une suppression qui échoue (fichier verrouillé) interrompt l'opération avant
 * le redémarrage, et l'erreur remonte jusqu'à l'interface.
 */
export function clearUserDataAndRelaunch(): void {
  const userDataPath = app.getPath('userData')
  for (const entry of USER_DATA_ENTRIES) {
    fs.rmSync(path.join(userDataPath, entry), { recursive: true, force: true })
  }

  app.relaunch()
  // exit plutôt que quit : il ne déclenche pas l'événement close de la fenêtre,
  // sur lequel windowState.ts réécrirait aussitôt window-state.json.
  app.exit(0)
}
