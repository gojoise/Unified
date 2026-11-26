import fs from "fs";
import { dialog, app } from "electron";
import { shell } from "electron";
import path from "path";
import { recognizeGame, type StoreRef } from "./gameDb/gameDatabase";
import { coverUrlsFor, deleteCover, downloadCover } from "./covers";

/** Entrée persistée dans user-library.json. */
export interface GameEntry {
    title: string;
    path: string;
    gameIcon: string;
    lastLaunched: string | null;
    /** Épinglé : le jeu est placé en tête de la grille. */
    favorite: boolean;
    /** Fiche IGDB reconnue à l'ajout — absente si le jeu n'est pas dans la base. */
    igdbId?: number;
    /** Cover en attente de téléchargement : ses sources, de la meilleure à la moins bonne. */
    coverUrls?: string[];
    /** Cover téléchargée, nom du fichier dans {userData}/covers. */
    coverFile?: string;
}

const userDataPath = app.getPath('userData');
const libraryPath = path.join(userDataPath, "user-library.json");

/**
 * Charge la bibliothèque depuis le JSON ou crée le fichier s'il n'existe pas encore.
 */
export function loadLibrary(): GameEntry[] {
    if (fs.existsSync(libraryPath)) {
        return JSON.parse(fs.readFileSync(libraryPath, "utf-8"));
    } else {
        fs.writeFileSync(libraryPath, JSON.stringify([], null, 2), "utf-8");
    }
    return [];
};

function saveLibrary(library: GameEntry[]): void {
    fs.writeFileSync(libraryPath, JSON.stringify(library, null, 2), "utf-8");
}

/**
 * Icône d'un exécutable, en data URL. Retourne une chaîne vide si le .exe n'en
 * embarque pas ou n'est pas lisible — l'appelant retombe alors sur la vignette
 * par défaut plutôt que d'échouer.
 */
export function extractExeIcon(exePath: string): Promise<string> {
    return app.getFileIcon(exePath, { size: 'large' })
        .then(nativeIcon => nativeIcon.toDataURL())
        .catch(() => '');
}

/**
 * Construit une entrée de bibliothèque à partir d'un chemin d'exécutable.
 * Commun à l'ajout manuel et au scan semi-automatique : extraction de l'icône
 * depuis le .exe, détection du titre puis reconnaissance dans la base IGDB,
 * dont le titre l'emporte sur celui détecté. La cover n'est que planifiée :
 * l'ajout n'attend pas le réseau (voir downloadPendingCovers).
 */
export async function createGameEntry(
    exePath: string,
    forcedTitle?: string,
    forcedIcon?: string,
): Promise<GameEntry> {
    // Les jeux Xbox n'embarquent pas leur icône dans le .exe : le scan la fournit.
    const gameIcon = forcedIcon || (await extractExeIcon(exePath));
    const detectedTitle = extractGameTitle(exePath);
    const storeRef = detectStoreRef(exePath);
    const detected = recognizeGame({ title: detectedTitle, storeRef });
    // Un titre corrigé dans le dialogue de scan redevient la clé de recherche.
    // Inchangé, c'est celui que le scan a déjà reconnu : le chercher de nouveau
    // perdrait un titre imposé par une surcharge (« Minecraft », affiché pour
    // Minecraft Launcher, retrouverait une autre fiche que Java Edition).
    const editedTitle = forcedTitle?.trim();
    const match =
        editedTitle && editedTitle !== detected?.title
            ? recognizeGame({ title: editedTitle, storeRef })
            : detected;
    // L'appid du manifeste prime : un jeu Steam absent de la base a quand même sa cover.
    const steamAppId = storeRef?.store === "steam" ? storeRef.uid : match?.steamAppId;
    const coverUrls = coverUrlsFor(steamAppId, match?.coverImageId);

    return {
        title: match?.title ?? (editedTitle || detectedTitle),
        path: exePath,
        gameIcon,
        lastLaunched: null as string | null,
        favorite: false,
        ...(match && { igdbId: match.igdbId }),
        ...(coverUrls.length > 0 && { coverUrls }),
    };
}

/**
 * Ouvre un dialogue de sélection de fichier exécutable, extrait l'icône du .exe
 * sous forme de data URL, et ajoute le jeu à la bibliothèque s'il n'y est pas déjà.
 */
/**
 * Issue d'un ajout manuel. Le renderer en a besoin pour ne pas annoncer un
 * ajout qui n'a pas eu lieu : une annulation du dialogue n'est pas une erreur.
 */
