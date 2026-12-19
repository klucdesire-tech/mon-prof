// Lecture des devoirs en photo : réglages, contrôle des images reçues et consigne du modèle de vision.

export function configLecture() {
  return {
    apiKey: process.env.OPENROUTER_API_KEY || process.env.MONPROF_VISION_API_KEY || '',
    baseUrl: process.env.MONPROF_VISION_BASE_URL || 'https://openrouter.ai/api/v1/chat/completions',
    model: process.env.MONPROF_VISION_MODEL || 'anthropic/claude-haiku-5.5',
  };
}

export const LECTURE = {
  imagesMax: 4,
  octetsParImage: 1_100_000, // après compression côté navigateur (~1600 px, JPEG) ; Vercel limite une requête à 4,5 Mo
  parHeure: 30,              // photos lues par adresse IP et par heure
};

/** Marqueurs qui entourent la lecture d'un devoir dans le message de l'élève (affichage et consigne). */
export const DEBUT_DEVOIR = '<<<DEVOIR';
export const FIN_DEVOIR = 'DEVOIR>>>';

const lus = new Map<string, number[]>();
export function depasseLimiteLecture(ip: string, n = 1, maintenant = Date.now()): boolean {
  const recents = (lus.get(ip) || []).filter(t => maintenant - t < 3_600_000);
  if (recents.length + n > LECTURE.parHeure) return true;
  for (let i = 0; i < n; i++) recents.push(maintenant);
  lus.set(ip, recents);
  if (lus.size > 5000) lus.clear();
  return false;
}

export function lireImages(body: unknown): { images: string[]; matiere: string } | { erreur: string } {
  const b = (body || {}) as { images?: unknown; matiere?: unknown };
  if (!Array.isArray(b.images) || !b.images.length) return { erreur: 'Aucune photo reçue.' };
  if (b.images.length > LECTURE.imagesMax) return { erreur: `Envoie ${LECTURE.imagesMax} pages au plus à la fois.` };
  const images: string[] = [];
  for (const im of b.images) {
    if (typeof im !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(im)) return { erreur: 'Format de photo non accepté (JPEG, PNG ou WebP).' };
    if (im.length * 0.75 > LECTURE.octetsParImage) return { erreur: 'Photo trop lourde.' };
    images.push(im);
  }
  const matiere = typeof b.matiere === 'string' ? b.matiere.slice(0, 40).replace(/[^\p{L}\s'-]/gu, '') : '';
  return { images, matiere };
}

export const CONSIGNE_LECTURE = `Tu recopies fidèlement des devoirs d'élèves (Côte d'Ivoire, du primaire au lycée) photographiés au téléphone : énoncé imprimé ou manuscrit, et réponses écrites par l'élève.
Règles :
- Recopie, ne résous rien, ne corrige rien, ne commente pas. Garde les fautes et les erreurs de calcul de l'élève telles quelles.
- Structure ta sortie ainsi :
## Énoncé
(texte de l'exercice, numéros de questions conservés)
## Travail de l'élève
(ce que l'élève a écrit, question par question ; « (aucune réponse) » s'il n'a rien écrit ; omets la section s'il n'y a que l'énoncé)
- Mathématiques et sciences en LaTeX : $...$ dans la ligne, $$...$$ pour un calcul sur sa ligne.
- Figure, schéma, graphique ou tableau : décris-le précisément entre crochets (ex. [Figure : triangle ABC rectangle en A, AB = 4 cm, AC = 3 cm]) ; recopie les tableaux en Markdown.
- Passage illisible : écris [illisible]. N'invente jamais un mot ou un nombre.
- Si l'image ne contient pas de devoir scolaire, réponds seulement : [Pas de devoir lisible sur cette photo].`;
