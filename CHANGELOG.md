# Journal des modifications

Les nouveautés de chaque version d'Unified. Chaque section sert aussi de texte à
la [release GitHub](https://github.com/gojoise/Unified/releases) correspondante.

La section « en cours » se complète au fil des développements ; elle prend sa
date à la sortie de la version.

---

## 0.2.0-alpha — en cours

### Ajouts

- Jeux **Nintendo DS** (`.nds`) et **Nintendo 3DS** (`.3ds`, `.cci`) : les ROMs de vos emplacements de recherche sont proposées à côté des jeux PC, avec leur vrai titre, leur cover et l'icône du jeu. Comme pour les jeux PC, seuls les jeux connus d'IGDB sont proposés ; les homebrews et ROM hacks restent ajoutables à la main
- Nouvel onglet de paramètres « Émulateurs » : choisissez l'émulateur de chaque console (DeSmuME, melonDS, Citra, Azahar…), il lance ensuite toutes les ROMs de cette console
- Lancer une ROM sans émulateur configuré affiche un message d'erreur qui précise la console concernée
- L'ajout manuel accepte aussi une ROM
- Quand un jeu est livré avec son lanceur (`Launcher.exe`, `Fallout4Launcher.exe`…), la recherche propose ce lanceur en premier ; l'exécutable du jeu reste sélectionnable
- Premier lancement : les dossiers « ROMs », « Emulation » et « Émulateurs » à la racine d'un disque sont présélectionnés
- Unified est distribué sous licence MIT ; l'installeur affiche le contrat de licence avant l'installation
- Licences des composants tiers (Vue, Vuetify, Material Design Icons…) regroupées dans `LICENSES.txt`, généré à chaque build et ouvert depuis le pied des paramètres
- Crédit IGDB en pied des paramètres, comme le demandent ses conditions d'utilisation
- Les liens externes de l'application s'ouvrent dans le navigateur par défaut

### Corrections

- Lancer un jeu PC dont l'exécutable a disparu affiche maintenant une erreur, au lieu de passer pour un lancement réussi

---

## 0.1.0-alpha — 14 décembre 2026

Première version, diffusée à quelques testeurs.

### Bibliothèque

- Bibliothèque de jeux : ajout, suppression, lancement, tri alphabétique
- Barre d'en-tête avec recherche par nom, bouton « Ajouter » et accès aux paramètres ; écran d'accueil quand la bibliothèque est vide
- Grille adaptative de vignettes : cover en plein cadre, titre toujours visible, actions au survol, lancement au double-clic ou au clavier
- Jeux favoris épinglés en tête de grille
- Action « Voir le dossier » depuis le menu de la vignette
- Enregistrement de la date de dernier lancement

### Détection et reconnaissance des jeux

- Wizard du premier lancement : dossiers de jeux probables présélectionnés (Program Files, dossiers « Games » de chaque volume, bibliothèques Steam), à valider ou à reporter
- Détection semi-automatique : scan des emplacements configurés, validation avant ajout, mémoire des refus ; le scan des dossiers ajoutés part à la sortie des paramètres
- Détection du titre par manifeste Steam / GOG / Xbox, avec repli sur l'arborescence
- Reconnaissance des jeux dans une base IGDB livrée avec l'app (identifiant de store, titre, rattachements manuels)
- Covers des jeux : téléchargement à l'ajout, cache local, attente hors ligne
- Extraction automatique de l'icône depuis le `.exe`

### Application

- Thème sombre bleu nuit par défaut, thème clair au choix ; la barre de titre Windows suit le thème
- Menu de paramètres par onglets, avec effacement des données utilisateur
- Réduction dans la barre système et comportement configurable au lancement d'un jeu
- Lancement au démarrage de Windows, directement dans la barre système
- Numéro de version et commit du build affichés en bas des paramètres
- Mémorisation de la taille, de la position et de l'état maximisé de la fenêtre
- Raccourcis clavier limités à la fenêtre de l'application
- Service de notifications global