export type AddGameResult = 'added' | 'duplicate' | 'canceled';

export function addGame(): Promise<AddGameResult> {
    return dialog.showOpenDialog({
        title: 'Sélectionner le fichier exécutable du jeu',
        filters: [
            { name: 'Fichiers exécutables', extensions: ['exe', 'app', 'sh'] },
        ],
        properties: ['openFile'],
    }).then((value): Promise<AddGameResult> | AddGameResult => {
        if (value.canceled || value.filePaths.length === 0) return 'canceled';

        return createGameEntry(value.filePaths[0]).then((extractedGame) => {
            const lib = loadLibrary();
            if (!addGameIfUnique(lib, extractedGame)) return 'duplicate';
            saveLibrary(lib);
            return 'added';
        });
    });
}

/**
 * Ajout groupé utilisé par la détection semi-automatique.
 * Retourne le nombre d'entrées réellement ajoutées (les doublons sont ignorés).
 */
export async function addGames(
    selections: { path: string; title?: string; gameIcon?: string }[],
): Promise<number> {
    const entries: GameEntry[] = [];
    for (const selection of selections) {
        try {
            entries.push(await createGameEntry(selection.path, selection.title, selection.gameIcon));
        } catch (error) {
            console.error('addGames : entrée ignorée', selection.path, error);
        }
    }

    // Chargée après les extractions d'icônes, pas avant : une cover téléchargée
    // pendant ce temps serait écrasée par une copie périmée de la bibliothèque.
    const lib = loadLibrary();
    const before = lib.length;
    entries.forEach((entry) => addGameIfUnique(lib, entry));
    saveLibrary(lib);
    return lib.length - before;
}

/** Ajoute le jeu s'il n'est pas déjà en bibliothèque ; retourne vrai s'il a été ajouté. */
function addGameIfUnique(library: GameEntry[], game: GameEntry): boolean {
    if (library.some((element) => element.path === game.path)) return false;
    library.push(game);
    return true;
}

/**
 * Supprime le jeu correspondant au chemin donné de la bibliothèque, et sa cover du cache.
 */
export function deleteGame(gamePath: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        try {
            const lib = loadLibrary();
            const game = lib.find((element) => element.path === gamePath);
            saveLibrary(lib.filter((element) => element.path !== gamePath));
            if (game?.coverFile) deleteCover(game.coverFile);
            resolve();
        } catch (error) {
            reject(error);
        }
    });
}

// Passage de téléchargement en cours, partagé par les appels concurrents.
let coverPass: Promise<boolean> | null = null;

/**
 * Télécharge les covers en attente, une à une. Appelée après chaque ajout, au
 * démarrage et au retour du réseau. Un appel pendant un passage en cours le
 * rejoint au lieu d'en lancer un second : le passage relit la bibliothèque
 * entre deux jeux, et prend donc aussi en charge ceux ajoutés entre-temps.
 *
 * Résout à vrai si au moins une entrée a changé — le renderer doit alors recharger.
 */
export function downloadPendingCovers(): Promise<boolean> {
    coverPass ??= runCoverPass().finally(() => {
        coverPass = null;
    });
    return coverPass;
}

async function runCoverPass(): Promise<boolean> {
    // Un jeu dont le téléchargement échoue reste en attente, mais n'est tenté
    // qu'une fois par passage : sans réseau, la boucle s'arrête d'elle-même.
    const attempted = new Set<string>();
    let changed = false;

    while (true) {
        const game = loadLibrary().find((entry) => entry.coverUrls && !attempted.has(entry.path));
        if (!game?.coverUrls) return changed;
        attempted.add(game.path);

        const result = await downloadCover(game.coverUrls, game.path);
        if (result === 'retry') continue;

        // Relu après le téléchargement : la bibliothèque a pu changer pendant l'attente.
        const lib = loadLibrary();
        const entry = lib.find((element) => element.path === game.path);
        if (!entry) {
            // Jeu supprimé pendant le téléchargement : la cover serait orpheline.
            if (result !== 'missing') deleteCover(result.file);
            continue;
        }

        delete entry.coverUrls;
        if (result !== 'missing') entry.coverFile = result.file;
        saveLibrary(lib);
        changed = true;
    }
}

/**
 * Épingle ou désépingle un jeu. Sans effet si le chemin n'est plus dans la
 * bibliothèque : le jeu a été supprimé entre-temps, il n'y a rien à persister.
 */
