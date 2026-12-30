// ---------------------------------------------------------------------------
// Nettoyage d'un nom de dossier ou de fichier en titre lisible.
//
// N'importe rien : partagé par la bibliothèque et par electron/emulation/, qui
// doit rester exécutable sous Node seul.
// ---------------------------------------------------------------------------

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
