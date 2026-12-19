// POST /api/lecture — lit la photo d'un devoir (énoncé + travail de l'élève) et la recopie en texte.
// DeepSeek ne voit pas les images : un modèle de vision (via OpenRouter) recopie fidèlement la feuille,
// sans rien résoudre ; c'est ensuite Mon Prof (DeepSeek) qui corrige à partir de ce texte.
import { verifierAcces } from '@/lib/acces';
import { CONSIGNE_LECTURE, configLecture, depasseLimiteLecture, lireImages } from '@/lib/lecture';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function erreur(message: string, status: number) {
  return Response.json({ erreur: message }, { status });
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  const acces = verifierAcces(req, ip);
  if (!acces.ok) return Response.json({ erreur: acces.erreur, code: acces.code }, { status: acces.status });
  const cfg = configLecture();
  if (!cfg.apiKey) return erreur('La lecture des photos n’est pas encore activée. En attendant, recopie ton exercice dans le message.', 503);

  let body: unknown;
  try { body = await req.json(); } catch { return erreur('Envoi invalide.', 400); }
  const lu = lireImages(body);
  if ('erreur' in lu) return erreur(lu.erreur, 400);
  if (depasseLimiteLecture(ip, lu.images.length)) return erreur('Tu as envoyé beaucoup de photos : attends un peu avant d’en envoyer d’autres.', 429);

  let r: Response;
  try {
    r = await fetch(cfg.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}`, 'X-Title': 'Mon Prof' },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        max_tokens: 3000,
        messages: [
          { role: 'system', content: CONSIGNE_LECTURE },
          { role: 'user', content: [
            { type: 'text', text: `Recopie ${lu.images.length > 1 ? `ces ${lu.images.length} pages` : 'cette page'}${lu.matiere ? ` (matière : ${lu.matiere})` : ''}.` },
            ...lu.images.map(url => ({ type: 'image_url', image_url: { url } })),
          ] },
        ],
      }),
      signal: AbortSignal.timeout(55_000),
    });
  } catch {
    return erreur('La lecture de la photo a pris trop de temps. Réessaie avec une photo plus nette ou moins de pages.', 504);
  }
  if (!r.ok) {
    console.error('[lecture] fournisseur', r.status, (await r.text().catch(() => '')).slice(0, 300));
    return erreur(r.status === 402 ? 'La lecture des photos est momentanément indisponible (crédit épuisé).' : 'Je n’ai pas pu lire la photo. Réessaie dans un instant.', 502);
  }
  const j = await r.json().catch(() => null) as { choices?: { message?: { content?: string } }[] } | null;
  const texte = (j?.choices?.[0]?.message?.content || '').trim().slice(0, 7000);
  if (!texte) return erreur('Je n’ai rien pu lire sur cette photo. Prends-la bien à plat, avec de la lumière.', 422);
  return Response.json({ texte });
}
