// ---------------------------------------------------------------------------
// Clé de correspondance d'un titre — partagée par le script de sync, qui la
// calcule pour chaque nom IGDB, et par l'app, qui la calcule pour le titre
// détecté. Les deux côtés doivent produire exactement la même chaîne : toute
// modification ici impose de régénérer la base (et d'incrémenter SCHEMA_VERSION).
//
// Ce module n'importe rien : Node l'exécute tel quel depuis scripts/.
// ---------------------------------------------------------------------------

// « Heroes of Might and Magic 4 » et « ... IV » doivent partager leur clé.
// I et X ne sont pas convertis : isolés, ce sont aussi des mots ou des lettres
// de titre (« I Am Bread », « Mega Man X »).
const ROMAN_NUMERALS: Record<string, string> = {
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  xi: '11',
  xii: '12',
  xiii: '13',
  xiv: '14',
  xv: '15',
  xvi: '16',
}

/**
 * Réduit un titre à sa forme comparable : sans accents ni casse, ponctuation
 * remplacée par des espaces, « & » lu « and », chiffres romains en arabes.
 */
export function toMatchKey(title: string): string {
  return title
    // Avant NFKD, qui les développerait en lettres : « SPORE™ » donnerait « sporetm ».
    .replace(/[™®©℠]/g, '')
    .normalize('NFKD')
    // Accents latins seulement : le dakuten japonais est aussi un signe
    // combinant, et le retirer changerait la syllabe (ジ → シ).
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    // Supprimée plutôt qu'espacée : « Fortune's » doit donner « fortunes », pas « fortune s ».
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .map((word) => ROMAN_NUMERALS[word] ?? word)
    .join(' ')
}
