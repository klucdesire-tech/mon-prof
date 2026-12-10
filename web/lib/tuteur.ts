// Logique serveur du tuteur : configuration DeepSeek, consigne système, garde-fous.
// Ce module n'est importé que par la route /api/tuteur : la clé ne quitte jamais le serveur.
import { PROMPT_MON_PROF } from './prompt.generated';
import { avecSerie, leconsDuMois, leconsPour, libelleLecon, nomMois, SERIES } from './programme';

export type Role = 'user' | 'assistant';
export type TuteurMessage = { role: Role; content: string };
export type Contexte = { prenom: string; classe: string; serie: string; matiere: string; lecon: string; mode: 'ecrit' | 'oral'; diagnostic: { score: number; aRevoir: string[] } | null };

export const LIMITES = {
  messages: 30,          // on n'envoie que les derniers échanges
  caracteresMessage: 4000,
  caracteresTotal: 40000,
  requetesParMinute: 20, // par adresse IP, pour protéger le crédit
};

export function configIA() {
  const apiKey = process.env.DEEPSEEK_API_KEY || process.env.MONPROF_API_KEY || '';
  const model = process.env.MONPROF_MODEL || 'deepseek-flash';
  return {
    apiKey,
    baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/chat/completions',
    model,
    // Les modèles à raisonnement (« pro ») renvoient un contenu vide si max_tokens est trop bas.
    maxTokens: model.includes('pro') ? 8000 : 4000,
  };
}

function propre(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '';
}

function lireDiagnostic(v: unknown): Contexte['diagnostic'] {
  if (!v || typeof v !== 'object') return null;
  const d = v as Record<string, unknown>;
  const score = typeof d.score === 'number' && Number.isFinite(d.score) ? Math.round(Math.min(100, Math.max(0, d.score))) : null;
  if (score === null) return null;
  const aRevoir = Array.isArray(d.aRevoir) ? d.aRevoir.map(x => propre(x, 80)).filter(Boolean).slice(0, 8) : [];
  return { score, aRevoir };
}

/** Valide le corps reçu du navigateur. Renvoie une erreur lisible ou les données nettoyées. */
export function lireRequete(body: unknown): { erreur: string } | { contexte: Contexte; messages: TuteurMessage[] } {
  if (!body || typeof body !== 'object') return { erreur: 'Requête invalide.' };
  const b = body as Record<string, unknown>;
  const contexte: Contexte = {
    prenom: propre(b.prenom, 40) || 'Apprenant',
    classe: propre(b.classe, 40),
    serie: (SERIES as readonly string[]).includes(propre(b.serie, 2)) ? propre(b.serie, 2) : '',
    matiere: propre(b.matiere, 60) || 'Mathématiques',
    lecon: propre(b.lecon, 200),
    mode: b.mode === 'oral' ? 'oral' : 'ecrit',
    diagnostic: lireDiagnostic(b.diagnostic),
  };
  if (!Array.isArray(b.messages)) return { erreur: 'Aucun message à traiter.' };
  let messages: TuteurMessage[] = b.messages
    .filter((m): m is { role: Role; content: string } =>
      !!m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({ role: m.role, content: propre(m.content, LIMITES.caracteresMessage) }))
    .filter(m => m.content)
    .slice(-LIMITES.messages);
  // L'API attend un échange qui commence par l'élève : on retire l'accueil affiché localement.
  while (messages.length && messages[0].role !== 'user') messages = messages.slice(1);
  while (messages.reduce((n, m) => n + m.content.length, 0) > LIMITES.caracteresTotal && messages.length > 1) {
    messages = messages.slice(2);
    while (messages.length && messages[0].role !== 'user') messages = messages.slice(1);
  }
  if (!messages.length || messages[messages.length - 1].role !== 'user') return { erreur: 'Le dernier message doit venir de l’élève.' };
  return { contexte, messages };
}