export function setGameFavorite(gamePath: string, favorite: boolean): void {
    const lib = loadLibrary();
    const game = lib.find((element) => element.path === gamePath);
    if (!game) return;

    game.favorite = favorite;
    saveLibrary(lib);
}

/**
 * Lance l'exécutable du jeu et met à jour lastLaunched dans la bibliothèque.
 */
export function launchGame(exePath: string): Promise<void> {
    return shell.openPath(exePath).then(() => {
        const lib = loadLibrary();
        const game = lib.find(g => g.path === exePath);
        if (game) {
            game.lastLaunched = new Date().toISOString();
            saveLibrary(lib);
        }
    });
}

/**
 * Ouvre l'explorateur sur le dossier du fichier, fichier sélectionné.
 * Sans effet si le chemin n'existe plus.
 */
export function revealInExplorer(target: string): void {
    shell.showItemInFolder(target);
}

// ---------------------------------------------------------------------------
// Détection du titre — 5 couches, de la plus à la moins fiable
// ---------------------------------------------------------------------------

/**
 * Détermine le titre d'un jeu depuis son chemin d'exécutable.
 * Essaie successivement 5 stratégies et retourne la première qui aboutit.
 */
export function extractGameTitle(exePath: string): string {
    return getXboxTitle(exePath)
        ?? getGogTitle(exePath)
        ?? getSteamTitle(exePath)
        ?? getFolderTitle(exePath)
        ?? normalizeTitle(path.basename(exePath, path.extname(exePath)));
}

/**
 * Identifiant de store du jeu, premier niveau de la reconnaissance IGDB : il
 * désigne la fiche sans ambiguïté, là où le titre peut être approximatif.
 * Lu dans les mêmes manifestes que le titre.
 */
export function detectStoreRef(exePath: string): StoreRef | null {
    const appId = findSteamManifest(exePath)?.match(/"appid"\s+"(\d+)"/)?.[1];
    if (appId) return { store: 'steam', uid: appId };

    const gogId = findGogInfoFile(exePath)?.match(/goggame-(\d+)\.info$/i)?.[1];
    if (gogId) return { store: 'gog', uid: gogId };

    const xboxDir = findXboxManifestDir(path.dirname(exePath));
    const config = xboxDir ? readTextFile(path.join(xboxDir, 'MicrosoftGame.Config')) : null;
    const storeId = config?.match(/<StoreId>\s*([^<\s]+)\s*<\/StoreId>/i)?.[1];
    if (storeId) return { store: 'microsoft', uid: storeId };

    return null;
}

/** Manifestes d'un package Xbox / Microsoft Store, du plus au moins fiable. */
export const XBOX_MANIFESTS = ['MicrosoftGame.Config', 'appxmanifest.xml'];

/**
 * Nombre de niveaux remontés depuis le dossier du .exe pour trouver un manifeste
 * (Xbox, GOG).
 * Le cas courant est <Jeu>/Content/jeu.exe, mais certains titres rangent leur
 * binaire un cran plus bas.
 */
const MANIFEST_LOOKUP_DEPTH = 3;

/**
 * Couche 1 — jeu Xbox / Microsoft Store. Le manifeste GDK vit dans le dossier
 * Content du jeu et déclare le nom d'affichage en clair — y compris la
 * ponctuation qu'un nom de dossier ne peut pas porter (« Age of Mythology: Retold »).
 */
function getXboxTitle(exePath: string): string | null {
    const manifestDir = findXboxManifestDir(path.dirname(exePath));
    return manifestDir ? readXboxDisplayName(manifestDir) : null;
}

/** Remonte depuis le dossier du .exe jusqu'au dossier portant un manifeste Xbox. */
export function findXboxManifestDir(startDir: string): string | null {
    let dir = startDir;

    for (let depth = 0; depth < MANIFEST_LOOKUP_DEPTH; depth++) {
        if (XBOX_MANIFESTS.some(name => fs.existsSync(path.join(dir, name)))) return dir;
        const parent = path.dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
    return null;
}

/** Lit le nom d'affichage déclaré par MicrosoftGame.Config, sinon par appxmanifest.xml. */
export function readXboxDisplayName(manifestDir: string): string | null {
    const config = readTextFile(path.join(manifestDir, 'MicrosoftGame.Config'));
    const fromConfig = config?.match(/DefaultDisplayName="([^"]+)"/i)?.[1];
    if (fromConfig) return fromConfig;

    const appx = readTextFile(path.join(manifestDir, 'appxmanifest.xml'));
    const fromAppx = appx?.match(/<DisplayName>([^<]+)/i)?.[1];
    // « ms-resource:... » n'est résoluble qu'avec le resources.pri : on laisse
    // alors la main aux couches suivantes plutôt que d'afficher la référence.
    return fromAppx && !fromAppx.startsWith('ms-resource:') ? fromAppx : null;
}

