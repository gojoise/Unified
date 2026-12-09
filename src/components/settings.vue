<template>
  <div class="exit-fab">
    <router-link to="/">
      <v-icon size="36" color="primary">mdi-close-circle-outline</v-icon>
      <v-tooltip
        activator="parent"
        location="bottom"
        text="Sortir des paramètres"
      ></v-tooltip>
    </router-link>
  </div>
  <div class="d-flex flex-row tabs-container">
    <!-- Colonne de navigation : les onglets en haut, la version en bas, comme
         le pied de paramètres de Discord. Un testeur la recopie telle quelle
         dans un rapport de bug. -->
    <div class="settings-nav">
      <v-tabs v-model="tab" color="primary" direction="vertical">
        <v-tab prepend-icon="mdi-cog" text="Général" value="option-1"></v-tab>
        <v-tab
          prepend-icon="mdi-palette"
          text="Apparence"
          value="option-2"
        ></v-tab>
        <v-tab
          prepend-icon="mdi-desktop-classic"
          text="Système"
          value="option-3"
        ></v-tab>
      </v-tabs>

      <div class="app-version">
        <div>Unified {{ appVersion }}</div>
        <div v-if="appCommit">Build {{ appCommit }} · Windows x64</div>
        <div v-else>Windows x64</div>
      </div>
    </div>
    <v-divider vertical></v-divider>
    <!-- Seul ce panneau défile : les onglets restent en place à gauche. -->
    <div class="settings-content">
      <v-tabs-window v-model="tab">
        <!-- ── Général ── -->
        <v-tabs-window-item value="option-1">
          <v-card flat>
            <v-card-title class="text-h5">Général</v-card-title>
            <v-divider></v-divider>
            <v-card-text>
              <v-row class="d-flex ml-4">
                <v-col cols="12">
                  <v-switch
                    v-model="settings.enableNotifications"
                    label="Activer les notifications"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>

                <v-col cols="12">
                  <v-switch
                    v-model="settings.confirmBeforeDelete"
                    label="Confirmer avant suppression d'un jeu"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>

                <v-divider class="my-4"></v-divider>

                <!-- Détection des jeux : les emplacements servent au scan manuel
                   comme au scan de démarrage, ils restent donc toujours visibles. -->
                <v-col cols="12">
                  <div class="d-flex align-center text-h6 mt-2 mb-1">
                    <span>Emplacements de recherche</span>
                    <v-spacer></v-spacer>
                    <v-btn
                      color="primary"
                      variant="tonal"
                      prepend-icon="mdi-folder-plus"
                      @click="onAddLocation"
                    >
                      Ajouter
                    </v-btn>
                    <v-btn
                      color="primary"
                      class="ml-2"
                      prepend-icon="mdi-folder-search"
                      :disabled="
                        settings.searchLocations.length === 0 || scan.scanning
                      "
                      :loading="scan.scanning"
                      @click="onScanNow"
                    >
                      Scanner maintenant
                    </v-btn>
                  </div>
                  <v-list class="ml-4">
                    <v-list-item
                      v-for="(location, i) in settings.searchLocations"
                      :key="i"
                      @mouseenter="hoveredIndex = Number(i)"
                      @mouseleave="hoveredIndex = null"
                    >
                      <v-list-item-title>
                        {{ location }}
                        <v-btn
                          v-if="hoveredIndex === i"
                          color="error"
                          variant="text"
                          class="ml-2"
                          @click="onDeleteLocation(i)"
                        >
                          Supprimer
                        </v-btn>
                      </v-list-item-title>
                    </v-list-item>
                    <v-list-item v-if="settings.searchLocations.length === 0">
                      <v-list-item-title
                        class="text-medium-emphasis text-body-2"
                      >
                        Aucun emplacement configuré
                      </v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-col>

                <!-- Mémoires de la recherche : deux listes, réinitialisables séparément -->
                <v-col
                  cols="12"
                  v-if="
                    settings.dismissedPaths.length > 0 ||
                    settings.ignoredPaths.length > 0
                  "
                >
                  <div
                    v-if="settings.dismissedPaths.length > 0"
                    class="d-flex align-center text-body-2 text-medium-emphasis ml-4"
                  >
                    <v-icon size="18" class="mr-2">mdi-eye-off-outline</v-icon>
                    <span
                      >{{ settings.dismissedPaths.length }} jeu(x) écarté(s)
                      lors des recherches</span
                    >
                    <v-btn
                      size="small"
                      variant="text"
                      color="primary"
                      class="ml-2"
                      @click="onForget('dismissedPaths')"
                    >
                      Réinitialiser
                    </v-btn>
                  </div>
                  <div
                    v-if="settings.ignoredPaths.length > 0"
                    class="d-flex align-center text-body-2 text-medium-emphasis ml-4"
                  >
                    <v-icon size="18" class="mr-2">mdi-cancel</v-icon>
                    <span
                      >{{ settings.ignoredPaths.length }} dossier(s) exclu(s)
                      définitivement</span
                    >
                    <v-btn
                      size="small"
                      variant="text"
                      color="primary"
                      class="ml-2"
                      @click="onForget('ignoredPaths')"
                    >
                      Réinitialiser
                    </v-btn>
                  </div>
                </v-col>

                <v-col cols="12">
                  <v-switch
                    v-model="settings.autoScan"
                    :disabled="settings.searchLocations.length === 0"
                    label="Scanner ces emplacements au démarrage"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>
              </v-row>
            </v-card-text>
          </v-card>
        </v-tabs-window-item>

        <!-- ── Apparence ── -->
        <v-tabs-window-item value="option-2">
          <v-card flat>
            <v-card-title class="text-h5">Apparence</v-card-title>
            <v-divider></v-divider>
            <v-card-text>
              <v-row class="d-flex ml-4">
                <v-col cols="12">
                  <v-switch
                    v-model="settings.enableDarkTheme"
                    label="Activer le thème sombre"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>
              </v-row>
            </v-card-text>
          </v-card>
        </v-tabs-window-item>

        <!-- ── Système ── -->
        <v-tabs-window-item value="option-3">
          <v-card flat>
            <v-card-title class="text-h5">Système</v-card-title>
            <v-divider></v-divider>
            <v-card-text>
              <v-row class="d-flex ml-4">
                <v-col v-if="features.autoUpdate" cols="12">
                  <v-switch
                    v-model="settings.enableAutoUpdate"
                    label="Activer les mises à jour automatiques"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>

                <v-col cols="12">
                  <v-switch
                    v-model="settings.launchAtWindowsBoot"
                    label="Lancer au démarrage de Windows"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>

                <v-col cols="12">
                  <v-switch
                    v-model="settings.minimizeToTray"
                    label="Minimiser dans le tray au lieu de fermer"
                    color="primary"
                    hide-details
                  ></v-switch>
                </v-col>

                <v-divider class="my-4"></v-divider>

                <v-col cols="12" md="6">
                  <v-select
                    v-model="settings.gameStartBehavior"
                    :items="gameStartBehaviorOptions"
                    label="Comportement au lancement d'un jeu"
                    item-title="title"
                    item-value="value"
                    variant="outlined"
                    density="comfortable"
                  ></v-select>
                </v-col>

                <v-divider class="my-4"></v-divider>

                <v-col cols="12">
                  <div class="text-h6 mb-1">Données utilisateur</div>
                  <div class="text-body-2 text-medium-emphasis mb-3">
                    Bibliothèque, paramètres et images téléchargées. Les effacer
                    remet Unified dans l'état d'une première installation.
                  </div>
                  <v-btn
                    color="error"
                    variant="tonal"
                    prepend-icon="mdi-delete-forever"
                    @click="clearDialog = true"
                  >
                    Effacer les données utilisateur
                  </v-btn>
                </v-col>
              </v-row>
            </v-card-text>
          </v-card>
        </v-tabs-window-item>
      </v-tabs-window>
    </div>
  </div>

  <v-dialog v-model="clearDialog" max-width="480" persistent>
    <v-card>
      <v-card-title class="text-h6">
        <v-icon color="error" class="mr-2">mdi-delete-alert</v-icon>
        Effacer les données utilisateur
      </v-card-title>
      <v-card-text>
        Seront supprimés :
        <ul class="ml-6 my-2">
          <li>la bibliothèque : jeux ajoutés, favoris, dates de lancement</li>
          <li>les paramètres et les emplacements de recherche</li>
          <li>les jeux écartés et les dossiers exclus des recherches</li>
          <li>la taille et la position de la fenêtre</li>
          <li>les images de jeux téléchargées</li>
        </ul>
        Les jeux eux-mêmes ne sont pas désinstallés. Unified repartira aussitôt
        de zéro. Cette action est irréversible.
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn variant="text" :disabled="clearing" @click="clearDialog = false"
          >Annuler</v-btn
        >
        <v-btn
          color="error"
          variant="tonal"
          :loading="clearing"
          @click="onClearUserData"
          >Tout effacer</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
  import Settings from './settings.component.ts';

  export default {
    setup: Settings.setup,
  };
</script>

<style scoped>
  @import '../assets/settings.css';
</style>
