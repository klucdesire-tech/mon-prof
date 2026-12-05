// Code d'accès au tuteur : protège le crédit IA tant qu'il n'y a pas de vrais comptes élèves.
// Les codes valides sont dans la variable d'environnement MONPROF_CODES_ACCES (séparés par des virgules).
// - En production, sans code configuré, le tuteur est fermé (on ne laisse jamais le crédit ouvert par oubli).
// - En développement local, sans code configuré, le tuteur reste ouvert.
import { createHash, timingSafeEqual } from 'node:crypto';

export const ENTETE_CODE = 'x-code-acces';

function empreinte(v: string): Buffer {
  return createHash('sha256').update(v.trim().toUpperCase()).digest();
}

export function codesConfigures(): string[] {
  return (process.env.MONPROF_CODES_ACCES || '').split(',').map(c => c.trim()).filter(Boolean);
}

/** Compare le code reçu à chaque code configuré, en temps constant (ni la casse ni les espaces ne comptent). */
export function codeValide(recu: string | null): boolean {
  if (!recu) return false;
  const r = empreinte(recu);
  let ok = false;
  for (const c of codesConfigures()) if (timingSafeEqual(r, empreinte(c))) ok = true;
  return ok;
}

export type Verdict = { ok: true } | { ok: false; status: number; erreur: string; code: 'code_requis' | 'acces_ferme' | 'trop_essais' };

// Essais ratés par adresse IP (en mémoire : freine les essais au hasard sur une même instance).
const rates = new Map<string, number[]>();
const MAX_ECHECS_PAR_HEURE = 10;

export function verifierAcces(req: Request, ip: string): Verdict {
  const codes = codesConfigures();
  if (!codes.length) {
    if (process.env.NODE_ENV === 'production')
      return { ok: false, status: 503, code: 'acces_ferme', erreur: 'Le professeur n’est pas encore ouvert au public.' };
    return { ok: true };
  }
  const maintenant = Date.now();
  const recents = (rates.get(ip) || []).filter(t => maintenant - t < 3_600_000);
  if (recents.length >= MAX_ECHECS_PAR_HEURE)
    return { ok: false, status: 429, code: 'trop_essais', erreur: 'Trop de codes incorrects. Réessaie dans une heure.' };
  if (codeValide(req.headers.get(ENTETE_CODE))) return { ok: true };
  if (req.headers.get(ENTETE_CODE)) { recents.push(maintenant); rates.set(ip, recents); }
  if (rates.size > 5000) rates.clear();
  return { ok: false, status: 401, code: 'code_requis', erreur: req.headers.get(ENTETE_CODE) ? 'Ce code d’accès n’est pas valide.' : 'Entre ton code d’accès pour parler à ton professeur.' };
}
