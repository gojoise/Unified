import { ref, computed, onMounted } from 'vue';
import { useLibrary, coverSrc } from '../services/library.service';
import { useEmulators } from '../services/emulators.service';
import { useFavorites } from '../services/favorites.service';
import { useScan } from '../services/scan.service';
import { revealInExplorer } from '../services/shell.service';
import {
  addLocation,
  toggleDarkTheme,
  useSettingsStore,
} from '../services/settings.service';

/** Entrée du menu contextuel d'une carte de jeu. */
interface GameOption {
  title: string;
  icon: string;
  /** Couleur Vuetify — réservée aux actions destructrices. */
  color?: string;
  action: (path: string) => void;
}

export default {
  setup() {
    const { sortedLibrary, loading, loaded, load, add, launch, remove } =
      useLibrary();
    const { isFavorite, toggle: toggleFavorite } = useFavorites();
    const { runScan } = useScan();
    const { load: loadEmulators, consoleOf } = useEmulators();
    const settings = useSettingsStore();

    onMounted(() => {
      load();
      loadEmulators();
    });

    /**
     * Recherche semi-automatique. Sans emplacement configuré, on en fait choisir
     * un tout de suite plutôt que de renvoyer l'utilisateur vers les paramètres :
     * la vignette ne doit jamais être une impasse.
     */
    const onScanGames = async () => {
      if (settings.searchLocations.length === 0) {
        const chosen = await addLocation();
        if (!chosen) return;
        return runScan([chosen]);
      }
      return runScan();
    };

    const deleteDialog = ref({
      visible: false,
      pendingPath: null as string | null,
    });

    const onDeleteRequest = (path: string) => {
      if (settings.confirmBeforeDelete) {
        deleteDialog.value = { visible: true, pendingPath: path };
      } else {
        remove(path);
      }
    };

    const onDeleteConfirm = () => {
      if (deleteDialog.value.pendingPath)
        remove(deleteDialog.value.pendingPath);
      deleteDialog.value = { visible: false, pendingPath: null };
    };

    const onDeleteCancel = () => {
      deleteDialog.value = { visible: false, pendingPath: null };
    };

    // Même action que le menu du dialogue de détection : l'ordre est identique,
    // action neutre en tête et action destructrice en dernier.
    const options = ref<GameOption[]>([
      {
        title: 'Voir le dossier',
        icon: 'mdi-folder-open-outline',
        action: (path: string) => revealInExplorer(path),
      },
      {
        title: 'Supprimer',
        icon: 'mdi-delete-outline',
        color: 'error',
        action: (path: string) => onDeleteRequest(path),
      },
    ]);

    /**
     * Fond d'une vignette sans cover : teinte dérivée du titre, stable d'une
     * session à l'autre et différente d'un jeu à son voisin.
     */
    const fallbackStyle = (game: { title: string }) => {
      let hash = 0;
      for (const char of game.title) {
        hash = (hash * 31 + char.charCodeAt(0)) | 0;
      }
      const hue = Math.abs(hash) % 360;
      return {
        background: `linear-gradient(160deg, hsl(${hue}, 45%, 42%), hsl(${hue}, 45%, 22%))`,
      };
    };

    /** Cover connue d'IGDB mais pas encore téléchargée (réseau absent, ajout récent). */
    const isCoverPending = (game: {
      coverUrls?: string[];
      coverFile?: string;
    }) => !game.coverFile && (game.coverUrls?.length ?? 0) > 0;

    // Jeu dont le menu ⋮ est ouvert. Le menu est téléporté hors de la carte :
    // sans ça, les actions se replieraient dès que la souris entre dans le
    // menu, emportant l'ancre du menu avec elles.
    const menuFor = ref<string | null>(null);

    /** Actions de la carte dépliées en permanence plutôt qu'au seul survol. */
    const areActionsPinned = (game: { path: string }): boolean =>
      menuFor.value === game.path || loading.value.get(game.path) === true;

    // Filtre de la barre d'en-tête : insensible à la casse et aux accents, pour
    // que « pokemon » trouve « Pokémon ».
    const search = ref('');
    const normalize = (text: string) =>
      text
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();

    const filteredLibrary = computed(() => {
      const query = normalize(search.value.trim());
      if (!query) return sortedLibrary.value;
      return sortedLibrary.value.filter((game) =>
        normalize(game.title).includes(query)
      );
    });

    return {
      settings,
      onToggleTheme: toggleDarkTheme,
      library: sortedLibrary,
      filteredLibrary,
      loaded,
      search,
      loadingGames: loading,
      coverSrc,
      isCoverPending,
      areActionsPinned,
      menuFor,
      fallbackStyle,
      options,
      deleteDialog,
      isFavorite,
      onToggleFavorite: toggleFavorite,
      onAddGame: add,
      onScanGames,
      consoleOf,
      onLaunchGame: launch,
      onDeleteConfirm,
      onDeleteCancel,
    };
  },
};
