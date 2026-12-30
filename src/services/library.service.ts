import { ref, computed } from 'vue';
import { useNotification } from './notification.service';
import { applyGameStartBehavior } from './shell.service';
import { compareByFavorite } from './favorites.service';

// Wrappers renderer autour des méthodes IPC exposées par electron/preload.ts.
// Ces fonctions sont de simples relais vers window.ipcRenderer ; la logique métier
// réside dans le main process (electron/libraryManager.ts).

export async function loadLibrary(): Promise<any[]> {
  return window.ipcRenderer.loadLibrary();
}
export async function addGame(): Promise<'added' | 'duplicate' | 'canceled'> {
  return window.ipcRenderer.addGame();
}
export async function launchGame(
  path: string
): ReturnType<typeof window.ipcRenderer.launchGame> {
  return window.ipcRenderer.launchGame(path);
}
export async function deleteGame(path: string): Promise<void> {
  return window.ipcRenderer.deleteGame(path);
}

/** Adresse de la cover en cache (protocole servi par electron/covers.ts), ou null si le jeu n'en a pas — ou pas encore. */
export function coverSrc(game: { coverFile?: string }): string | null {
  return game.coverFile ? `unified-cover://local/${game.coverFile}` : null;
}

/**
 * Les covers se téléchargent en arrière-plan, après l'ajout : le main signale
 * leur arrivée et la bibliothèque est rechargée. Le retour du réseau relance
 * celles restées en attente. Appelée une fois, au démarrage du renderer.
 */
export function startCoverSync(): void {
  const { load } = useLibrary();
  // Sans valeur de retour : le pont preload ne sait pas cloner celle de load().
  window.ipcRenderer.onLibraryChanged(() => {
    void load();
  });
  window.addEventListener('online', () =>
    window.ipcRenderer.retryPendingCovers()
  );
}

// Singleton au niveau du module : la grille et le dialogue de détection
// semi-automatique partagent la même liste, donc un ajout par scan rafraîchit
// la bibliothèque sans que les deux composants aient à se connaître.
const library = ref<any[]>([]);
const loading = ref(new Map<string, boolean>());
// Premier chargement terminé : distingue une bibliothèque vide d'une
// bibliothèque pas encore lue, pour ne pas afficher l'écran d'accueil un instant
// au démarrage.
const loaded = ref(false);

/**
 * Composable gérant la bibliothèque de jeux côté renderer.
 *
 * État réactif :
 * - `library`  — liste des jeux chargés depuis le JSON persistant
 * - `loading`  — Map<chemin, booléen> indiquant les jeux en cours de lancement
 *               (délai minimum de 2 s pour laisser l'animation visible)
 * - `loaded`   — vrai une fois la bibliothèque lue au moins une fois
 *
 * Actions : `load`, `add`, `launch`, `remove`
 */
export function useLibrary() {
  const { notifySuccess, notifyInfo, notifyError, notifyWarning } =
    useNotification();

  const load = async () => {
    try {
      const result = await loadLibrary();
      library.value = result || [];
      return library.value;
    } catch (error) {
      notifyWarning('Impossible de charger la bibliothèque');
      return [];
    } finally {
      loaded.value = true;
    }
  };

  const add = async () => {
    try {
      const result = await addGame();
      // Dialogue fermé sans choix : rien ne s'est passé, rien à annoncer.
      if (result === 'canceled') return;
      if (result === 'duplicate') {
        notifyInfo('Ce jeu est déjà dans la bibliothèque');
        return;
      }
      await load();
      notifySuccess('Jeu ajouté à la bibliothèque');
    } catch (error) {
      notifyError("Impossible d'ajouter le jeu");
    }
  };

  const launch = async (path: string) => {
    loading.value.set(path, true);
    // Délai minimum pour que l'animation de chargement reste visible
    const minDelay = new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      const result = await launchGame(path);
      if (result.status !== 'launched') {
        notifyError(
          result.status === 'emulator-unset'
            ? `Émulateur non configuré pour ${result.console}`
            : `L'émulateur ${result.console} est introuvable`
        );
        return;
      }
      await minDelay;
      // Après l'animation seulement : la fenêtre ne s'efface pas avant que le
      // lancement soit confirmé, et l'échec laisse le launcher visible.
      await applyGameStartBehavior();
    } catch (error) {
      notifyError('Impossible de lancer le jeu');
    } finally {
      loading.value.set(path, false);
    }
  };

  const remove = async (path: string) => {
    try {
      await deleteGame(path);
      await load();
    } catch (error) {
      notifyError('Impossible de supprimer le jeu');
    }
  };

  // Favoris en tête, puis ordre alphabétique à l'intérieur de chaque groupe.
  const sortedLibrary = computed(() =>
    [...library.value].sort(
      (a, b) =>
        compareByFavorite(a, b) ||
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })
    )
  );

  return {
    library,
    sortedLibrary,
    loading,
    loaded,
    load,
    add,
    launch,
    remove,
  };
}