/** Repères du programme officiel ivoirien pour la classe et la matière de l'élève. */
export function blocProgramme(c: Contexte, date = new Date()): string {
  const lecons = leconsPour(c.classe, c.serie, c.matiere);
  if (!lecons.length) return '';
  const classe = c.classe + (avecSerie(c.classe) && c.serie ? ' ' + c.serie : '');
  const liste = lecons.slice(0, 45).map(l => `- ${libelleLecon(l)}${l.m ? ` (${nomMois(l.m)})` : ''}`).join('\n');
  const choisie = lecons.find(l => libelleLecon(l) === c.lecon);
  const duMois = leconsDuMois(lecons, date);
  return `## PROGRAMME OFFICIEL (DPFC, Côte d'Ivoire)
Leçons de ${c.matiere} en ${classe}, dans l'ordre de l'année${lecons.some(l => l.m) ? ' (mois prévu entre parenthèses)' : ''} :
${liste}
${choisie ? `\nLeçon choisie par l'élève pour cette séance : « ${libelleLecon(choisie)} ». Commence par elle et reste dessus tant que l'élève ne change pas de sujet.\n` : ''}${duMois.length ? `\nCe mois-ci (${nomMois(date.getMonth() + 1)}), la classe étudie normalement : ${duMois.map(libelleLecon).join(' ; ')}.\n` : ''}
Utilise ces repères :
- Emploie le vocabulaire, les notions et le niveau de ces leçons.
- N'utilise pas de notion prévue plus tard dans l'année ou dans une classe supérieure, sauf si l'élève la demande ; dans ce cas, dis-lui que c'est une notion de plus tard.
- Cette liste ne donne que les titres : n'invente pas le contenu officiel d'une leçon et ne cite pas de document.
`;
}

export function consigneSysteme(c: Contexte, date = new Date()): string {
  const programme = blocProgramme(c, date);
  return `${PROMPT_MON_PROF}

## CONTEXTE DE LA SÉANCE
- Prénom de l'apprenant : ${c.prenom}
- Classe : ${c.classe || 'non précisée'}${avecSerie(c.classe) && c.serie ? ` (série ${c.serie})` : ''}
- Programme de référence : système scolaire ivoirien (sauf indication contraire de l'élève)
- Matière choisie : ${c.matiere}
- Mode : ${c.mode === 'oral' ? 'oral (tes réponses sont lues à voix haute, l\'élève répond au micro)' : 'écrit (chat sur téléphone ou ordinateur)'}
${c.diagnostic ? `- Diagnostic de départ en ${c.matiere} : ${c.diagnostic.score} % de bonnes réponses${c.diagnostic.aRevoir.length ? ` ; notions à revoir : ${c.diagnostic.aRevoir.join(', ')}. Quand l'occasion se présente, vérifie et consolide ces notions, sans le rappeler à l'élève à chaque message` : ' ; aucune erreur'}.\n` : ''}${programme ? '\n' + programme : ''}
${c.mode === 'oral' ? `## FORME DES RÉPONSES (oral)
- Réponses très courtes : 2 à 4 phrases, 60 mots au plus. Une seule idée à la fois.
- Aucune formule écrite ni symbole : dis les calculs en mots (« trois quarts plus un quart égale un »).
- Pas de liste, pas de titre, pas d'émoji : uniquement des phrases naturelles, comme un professeur qui parle.
- Termine presque toujours par une question simple à laquelle l'élève peut répondre à voix haute.
- L'élève parle au micro : sa phrase peut contenir des erreurs de transcription ; devine le sens et, en cas de doute, fais-lui répéter.` : `## FORME DES RÉPONSES (écrit)
- Réponses courtes : une idée à la fois, 120 mots au plus sauf si l'élève demande une explication détaillée.
- Termine le plus souvent par une question ou un petit exercice pour faire réfléchir l'élève.
- Texte simple : pas de tableau, pas de LaTeX. Écris les calculs en clair (ex. 3/4 + 1/4 = 4/4 = 1, x² , √2).`}
- Si la question sort du cadre scolaire, ramène gentiment l'élève vers ses apprentissages.`;
}

// Limitation de débit en mémoire (suffisant pour une instance ; à remplacer par un stockage partagé en production).
const fenetres = new Map<string, number[]>();
export function depasseLimite(ip: string, maintenant = Date.now()): boolean {
  const recents = (fenetres.get(ip) || []).filter(t => maintenant - t < 60_000);
  recents.push(maintenant);
  fenetres.set(ip, recents);
  if (fenetres.size > 5000) fenetres.clear();
  return recents.length > LIMITES.requetesParMinute;
}