/** Lecture tolérante : retourne null si le fichier est absent ou illisible. */
function readTextFile(filePath: string): string | null {
    try {
        return fs.readFileSync(filePath, 'utf-8');
    } catch {
        return null;
    }
}


/**
 * Couche 2a — fichier goggame-*.info du jeu, champ "name" (JSON natif, très fiable).
 */
function getGogTitle(exePath: string): string | null {
    try {
        const gogFile = findGogInfoFile(exePath);
        if (!gogFile) return null;
        const data = JSON.parse(fs.readFileSync(gogFile, 'utf-8'));
        return data.name || null;
    } catch {
        return null;
    }
}

/**
 * Le goggame-*.info est à la racine du jeu, alors que l'exécutable peut être
 * rangé plus bas (Binaries\Win32) : on remonte comme pour le manifeste Xbox.
 */
function findGogInfoFile(exePath: string): string | null {
    let dir = path.dirname(exePath);

    for (let depth = 0; depth < MANIFEST_LOOKUP_DEPTH; depth++) {
        try {
            const gogFile = fs.readdirSync(dir).find(f => /^goggame-\d+\.info$/i.test(f));
            if (gogFile) return path.join(dir, gogFile);
        } catch {
            return null;
        }
        const parent = path.dirname(dir);
        if (parent === dir) return null;
        dir = parent;
    }
    return null;
}

/**
 * Couche 2b — appmanifest_*.acf du jeu Steam, champ "name".
 */
function getSteamTitle(exePath: string): string | null {
    return findSteamManifest(exePath)?.match(/"name"\s+"([^"]+)"/)?.[1] ?? null;
}

/**
 * Remonte jusqu'au dossier steamapps/ dans l'arborescence et retourne le
 * contenu de l'appmanifest_*.acf dont l'installdir correspond au jeu.
 */
function findSteamManifest(exePath: string): string | null {
    try {
        const parts = path.normalize(exePath).split(path.sep);
        const steamappsIdx = parts.findIndex(p => p.toLowerCase() === 'steamapps');
        if (steamappsIdx === -1) return null;

        const steamappsDir = parts.slice(0, steamappsIdx + 1).join(path.sep);
        const commonIdx = parts.findIndex((p, i) => i > steamappsIdx && p.toLowerCase() === 'common');
        if (commonIdx === -1) return null;

        const gameDir = parts[commonIdx + 1];
        const acfFiles = fs.readdirSync(steamappsDir).filter(f => /^appmanifest_\d+\.acf$/.test(f));

        for (const acfFile of acfFiles) {
            const content = fs.readFileSync(path.join(steamappsDir, acfFile), 'utf-8');
            const installDirMatch = content.match(/"installdir"\s+"([^"]+)"/);
            if (installDirMatch?.[1].toLowerCase() === gameDir.toLowerCase()) return content;
        }
        return null;
    } catch {
        return null;
    }
}

/**
 * Dossiers « techniques » : ils contiennent le .exe mais ne portent jamais le nom
 * du jeu. Comparés en minuscules, séparateurs retirés, et avec un éventuel suffixe
 * d'architecture ignoré — ce qui couvre bin, Bin32, Win64, Binaries64, x86_64...
 */
const TECHNICAL_DIRS = new Set([
    'bin', 'binary', 'binaries', 'exe', 'exes', 'executable', 'executables',
    'win', 'windows', 'x86', 'x64', 'x8664', 'amd64', 'ia32', 'arm', 'arm64',
    'release', 'debug', 'retail', 'shipping', 'build', 'builds', 'dist', 'native',
    'app', 'application', 'client', 'launcher', 'game', 'games', 'program', 'programs',
    'data', 'system', 'engine', 'redist', 'redistributable', 'runtime', 'support',
    'content', 'contents',
]);

