<template>
  <div class="library">
    <!-- Barre d'en-tête collée en haut pendant le défilement. Une v-toolbar et
         non une v-app-bar : cette dernière s'inscrit dans le layout de v-app,
         alors qu'elle n'existe que sur cette route. -->
    <v-toolbar class="library-toolbar" color="background" flat>
      <v-toolbar-title class="library-heading">
        Bibliothèque
        <v-chip
          v-if="library.length > 0"
          class="ml-2"
          size="small"
          variant="tonal"
        >
          {{ library.length }}
        </v-chip>
      </v-toolbar-title>

      <v-text-field
        v-if="library.length > 0"
        v-model="search"
        class="library-search"
        placeholder="Rechercher dans la bibliothèque"
        prepend-inner-icon="mdi-magnify"
        variant="solo-filled"
        density="compact"
        rounded="pill"
        flat
        clearable
        single-line
        hide-details
      ></v-text-field>
      <v-spacer v-else></v-spacer>

      <v-menu location="bottom end">
        <template v-slot:activator="{ props }">
          <v-btn
            class="ml-4"
            color="primary"
            variant="flat"
            rounded="pill"
            prepend-icon="mdi-plus"
            append-icon="mdi-menu-down"
            v-bind="props"
          >
            Ajouter
          </v-btn>
        </template>
        <v-list class="menu-list" density="compact">
          <v-list-item
            title="Rechercher des jeux"
            subtitle="Parcourt les emplacements configurés"
            prepend-icon="mdi-folder-search-outline"
            @click="onScanGames"
          ></v-list-item>
          <v-list-item
            title="Ajouter manuellement"
            subtitle="Choisir un exécutable ou une ROM"
            prepend-icon="mdi-file-plus-outline"
            @click="onAddGame"
          ></v-list-item>
        </v-list>
      </v-menu>

      <!-- Bascule rapide du thème, comme sur le site de Vuetify : l'icône
           montre le thème vers lequel on bascule. -->
      <v-btn
        class="ml-2"
        icon
        :aria-label="
          settings.enableDarkTheme
            ? 'Passer au thème clair'
            : 'Passer au thème sombre'
        "
        @click="onToggleTheme"
      >
        <v-icon>{{
          settings.enableDarkTheme ? 'mdi-weather-sunny' : 'mdi-weather-night'
        }}</v-icon>
        <v-tooltip
          activator="parent"
          location="bottom"
          :text="
            settings.enableDarkTheme
              ? 'Passer au thème clair'
              : 'Passer au thème sombre'
          "
        ></v-tooltip>
      </v-btn>

      <v-btn class="mr-2" icon to="/settings" aria-label="Paramètres">
        <v-icon>mdi-cog-outline</v-icon>
        <v-tooltip
          activator="parent"
          location="bottom"
          text="Paramètres"
        ></v-tooltip>
      </v-btn>
    </v-toolbar>

    <!-- Bibliothèque vide : les deux moyens de la remplir, mis en avant. -->
    <v-empty-state
      v-if="loaded && library.length === 0"
      icon="mdi-gamepad-variant-outline"
      headline="Aucun jeu pour l'instant"
      text="Lancez une recherche dans vos dossiers de jeux, ou ajoutez un exécutable ou une ROM à la main."
    >
      <template #actions>
        <v-btn
          color="primary"
          variant="flat"
          rounded="pill"
          prepend-icon="mdi-folder-search-outline"
          @click="onScanGames"
        >
          Rechercher des jeux
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          rounded="pill"
          prepend-icon="mdi-file-plus-outline"
          @click="onAddGame"
        >
          Ajouter manuellement
        </v-btn>
      </template>
    </v-empty-state>

    <v-empty-state
      v-else-if="library.length > 0 && filteredLibrary.length === 0"
      icon="mdi-magnify-close"
      :headline="`Aucun jeu ne correspond à « ${search.trim()} »`"
    >
      <template #actions>
        <v-btn variant="tonal" rounded="pill" @click="search = ''">
          Effacer la recherche
        </v-btn>
      </template>
    </v-empty-state>

    <!-- Grille des jeux : autant de colonnes que la largeur le permet, qui
         s'élargissent pour occuper toute la ligne. -->
    <div v-else class="game-grid">
      <!-- Double-clic ou Entrée sur la vignette : lancement direct, comme
           dans les autres lanceurs. Un simple clic ne lance rien, pour
           qu'un clic de passage ne démarre pas un jeu par erreur. -->
      <v-card
        v-for="game in filteredLibrary"
        :key="game.path"
        class="game-card"
        tabindex="0"
        :aria-label="game.title"
        @dblclick="onLaunchGame(game.path)"
        @keydown.enter.self="onLaunchGame(game.path)"
      >
        <!-- Étoile de favori : grisée et révélée au survol, jaune et
                 toujours visible une fois le jeu épinglé -->
        <v-btn
          class="favorite-star"
          :class="{ 'is-favorite': isFavorite(game) }"
          :color="isFavorite(game) ? 'amber' : 'white'"
          :aria-label="
            isFavorite(game) ? 'Retirer des favoris' : 'Ajouter aux favoris'
          "
          icon
          variant="text"
          density="comfortable"
          size="small"
          @click="onToggleFavorite(game)"
          @dblclick.stop
        >
          <v-icon>{{
            isFavorite(game) ? 'mdi-star' : 'mdi-star-outline'
          }}</v-icon>
          <v-tooltip
            activator="parent"
            location="top"
            :text="
              isFavorite(game) ? 'Retirer des favoris' : 'Ajouter aux favoris'
            "
          ></v-tooltip>
        </v-btn>

        <!-- Visuel : la cover remplit la carte ; sans cover (jeu non
                 reconnu, ou téléchargement en attente), l'icône du .exe
                 centrée sur un fond teinté. -->
        <!-- Cover affichée en entier, jamais rognée : les covers IGDB ne
                 sont pas toutes au format 2:3 de la carte. Calée en haut, la
                 bande restante est comblée par la même image, floutée. -->
        <div v-if="coverSrc(game)" class="game-visual">
          <v-img
            :src="coverSrc(game)"
            class="game-cover-backdrop"
            cover
            aria-hidden="true"
          ></v-img>
          <v-img
            :src="coverSrc(game)"
            :alt="game.title"
            class="game-visual"
            position="top center"
            contain
          ></v-img>
        </div>
        <div
          v-else
          class="game-visual game-fallback"
          :class="{ 'is-pending': isCoverPending(game) }"
          :style="fallbackStyle(game)"
        >
          <v-icon
            v-if="!game.gameIcon && consoleOf(game.platform)"
            :color="consoleOf(game.platform).color"
            size="64"
            >{{ consoleOf(game.platform).icon }}</v-icon
          >
          <v-img
            v-else
            :src="game.gameIcon || '/assets/default-cover.jpg'"
            width="64"
            height="64"
            contain
          ></v-img>
        </div>

        <!-- Pied de carte. Le titre reste toujours affiché : deux exécutables
                 du même jeu (launcher alternatif, version moddée) partagent la
                 même cover et ne se distinguent que par lui. Son dégradé masque
                 aussi la bande floue sous les covers plus larges que 2:3.
                 Les actions, elles, se déplient au survol ou au focus — et
                 restent dépliées menu ouvert ou lancement en cours. -->
        <div class="game-footer">
          <div class="game-title">{{ game.title }}</div>

          <div
            class="game-actions"
            :class="{ 'is-pinned': areActionsPinned(game) }"
          >
            <div class="game-actions-inner">
              <v-btn
                class="launch-btn"
                color="primary"
                variant="flat"
                rounded="pill"
                size="small"
                prepend-icon="mdi-play"
                :loading="loadingGames.get(game.path) || false"
                @click="onLaunchGame(game.path)"
                @dblclick.stop
              >
                Jouer
              </v-btn>
              <!--Autres actions-->
              <v-menu
                location="end"
                :model-value="menuFor === game.path"
                @update:model-value="
                  (open) => (menuFor = open ? game.path : null)
                "
              >
                <template v-slot:activator="{ props }">
                  <v-btn
                    icon="mdi-dots-vertical"
                    variant="text"
                    size="small"
                    color="white"
                    aria-label="Autres actions"
                    v-bind="props"
                    @dblclick.stop
                  ></v-btn>
                </template>

                <v-list class="menu-list" density="compact">
                  <v-list-item
                    v-for="(option, o) in options"
                    :key="o"
                    :value="o"
                    :title="option.title"
                    :prepend-icon="option.icon"
                    :base-color="option.color"
                    @click="option.action(game.path)"
                  ></v-list-item>
                </v-list>
              </v-menu>
            </div>
          </div>
        </div>
      </v-card>
    </div>

    <!-- Dialog de confirmation de suppression -->
    <v-dialog v-model="deleteDialog.visible" max-width="400" persistent>
      <v-card>
        <v-card-title class="text-h6">
          <v-icon color="error" class="mr-2">mdi-delete-alert</v-icon>
          Supprimer le jeu
        </v-card-title>
        <v-card-text
          >Cette action est irréversible. Confirmer la suppression
          ?</v-card-text
        >
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn variant="text" @click="onDeleteCancel">Annuler</v-btn>
          <v-btn color="error" variant="tonal" @click="onDeleteConfirm"
            >Supprimer</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
  import Library from './library.component.ts';

  export default {
    setup: Library.setup, // Utilisation de la logique setup
  };
</script>

<style scoped>
  @import '../assets/library.css';
</style>
