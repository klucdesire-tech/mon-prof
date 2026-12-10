// Programmes officiels ivoiriens : progressions annuelles 2026-2027 (secondaire)
// et programmes éducatifs (primaire), publiés par la DPFC (https://dpfc-ci.net).
// On n'en garde que les titres des leçons et le mois prévu, comme repère pour le tuteur.
import donnees from './programme.json';

export type Lecon = { t: string; m?: number; p?: string };
type Programme = Record<string, Record<string, Lecon[]>>;
const PROGRAMME = donnees as Programme;

export const SOURCE_PROGRAMME = 'Programmes officiels DPFC (Côte d’Ivoire), progressions 2026-2027';
export const SERIES = ['A', 'C', 'D'] as const;
export const avecSerie = (classe: string) => ['2nde', '1re', 'Tle'].includes(classe);

const MOIS = ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const nomMois = (m?: number) => (m ? MOIS[m] : '');

/** Leçons officielles d’une classe (et série au lycée) pour une matière, dans l’ordre de l’année. */
export function leconsPour(classe: string, serie: string | undefined, matiere: string): Lecon[] {
  const s = avecSerie(classe) ? (serie || 'C') : '';
  const cles = s ? [`${classe} ${s}`, `${classe} ${s}1`, `${classe} ${s}2`] : [classe];
  for (const k of cles) if (PROGRAMME[k]?.[matiere]?.length) return PROGRAMME[k][matiere];
  if (s) {
    // Autre série du même niveau quand la DPFC publie une progression commune.
    const voisine = Object.keys(PROGRAMME).find(k => k.startsWith(classe + ' ') && PROGRAMME[k][matiere]?.length);
    if (voisine) return PROGRAMME[voisine][matiere];
  }
  return [];
}

export const libelleLecon = (l: Lecon) => (l.p ? `${l.p} : ${l.t}` : l.t);

/** Leçons prévues ce mois-ci (vide pendant les vacances ou si les mois ne sont pas connus). */
export function leconsDuMois(lecons: Lecon[], date = new Date()): Lecon[] {
  const m = date.getMonth() + 1;
  return lecons.filter(l => l.m === m);
}