/**
 * Dossiers « conteneurs » : racines d'installation ou de plateforme. Si on remonte
 * jusqu'à l'un d'eux, c'est qu'il n'y a plus de nom de jeu exploitable dans le
 * chemin — le nom du .exe reste alors le meilleur candidat.
 */
const CONTAINER_DIRS = new Set([
    'programfiles', 'programfilesx86', 'programdata', 'users', 'desktop', 'downloads',
    'documents', 'steam', 'steamapps', 'common', 'steamlibrary', 'gog', 'goggalaxy',
    'epicgames', 'epicgameslauncher', 'origin', 'eagames', 'ea', 'ubisoft',
    'ubisoftgamelauncher', 'battlenet', 'xboxgames', 'itchio', 'emulation', 'roms',
]);

/** Normalise un nom de dossier pour la comparaison (casse et séparateurs ignorés). */
export function canonicalizeDirName(name: string): string {
    return name.toLowerCase().replace(/[\s._\-()[\]]/g, '');
}

/** Vrai si le dossier est un dossier technique, suffixe d'architecture inclus. */
export function isTechnicalDir(name: string): boolean {
    const canonical = canonicalizeDirName(name);
    if (canonical === '') return true;
    if (TECHNICAL_DIRS.has(canonical)) return true;

    const withoutArch = canonical.replace(/(?:x?(?:32|64)|32bit|64bit|bit)$/, '');
    return withoutArch !== canonical && withoutArch !== '' && TECHNICAL_DIRS.has(withoutArch);
}

/** Vrai si le segment est une racine de volume ("C:", partage UNC) et non un dossier. */
function isPathRoot(segment: string): boolean {
    return segment === '' || /^[a-z]:$/i.test(segment);
}

/**
 * Couche 3 — remonte au premier dossier parent du .exe qui ne soit pas un dossier
 * technique (bin, Bin32, Binaries/Win64, Release...) et prend son nom normalisé.
 * Retourne null si on atteint la racine du volume ou un dossier conteneur.
 */
function getFolderTitle(exePath: string): string | null {
    const parts = path.normalize(exePath).split(path.sep);
    // Le dernier segment est le .exe lui-même : on part de son dossier parent.
    let parentIndex = parts.length - 2;

    while (parentIndex >= 0 && !isPathRoot(parts[parentIndex]) && isTechnicalDir(parts[parentIndex])) {
        parentIndex--;
    }
    if (parentIndex < 0 || isPathRoot(parts[parentIndex])) return null;
    if (CONTAINER_DIRS.has(canonicalizeDirName(parts[parentIndex]))) return null;

    return normalizeTitle(parts[parentIndex]) || null;
}

/**
 * Motifs de numéro de version, appliqués AVANT que les séparateurs ne deviennent
 * des espaces : « v1.2.3 » n'est plus reconnaissable une fois les points effacés.
 *
 * Aucun de ces motifs ne touche un nombre isolé : « Fallout 4 », « Portal 2 » ou
 * « Cyberpunk 2077 » portent un numéro qui fait partie du titre.
 */
// \b ne convient pas ici : l'underscore est un caractère de mot, donc « Jeu_v1.05 »
// n'offre aucune frontière avant le « v ». On délimite explicitement sur
// « ni lettre ni chiffre ».
const VERSION_PATTERNS = [
    /(?<![a-z0-9])v\d+(?:[._]\d+)*(?![a-z0-9])/gi,              // v1, v1.2, v1_05
    /(?<![a-z0-9])\d+(?:[._]\d+)+(?![a-z0-9])/gi,               // 1.2, 1.0.5 — deux groupes minimum
    /(?<![a-z0-9])build[\s._-]*\d+(?:[._]\d+)*(?![a-z0-9])/gi,  // build 12345, build.2.7
];

/**
 * Normalise un nom brut en titre lisible : retire le numéro de version, remplace
 * les séparateurs (. _) par des espaces et nettoie ce que le retrait a laissé
 * derrière lui (parenthèses vides, tiret ou espace en fin de chaîne).
 */
export function normalizeTitle(raw: string): string {
    const withoutVersion = VERSION_PATTERNS.reduce(
        (value, pattern) => value.replace(pattern, ' '),
        raw,
    );

    return withoutVersion
        .replace(/[._]/g, ' ')
        .replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, '')   // délimiteurs vidés par le retrait
        .replace(/\s+/g, ' ')
        .replace(/[\s\-–—]+$/, '')                   // séparateur resté en fin de titre
        .trim();
}
