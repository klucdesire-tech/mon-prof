// POST /api/acces — vérifie un code d'accès avant que l'élève l'enregistre (n'appelle pas l'IA).
import { verifierAcces } from '@/lib/acces';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  const v = verifierAcces(req, ip);
  if (!v.ok) return Response.json({ erreur: v.erreur, code: v.code }, { status: v.status });
  return Response.json({ ok: true });
}
