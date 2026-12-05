// POST /api/tuteur — fait répondre Mon Prof (DeepSeek) et renvoie le texte au fil de l'eau.
import { configIA, consigneSysteme, depasseLimite, lireRequete } from '@/lib/tuteur';
import { verifierAcces } from '@/lib/acces';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function erreur(message: string, status: number) {
  return Response.json({ erreur: message }, { status });
}

export async function POST(req: Request) {
  // Le code d'accès est vérifié avant tout le reste.
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  const acces = verifierAcces(req, ip);
  if (!acces.ok) return Response.json({ erreur: acces.erreur, code: acces.code }, { status: acces.status });
  const cfg = configIA();
  if (!cfg.apiKey) return erreur('Le professeur n’est pas encore configuré sur ce serveur (clé IA manquante).', 503);
  if (depasseLimite(ip)) return erreur('Tu envoies beaucoup de messages : attends une minute avant de continuer.', 429);

  let body: unknown;
  try { body = await req.json(); } catch { return erreur('Requête invalide.', 400); }
  const lu = lireRequete(body);
  if ('erreur' in lu) return erreur(lu.erreur, 400);

  let amont: Response;
  try {
    amont = await fetch(cfg.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: 'system', content: consigneSysteme(lu.contexte) }, ...lu.messages],
        temperature: 0.3,
        max_tokens: cfg.maxTokens,
        stream: true,
      }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    return erreur('Le professeur ne répond pas pour le moment. Réessaie dans un instant.', 504);
  }
  if (!amont.ok || !amont.body) {
    console.error('[tuteur] DeepSeek a répondu', amont.status, (await amont.text().catch(() => '')).slice(0, 300));
    const msg = amont.status === 402
      ? 'Le professeur est momentanément indisponible (crédit IA épuisé).'
      : 'Le professeur est momentanément indisponible. Réessaie dans un instant.';
    return erreur(msg, 502);
  }

  // Le flux SSE de DeepSeek est converti en texte brut : seul le contenu de la réponse est transmis
  // (le raisonnement interne des modèles « pro » reste côté serveur).
  const decodeur = new TextDecoder();
  const encodeur = new TextEncoder();
  let reste = '';
  const flux = amont.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(morceau, ctrl) {
      reste += decodeur.decode(morceau, { stream: true });
      const lignes = reste.split('\n');
      reste = lignes.pop() || '';
      for (const ligne of lignes) {
        const l = ligne.trim();
        if (!l.startsWith('data:')) continue;
        const data = l.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const texte = JSON.parse(data)?.choices?.[0]?.delta?.content;
          if (texte) ctrl.enqueue(encodeur.encode(texte));
        } catch { /* ligne incomplète ou mal formée : ignorée */ }
      }
    },
  }));

  return new Response(flux, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
