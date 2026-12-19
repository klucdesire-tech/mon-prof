// Préparation des devoirs envoyés par l'élève, dans le navigateur : photos réduites et compressées,
// pages de PDF converties en images. Rien n'est stocké : les images partent seulement vers /api/lecture.

const COTE_MAX = 1600;        // assez pour lire une écriture d'élève
const OCTETS_VISES = 650_000; // 4 pages restent sous la limite d'envoi de Vercel
export const PAGES_MAX = 4;

function versJpeg(canvas: HTMLCanvasElement): string {
  let q = 0.82, url = canvas.toDataURL('image/jpeg', q);
  while (url.length * 0.75 > OCTETS_VISES && q > 0.45) { q -= 0.1; url = canvas.toDataURL('image/jpeg', q); }
  return url;
}

function dessiner(source: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, COTE_MAX / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

async function photo(fichier: File): Promise<string> {
  const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => null);
  if (bitmap) { const url = versJpeg(dessiner(bitmap, bitmap.width, bitmap.height)); bitmap.close(); return url; }
  // Repli pour les navigateurs anciens.
  const src = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
    return versJpeg(dessiner(img, img.naturalWidth, img.naturalHeight));
  } finally { URL.revokeObjectURL(src); }
}

async function pdf(fichier: File, place: number): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, place); n++) {
    const page = await doc.getPage(n);
    const v0 = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: COTE_MAX / Math.max(v0.width, v0.height) });
    const c = document.createElement('canvas');
    c.width = Math.round(viewport.width); c.height = Math.round(viewport.height);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    pages.push(versJpeg(c));
  }
  await doc.destroy();
  return pages;
}

/** Transforme les fichiers choisis en images prêtes à l'envoi (PAGES_MAX au total). */
export async function preparerPieces(fichiers: File[], dejaLa: number): Promise<{ images: string[]; erreur?: string }> {
  const images: string[] = [];
  let erreur: string | undefined;
  for (const f of fichiers) {
    const place = PAGES_MAX - dejaLa - images.length;
    if (place <= 0) { erreur = `${PAGES_MAX} pages au plus par devoir.`; break; }
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        if (f.size > 20_000_000) { erreur = 'Ce PDF est trop lourd (20 Mo au plus).'; continue; }
        images.push(...await pdf(f, place));
      } else if (f.type.startsWith('image/')) {
        if (f.size > 25_000_000) { erreur = 'Cette photo est trop lourde.'; continue; }
        images.push(await photo(f));
      } else erreur = 'Envoie une photo (JPEG, PNG) ou un PDF.';
    } catch {
      erreur = `Je n’ai pas pu ouvrir « ${f.name.slice(0, 40)} ».`;
    }
  }
  return { images, erreur };
}
