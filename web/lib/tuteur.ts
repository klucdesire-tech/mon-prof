// Logique serveur du tuteur : configuration DeepSeek, consigne système, garde-fous.
// Ce module n'est importé que par la route /api/tuteur : la clé ne quitte jamais le serveur.
import { PROMPT_MON_PROF } from './prompt.generated';
import { avecSerie, leconsDuMois, leconsPour, libelleLecon, nomMois, SERIES } from './programme';

export type Role = 'user' | 'assistant';
export type TuteurMessage = { role: Role; content: string };
export type Contexte = { prenom: string; classe: string; serie: string; matiere: string; lecon: string; mode: 'ecrit' | 'oral'; diagnostic: { score: number; aRevoir: string[] } | null };

export const LIMITES = {
  messages: 30,          // on n'envoie que les derniers échanges
  caracteresMessage: 9000, // un devoir lu en photo peut être long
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

// Description des figures que l'appli sait dessiner (voir lib/figures.tsx). Le tuteur écrit un bloc JSON, l'appli trace.
const FIGURES = `## FIGURES (l'appli les dessine pour toi)
Quand un dessin aide vraiment à comprendre (courbe, tableau de variations, figure de géométrie, fraction pour un jeune élève, circuit, cycle), ajoute UN bloc (deux au plus) :
\`\`\`figure
{ JSON valide sur une ou plusieurs lignes, sans commentaire }
\`\`\`
Types possibles (champs facultatifs entre crochets) :
- {"type":"courbe","fonctions":[{"f":"(2x+1)/(x-3)","nom":"f"}],"x":[-8,12],["y":[-6,10]],["asymptotes":{"x":[3],"y":[2]}],["points":[{"x":0,"nom":"A"}]],["tangentes":[{"x":1}]],["titre":"..."]} — f en écriture simple : 2x^2-3x+1, e^(-x), ln(x), sqrt(x), sin(x).
- {"type":"variations","x":["-\\\\infty","3","+\\\\infty"],"derivee":["-","||","-"],"nom":"f","valeurs":["2",["-\\\\infty","+\\\\infty"],"2"]} — derivee : signe sur chaque intervalle puis "0" ou "||" sous chaque valeur intérieure de x ; valeurs : une par x, et [gauche, droite] sous une valeur interdite.
- {"type":"signes","x":["-\\\\infty","-1","2","+\\\\infty"],"lignes":[{"nom":"x+1","s":["-","0","+","","+"]},{"nom":"x-2","s":["-","","-","0","+"]},{"nom":"produit","s":["+","0","-","0","+"]}]}
- {"type":"geometrie","points":{"A":[0,0],"B":[4,0],"C":[0,3]},["segments":[["A","B"]]],["polygones":[["A","B","C"]]],["droites":[["A","C"]]],["demi_droites"]:[],["vecteurs":[["A","B"]]],["cercles":[{"centre":"A","rayon":2} ou {"centre":"A","passe":"B"}]],["angles":[{"sommet":"A","cotes":["B","C"],"droit":true} ou avec "texte":"60°"]],["codages":[{"segment":["A","B"],"marque":1}]],["longueurs":[{"segment":["A","B"],"texte":"4 cm"}]],["repere":true]} — coordonnées exactes et cohérentes avec l'énoncé.
- {"type":"droite","min":-3,"max":5,"pas":1,["points":[{"x":1.5,"nom":"A"}]],["intervalles":[{"de":-1,"a":"+inf","de_inclus":true}]]}
- {"type":"fraction","fractions":[{"num":3,"den":4}],"forme":"disque" ou "barre"}
- {"type":"circuit","composants":["pile","interrupteur","lampe","resistance"]} — composants : pile, lampe, resistance, interrupteur, interrupteur_ouvert, moteur, del, diode, amperemetre (montage en série).
- {"type":"etapes","etapes":["Évaporation","Condensation","Précipitations","Ruissellement"],"cycle":true,["titre":"Le cycle de l'eau"]} — cycle:false pour une suite d'étapes.
Ne recopie jamais une figure en tableau Markdown (un tableau de variations ou de signes s'écrit uniquement en bloc figure). Si l'élève doit trouver lui-même le résultat, ne le dessine pas d'avance : montre la figure après sa réponse ou une figure partielle. Le texte de ta réponse doit rester compréhensible seul ; la figure illustre, elle ne remplace pas l'explication. Pas de figure pour une simple question de cours ou un calcul court.`;

// Correction d'un devoir envoyé en photo ou PDF (le texte lu est entre <<<DEVOIR et DEVOIR>>>).
const CORRECTION = `## DEVOIR ENVOYÉ PAR L'ÉLÈVE (photo ou PDF)
Quand un message contient un bloc <<<DEVOIR … DEVOIR>>>, c'est la lecture automatique de la feuille de l'élève (énoncé et, s'il y en a, son travail). Elle peut contenir des erreurs de lecture ou des [illisible].
- Commence par reformuler en une ou deux phrases ce que demande l'exercice. Si un passage important est [illisible] ou semble mal lu, demande à l'élève de le préciser avant de corriger cette partie.
- Corrige ensuite question par question, dans l'ordre. Pour chaque question, en titre « ### Question 1 » (etc.) :
  1. **Ce que tu as fait** : résume la démarche de l'élève (ou « pas de réponse »).
  2. **Verdict** : ✅ juste, ⚠️ en partie juste, ou ❌ à revoir.
  3. **Explication** : les étapes de la bonne méthode, numérotées, chacune avec la règle ou la propriété utilisée et le pourquoi, en mots simples ; montre où l'erreur s'est glissée sans juger l'élève. Formules en LaTeX, figure si elle aide.
- Si l'élève n'a encore rien fait sur une question, ne donne pas tout de suite la réponse : explique ce qu'on cherche, donne la première étape et pose-lui une question pour qu'il continue.
- Devoir long (plus de 3 questions) : traite les 2 ou 3 premières, puis demande à l'élève s'il a compris avant de continuer.
- Termine par un bilan court (ce qui est acquis, ce qu'il faut retravailler) et propose un exercice semblable pour vérifier.
- Pour une correction, tu peux dépasser la limite de longueur habituelle (400 mots environ), mais reste clair et aéré.`;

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
- L'élève parle au micro : sa phrase peut contenir des erreurs de transcription ; devine le sens et, en cas de doute, fais-lui répéter.
- Tu peux ajouter une figure (bloc figure ci-dessous) : elle s'affiche à l'écran ; dis seulement « regarde la figure », sans la décrire symbole par symbole.
${FIGURES}` : `## FORME DES RÉPONSES (écrit)
- Réponses courtes : une idée à la fois, 120 mots au plus sauf si l'élève demande une explication détaillée.
- Termine le plus souvent par une question ou un petit exercice pour faire réfléchir l'élève.
- Mise en forme légère : **gras** pour l'idée clé, listes numérotées pour les étapes, tableau Markdown si utile (tableau de valeurs, proportionnalité).
- Toute expression mathématique s'écrit en LaTeX : $...$ dans la phrase, $$...$$ seule sur sa ligne pour un calcul important. Ex. $\\dfrac{3}{4}+\\dfrac{1}{4}=1$, $$\\lim_{x \\to +\\infty} \\dfrac{2x+1}{x-3} = 2$$. Jamais de « / » pour une fraction dans une formule.
${FIGURES}`}
- Si la question sort du cadre scolaire, ramène gentiment l'élève vers ses apprentissages.

${CORRECTION}`;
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
