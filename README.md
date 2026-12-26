<div align="center">

<img src="" alt="Logo Unified" width="120" />

# Unified

### Tous vos jeux réunis en un seul endroit.

<br />

![Version](https://img.shields.io/badge/version-0.1.0--alpha-6750A4?style=for-the-badge)
![Statut](https://img.shields.io/badge/statut-en%20développement-F9A825?style=for-the-badge)
![Plateforme](https://img.shields.io/badge/plateforme-Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white)

![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3.4-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white)
![Vuetify](https://img.shields.io/badge/Vuetify-3.7-1867C0?style=flat-square&logo=vuetify&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)

</div>

---

<div align="center">

<table>
  <tr>
    <td align="right"><b>Version actuelle</b></td>
    <td><code>0.1.0-alpha</code></td>
  </tr>
  <tr>
    <td align="right"><b>Statut</b></td>
    <td>🚧 En développement actif</td>
  </tr>
  <tr>
    <td align="right"><b>Plateforme</b></td>
    <td>Windows 10 / 11 (x64)</td>
  </tr>
  <tr>
    <td align="right"><b>Dernière mise à jour</b></td>
    <td>Novembre 2026</td>
  </tr>
</table>

</div>

---

## 📖 Sommaire

- [Fonctionnalités](#-fonctionnalités)
- [Aperçu](#-aperçu)
- [Installation](#-installation)
- [Développement](#-développement)
- [Architecture](#-architecture)
- [Stockage des données](#-stockage-des-données)
- [Roadmap](#-roadmap)
- [Historique des versions](#-historique-des-versions)
- [Licence](#-licence)

---

## ✨ Fonctionnalités

### 🎮 Bibliothèque de jeux

| Fonctionnalité | Description |
| --- | --- |
| Visualisation | Grille de covers qui s'adapte à la largeur de la fenêtre, sous une barre d'en-tête qui reste visible au défilement |
| Recherche | Filtre par nom dans la barre d'en-tête, insensible à la casse et aux accents (« pokemon » trouve « Pokémon ») |
| Ajout / suppression | Bouton « Ajouter » de la barre d'en-tête (recherche dans les dossiers ou sélection d'un `.exe`), avec dialogue de confirmation optionnel à la suppression |
| Écran d'accueil | Bibliothèque vide : les deux moyens de la remplir mis en avant |
| Reconnaissance du jeu | Titre officiel retrouvé dans la base IGDB livrée avec l'app : par identifiant Steam / GOG / Xbox, sinon par le titre détecté (suffixes d'édition, de région ou de langue conservés à l'affichage). Les lanceurs (Minecraft Launcher, Prism Launcher…) et les mods installés à part sont rattachés au jeu qu'ils lancent |
| Lancement | Bouton « Jouer » révélé au survol de la vignette, double-clic sur la vignette, ou `Entrée` après l'avoir atteinte au clavier (`Tab`) |
| Vignettes | Titre toujours affiché sous la cover, pour distinguer deux exécutables d'un même jeu (lanceur alternatif, version moddée) ; « Jouer » et le menu ⋮ se déplient au survol ou au focus |
| Favoris | Étoile sur la vignette, jeux épinglés en tête de grille |
| Tri alphabétique | Bibliothèque ordonnée par nom, favoris d'abord |
| Covers | Jaquette téléchargée à l'ajout et gardée en cache. Celle de Steam est préférée, même pour un jeu installé ailleurs, pour qu'un même jeu ait toujours la même image ; sinon celle d'IGDB. Affichée en entier, sans rognage, sur un fond flou tiré de la cover. Hors ligne, elle reste en attente — un reflet animé le signale sur la vignette — et arrive au retour du réseau |
| Icône automatique | Icône extraite du `.exe`, affichée sur un fond teinté quand le jeu n'a pas de cover |
| Dernier lancement | Date du dernier démarrage enregistrée par jeu |
| Voir le dossier | Ouverture de l'explorateur sur l'exécutable, depuis le menu ⋮ de la vignette |

### 🔍 Détection des jeux

| Fonctionnalité | Description |
| --- | --- |
| Ajout manuel | Sélection directe d'un `.exe` |
| Détection semi-auto | Recherche dans les emplacements configurés, avec validation avant ajout. Seuls les jeux reconnus dans la base IGDB sont proposés ; les autres restent ajoutables à la main |
| Sources reconnues | Manifestes **Steam** (`appmanifest_*.acf`), **GOG** (`goggame-*.info`) et **Xbox / Microsoft Store** (`MicrosoftGame.Config`), sinon heuristique de dossier |
| Jeux Xbox | Nom d'affichage, logo et exécutable lus dans le manifeste ; les packs de DLC sont écartés |
| Choix de l'exécutable | Le binaire principal est élu par score ; les autres restent proposés en alternative |
| Correction avant ajout | Titre éditable, exécutable interchangeable, dossier excluable des prochains scans |
| Déduplication | Jeux déjà en bibliothèque, emplacements imbriqués et dossiers ignorés sont écartés |
| Mémoire des refus | Les candidats laissés décochés ne sont plus reproposés — réinitialisable dans les paramètres |

Quatre façons de lancer une recherche :

1. **À l'ajout d'un emplacement** — scan ciblé sur le dossier qui vient d'être choisi
2. **Bouton « Ajouter » → « Rechercher des jeux »** dans la barre d'en-tête de la bibliothèque (ou sur l'écran d'accueil quand elle est vide)
3. **Bouton « Scanner maintenant »** dans les paramètres
4. **Au démarrage** si le scan automatique est activé — silencieux, avec une notification cliquable en cas de nouveautés

À la validation, **« Ajouter »** enregistre les jeux cochés et retient les décochés pour ne plus les proposer ; **« Plus tard »** ne mémorise rien. Deux listes séparées gardent la trace des refus, chacune réinitialisable depuis les paramètres :

| Mémoire | Alimentée par | Effet |
| --- | --- | --- |
| Jeux écartés | Candidats décochés à la validation | Le dossier n'est plus proposé |
| Dossiers exclus | Action « Ne plus proposer » du menu ⋮ | Le dossier n'est plus proposé |

### 🪟 Fenêtre

| Comportement | Détail |
| --- | --- |
| Géométrie mémorisée | Taille, position et état maximisé repris d'une session à l'autre |
| Garde-fou d'affichage | La position n'est restaurée que si la fenêtre retombe sur un écran branché |
| Dimensions | 1280 × 720 au premier lancement, minimum 960 × 540 |
| Barre de titre | Suit le thème de l'application plutôt que celui de Windows ; aucun flash d'une autre couleur au démarrage |
| Barre système | Icône de notification avec « Ouvrir Unified », « Ouvrir le wiki » et « Quitter » |
| Au lancement d'un jeu | Ne rien faire, réduire, fermer dans le tray ou quitter — au choix dans les paramètres |
| Instance unique | Relancer Unified ramène la fenêtre existante au lieu d'en ouvrir une seconde |

### ⌨️ Raccourcis clavier

Actifs uniquement lorsque la fenêtre d'Unified a le focus — rien n'est capté au niveau du système.

| Raccourci | Action |
| --- | --- |
| `Ctrl` + `I` | Ouvrir les outils de développement (`npm run dev` uniquement) |
| `F1` | Ouvrir le wiki GitHub |
| `Ctrl` + `Q` | Quitter l'application |

### ⚙️ Paramètres

Menu dédié accessible par l'engrenage de la barre d'en-tête, réparti en trois onglets. Chaque changement est persisté immédiatement.

| Onglet | Paramètres |
| --- | --- |
| **Général** | Notifications, confirmation avant suppression, emplacements de recherche (+ « Scanner maintenant »), scan au démarrage, réinitialisation des mémoires de recherche |
| **Apparence** | Thème sombre (bleu nuit, activé par défaut) ou clair, appliqué immédiatement — aussi basculable d'un clic par le bouton soleil / lune de la barre d'en-tête |
| **Système** | Lancement au démarrage de Windows (désactivé par défaut ; Unified démarre alors discrètement dans la barre système), minimisation dans le tray, comportement au lancement d'un jeu, effacement des données utilisateur (avec confirmation ; la fenêtre se recharge aussitôt, sans redémarrage, sur une bibliothèque vide et les paramètres par défaut) |

En bas de la colonne des onglets : numéro de version et commit du build, à recopier dans un rapport de bug.

### 🔔 Notifications

- Service de notifications global : `info`, `succès`, `avertissement`, `erreur`
- Retour utilisateur sur toutes les actions (ajout, lancement, suppression, paramètres)
- Remontée systématique des erreurs du processus principal vers l'interface

---

## 🖼 Aperçu

> _Captures d'écran à venir._
>
> <!-- ![Bibliothèque](docs/screenshots/library.png) -->
> <!-- ![Paramètres](docs/screenshots/settings.png) -->

---

## 📦 Installation

### Depuis les sources

```bash
# Cloner le dépôt
git clone https://github.com/gojoise/Unified.git
cd Unified

# Installer les dépendances
npm install

# Lancer l'application
npm run dev
```

### Prérequis

- **Windows 10 / 11** (x64)
- **Node.js** 22.18 ou supérieur (`node:sqlite` et exécution directe des scripts `.ts`)
- **npm** 9 ou supérieur

---

## 🛠 Développement

| Commande | Description |
| --- | --- |
| `npm run dev` | Démarre Vite + Electron avec rechargement à chaud |
| `npm run syncDB` | Régénère la base de jeux `data/games.db` depuis IGDB |
| `npm run build` | Vérifie la base de jeux et les types (`vue-tsc`), construit et empaquette via `electron-builder` |
| `npm run preview` | Prévisualise le build de production |
| `npm run format` | Formate les fichiers `.ts` et `.vue` de `src/` avec Prettier |

`npm run build` génère un installeur NSIS dans `release/{version}/` :

```
release/0.1.0-alpha/Unified-Windows-0.1.0-alpha-Setup.exe
```

> ⚠️ Unified ne cible actuellement que **Windows x64**. Le support Linux et macOS n'est pas assuré.

### Base de jeux

L'app embarque une base SQLite en lecture seule (`resources/games.db`) qui sert à reconnaître les jeux et à retrouver leur cover. Elle n'est pas versionnée : elle se génère avant chaque build de release.

```bash
# Une seule fois : identifiants d'une application Twitch (https://api-docs.igdb.com/#account-creation)
cp .env.local.example .env.local   # puis remplir IGDB_CLIENT_ID et IGDB_CLIENT_SECRET

npm run syncDB   # sync complète, reconstruit data/games.db
npm run build    # refuse d'empaqueter si la base manque ou n'est pas au bon schéma
```

La base ne contient que des métadonnées (noms, alias, plateformes, identifiants Steam / GOG / Epic / Microsoft, référence de cover) ; les DLC, mods, épisodes et packs en sont exclus, les éditions gardent leur propre fiche. Les images sont téléchargées par l'app à l'ajout d'un jeu.

---

## 🏗 Architecture

Unified est une application **Electron + Vue 3** répartie sur deux processus isolés.

```
Unified/
├── electron/                 # Processus principal (backend)
│   ├── main.ts               # BrowserWindow, raccourcis clavier, handlers IPC
│   ├── libraryManager.ts     # CRUD de la bibliothèque, détection du titre
│   ├── gameScanner.ts        # Détection semi-automatique (scan des emplacements)
│   ├── settings.ts           # Lecture / écriture des paramètres
│   ├── windowState.ts        # Mémorisation de la géométrie de la fenêtre
│   ├── covers.ts             # Cache des covers, téléchargement et protocole unified-cover://
│   ├── userData.ts           # Effacement des données utilisateur
│   ├── preload.ts            # Contrat d'API exposé au renderer (window.ipcRenderer)
│   └── gameDb/               # Base de jeux : schéma, cascade de reconnaissance, rattachements manuels
│
├── scripts/                  # Scripts de dev : sync IGDB (sync-db.ts), garde-fou du build (check-db.ts)
│
├── src/                      # Processus de rendu (frontend Vue)
│   ├── main.ts               # Bootstrap Vue + Vuetify + Vue Router
│   ├── theme.ts              # Palettes Vuetify des thèmes sombre et clair
│   ├── components/           # Un .vue par écran, sa logique dans le .component.ts voisin
│   │   ├── unified.vue       # Racine <v-app> avec <router-view>
│   │   ├── library.vue       # Barre d'en-tête et grille de jeux
│   │   ├── scan-dialog.vue   # Validation des candidats détectés
│   │   └── settings.vue      # Paramètres par onglets
│   ├── services/             # Composables (library, favorites, scan, settings, notification, shell)
│   ├── types/                # Types partagés du renderer (scan, paramètres)
│   └── assets/               # Feuilles de style par écran
│
├── public/                   # Ressources statiques (logo, icônes)
└── electron-builder.json5    # Configuration d'empaquetage
```

### Flux de données

```
Composant Vue
     ↓
Composable (useLibrary / useFavorites / useSettings…)
     ↓
window.ipcRenderer.<méthode>(...)      (pont déclaré dans preload.ts)
     ↓  IPC
Processus principal
     ↓
Fichier JSON sur disque
```

Le retour suit le chemin inverse : le processus principal émet sur l'IPC, le composable met à jour son état réactif, et l'interface se rafraîchit. C'est ainsi que la progression du scan et les covers téléchargées en arrière-plan arrivent dans la grille.

### Contraintes techniques

- **Isolation du contexte activée** : toute communication renderer ↔ main passe obligatoirement par le pont `preload` (`window.ipcRenderer`)
- **TypeScript strict** sur l'ensemble du projet
- **Vuetify 3 exclusivement** pour l'interface — pas de Tailwind ni de framework CSS additionnel
- Routes : `/` (bibliothèque) et `/settings` (paramètres)

---

## 💾 Stockage des données

Les données sont conservées en clair dans le dossier utilisateur d'Electron :

| Fichier | Contenu |
| --- | --- |
| `user-library.json` | Liste des jeux, chemins, icônes, dates de lancement, favoris, référence de la cover |
| `covers/` | Covers téléchargées (une image JPEG par jeu) |
| `settings.json` | Préférences, emplacements de recherche, jeux écartés et dossiers exclus |
| `window-state.json` | Taille, position et état maximisé de la fenêtre |

Ces fichiers se trouvent dans :

```
%APPDATA%\Unified\
```

> 💡 Ces fichiers survivent à une désinstallation (`deleteAppDataOnUninstall: false`) — pratique pour réinstaller sans perdre sa bibliothèque. Pour repartir de zéro, **Paramètres → Système → Effacer les données utilisateur** les supprime tous, remet la fenêtre à sa taille d'origine et la recharge, sans redémarrer l'application.

---

## 🗺 Roadmap

### 🎮 Bibliothèque

- [x] Tri alphabétique de la bibliothèque
- [x] Barre de recherche / filtre par nom
- [ ] Tri par critères multiples (nom, dernier lancement, temps de jeu, date d'ajout)
- [ ] Vue liste vs vue grille (toggle)
- [ ] Zoom sur la grille (taille des cartes réglable)
- [x] Jeux favoris / épinglés en haut
- [ ] Section « Récemment joués » : rangée des derniers jeux lancés en tête de bibliothèque
- [ ] Icône de source sur chaque vignette (Steam, GOG, Xbox, ajout manuel…)
- [x] Option pour ouvrir le dossier du jeu

### 🏷 Métadonnées des jeux

- [x] Métadonnées de base (icône, date de dernier lancement)
- [ ] Nombre de lancements
- [ ] Suivi du temps de jeu (compteur par session)
- [x] Améliorer l'affichage des jeux (vraie cover art)

### 🔍 Détection des jeux

- [ ] Améliorer la détection manuelle
- [x] Détection semi-auto (recherche dans les dossiers définis dans les paramètres)
- [ ] Détection automatique des jeux
- [ ] Reconnaître un emplacement pointé trop haut (dossier contenant des dossiers de jeux)
- [ ] Surveillance des emplacements (détection sans relancer l'application)
- [ ] Détection des jeux désinstallés hors d'Unified (exécutable disparu) : signaler la vignette et proposer de la retirer
- [ ] Reconnaissance des jeux via émulateur (ROMs et émulateur associé)
- [ ] Prise en charge d'autres stores : **Epic Games**, **Ubisoft Connect** et **EA app** (ex-Origin) — lecture de leurs manifestes d'installation, comme pour Steam, GOG et Xbox
- [ ] Jeux web installés comme applications **Chrome** / **Edge** (ex. PokéRogue) — repérés par leurs raccourcis du menu Démarrer et du Bureau
- [ ] Jeux Android installés via **Google Play Jeux** sur PC — repérés par les raccourcis que crée Google Play Jeux

### ⚙️ Paramètres

- [x] Thème clair / sombre
- [x] Démarrage automatique avec Windows
- [x] Réduction dans la barre système (system tray)
- [x] Comportement au lancement d'un jeu (ne rien faire / réduire / fermer dans le tray / quitter)

### 🔔 Notifications

- [x] Service de messages pour afficher des notifications
- [ ] Service de log : erreurs et évènements écrits dans un fichier du dossier de l'application, à joindre aux rapports de bug
- [x] Remontée des erreurs via le service de notifications

### 🖥 Interface

- [x] Barre d'en-tête (recherche, ajout, paramètres) et écran d'accueil pour une bibliothèque vide
- [ ] Page « Fiche de jeu » : informations de la base de jeux IGDB et de la bibliothèque (temps passé, dernier lancement)
- [ ] État Steam : indiquer si le client Steam est lancé, et le démarrer au besoin avant un jeu Steam
- [ ] Wizard d'initialisation au premier lancement
- [ ] Bouton aide
- [ ] Page / modale « Licences » dans l'app (licence d'Unified, composants tiers, crédit IGDB), à la place de l'ouverture de `LICENSES.txt` dans l'éditeur de texte

---

## 📌 Historique des versions

### `0.1.0-alpha` — Septembre 2026

_Version en cours de développement._

- Bibliothèque de jeux : ajout, suppression, lancement, tri alphabétique
- Barre d'en-tête avec recherche par nom, bouton « Ajouter » et accès aux paramètres ; écran d'accueil quand la bibliothèque est vide
- Grille adaptative de vignettes : cover en plein cadre, titre toujours visible, actions au survol, lancement au double-clic ou au clavier
- Thème sombre bleu nuit par défaut, thème clair au choix ; la barre de titre Windows suit le thème
- Jeux favoris épinglés en tête de grille
- Action « Voir le dossier » depuis le menu de la vignette
- Détection semi-automatique : scan des emplacements configurés, validation avant ajout, mémoire des refus
- Détection du titre par manifeste Steam / GOG / Xbox, avec repli sur l'arborescence
- Reconnaissance des jeux dans une base IGDB livrée avec l'app (identifiant de store, titre, rattachements manuels)
- Covers des jeux : téléchargement à l'ajout, cache local, attente hors ligne
- Extraction automatique de l'icône depuis le `.exe`
- Enregistrement de la date de dernier lancement
- Menu de paramètres par onglets, avec effacement des données utilisateur
- Réduction dans la barre système et comportement configurable au lancement d'un jeu
- Lancement au démarrage de Windows, directement dans la barre système
- Numéro de version et commit du build affichés en bas des paramètres
- Mémorisation de la taille, de la position et de l'état maximisé de la fenêtre
- Raccourcis clavier limités à la fenêtre de l'application
- Service de notifications global

---

## 📄 Licence

Unified est distribué sous licence [**MIT**](LICENSE).

Les licences des composants tiers embarqués (Vue, Vuetify, Material Design Icons…) sont regroupées dans `LICENSES.txt`, généré à chaque build et accessible depuis le pied des paramètres de l'application.

### Données de jeux

Les métadonnées et les covers des jeux proviennent d'[**IGDB.com**](https://www.igdb.com), utilisées via son API conformément à ses [conditions d'utilisation](https://api-docs.igdb.com/#terms-of-use).

<div align="center">
<br />

Développé par [**gojoise**](https://github.com/gojoise)

</div>
