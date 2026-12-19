// Affichage des réponses du tuteur : mise en forme simple (gras, italique, listes, titres, tableaux),
// formules mathématiques (KaTeX : $…$ dans la ligne, $$…$$ centrées) et figures (blocs ```figure).
// Aucun HTML venant du modèle n'est injecté tel quel : seul KaTeX produit du HTML, avec trust désactivé.
import katex from 'katex';
import type { ReactNode } from 'react';
import { Figure } from './figures';

function formule(tex: string, centre: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode: centre, throwOnError: false, trust: false, strict: 'ignore', maxSize: 20, maxExpand: 200, output: 'html' });
  } catch {
    return '';
  }
}
function Formule({ tex, centre }: { tex: string; centre?: boolean }) {
  const html = formule(tex, !!centre);
  if (!html) return <code>{tex}</code>;
  return centre ? <div className="math-bloc" dangerouslySetInnerHTML={{ __html: html }} /> : <span className="math" dangerouslySetInnerHTML={{ __html: html }} />;
}

// ---------- Dans la ligne : formules, gras, italique, code ----------
const RE_MATH = /\$\$([^$]+?)\$\$|\\\((.+?)\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g;
function emphase(t: string, cle: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\w)|`([^`]+)`/g;
  let i = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(t))) {
    if (m.index > i) out.push(t.slice(i, m.index));
    if (m[1] || m[2]) out.push(<strong key={cle + 'b' + k++}>{emphase(m[1] || m[2], cle + 'b' + k)}</strong>);
    else if (m[3]) out.push(<em key={cle + 'i' + k++}>{m[3]}</em>);
    else out.push(<code key={cle + 'c' + k++}>{m[4]}</code>);
    i = m.index + m[0].length;
  }
  if (i < t.length) out.push(t.slice(i));
  return out;
}
export function EnLigne({ texte, cle = 'l' }: { texte: string; cle?: string }) {
  const out: ReactNode[] = [];
  let i = 0, m: RegExpExecArray | null, k = 0;
  RE_MATH.lastIndex = 0;
  while ((m = RE_MATH.exec(texte))) {
    if (m.index > i) out.push(...emphase(texte.slice(i, m.index), `${cle}t${k}`));
    const tex = m[1] ?? m[2] ?? m[3] ?? '';
    out.push(<Formule key={`${cle}m${k}`} tex={tex} centre={!!m[1]} />);
    k++;
    i = m.index + m[0].length;
  }
  if (i < texte.length) out.push(...emphase(texte.slice(i), `${cle}t${k}`));
  return <>{out}</>;
}

// ---------- Blocs ----------
type Bloc =
  | { t: 'p'; lignes: string[] } | { t: 'titre'; texte: string } | { t: 'ul' | 'ol'; items: string[]; sous: Record<number, { t: 'ul' | 'ol'; items: string[] }> }
  | { t: 'math'; tex: string } | { t: 'figure'; source: string; fini: boolean } | { t: 'table'; lignes: string[][] };

export function decouperBlocs(src: string): Bloc[] {
  const L = src.replace(/\r/g, '').split('\n');
  const blocs: Bloc[] = [];
  let p: string[] = [];
  const finP = () => { if (p.length) blocs.push({ t: 'p', lignes: p }); p = []; };
  for (let i = 0; i < L.length; i++) {
    const l = L[i], tl = l.trim();
    const fence = /^```\s*(figure|json)?\s*$/i.exec(tl);
    if (fence) {
      finP();
      const corps: string[] = []; let j = i + 1;
      while (j < L.length && !/^```\s*$/.test(L[j].trim())) corps.push(L[j++]);
      const fini = j < L.length;
      // Un bloc de code non « figure » qui ne contient pas de JSON est affiché comme du texte.
      const source = corps.join('\n');
      if (fence[1] || /^\s*\{/.test(source)) blocs.push({ t: 'figure', source, fini });
      else blocs.push({ t: 'p', lignes: corps });
      i = j;
      continue;
    }
    if (tl.startsWith('$$') || tl.startsWith('\\[')) {
      finP();
      const ferme = tl.startsWith('$$') ? '$$' : '\\]';
      let contenu = tl.slice(2); let j = i;
      while (!contenu.includes(ferme) && j + 1 < L.length) contenu += '\n' + L[++j];
      const fin = contenu.indexOf(ferme);
      const tex = fin >= 0 ? contenu.slice(0, fin) : contenu;
      const reste = fin >= 0 ? contenu.slice(fin + 2).trim() : '';
      blocs.push({ t: 'math', tex });
      if (reste) p.push(reste);
      i = j;
      continue;
    }
    if (!tl) { finP(); continue; }
    const titre = /^#{1,4}\s+(.*)$/.exec(tl);
    if (titre) { finP(); blocs.push({ t: 'titre', texte: titre[1] }); continue; }
    if (/^\|.*\|$/.test(tl)) {
      finP();
      const rows: string[][] = []; let j = i;
      while (j < L.length && /^\|.*\|$/.test(L[j].trim())) { const r = L[j].trim().slice(1, -1).split('|').map(c => c.trim()); if (!r.every(c => /^:?-{2,}:?$/.test(c))) rows.push(r); j++; }
      blocs.push({ t: 'table', lignes: rows.slice(0, 30) });
      i = j - 1;
      continue;
    }
    const ul = /^[-*•]\s+(.*)$/.exec(tl), ol = /^(\d+)[.)]\s+(.*)$/.exec(tl);
    if (ul || ol) {
      finP();
      const type = ul ? 'ul' : 'ol'; const prec = blocs[blocs.length - 1];
      const item = ul ? ul[1] : ol![2];
      const indente = /^\s{2,}/.test(l);
      // Ligne indentée sous une liste : sous-liste de l'élément précédent (ex. étapes d'une explication).
      if (indente && prec && (prec.t === 'ul' || prec.t === 'ol')) {
        const n = prec.items.length - 1, s = prec.sous[n];
        if (s && s.t === type) s.items.push(item); else prec.sous[n] = { t: type, items: [item] };
        continue;
      }
      if (prec && prec.t === type) prec.items.push(item); else blocs.push({ t: type, items: [item], sous: {} });
      continue;
    }
    // Ligne qui prolonge un élément de liste (indentée) : on l'y rattache.
    const prec = blocs[blocs.length - 1];
    if (!p.length && prec && (prec.t === 'ul' || prec.t === 'ol') && /^\s{2,}/.test(l)) { prec.items[prec.items.length - 1] += ' ' + tl; continue; }
    p.push(l);
  }
  finP();
  return blocs;
}

/** Affiche une réponse du tuteur (ou d'un élève) avec formules et figures. */
export function Riche({ texte }: { texte: string }) {
  const blocs = decouperBlocs(texte);
  return (
    <div className="riche">
      {blocs.map((b, i) => {
        const k = 'b' + i;
        switch (b.t) {
          case 'p': return <p key={k}>{b.lignes.map((l, j) => <span key={j}>{j > 0 && <br />}<EnLigne texte={l} cle={`${k}-${j}`} /></span>)}</p>;
          case 'titre': return <p key={k} className="riche-titre"><EnLigne texte={b.texte} cle={k} /></p>;
          case 'ul': case 'ol': {
            const Liste = b.t;
            return <Liste key={k}>{b.items.map((it, j) => { const s = b.sous[j]; const Sous = s?.t || 'ul'; return <li key={j}><EnLigne texte={it} cle={`${k}-${j}`} />{s && <Sous>{s.items.map((x, n) => <li key={n}><EnLigne texte={x} cle={`${k}-${j}-${n}`} /></li>)}</Sous>}</li>; })}</Liste>;
          }
          case 'math': return <Formule key={k} tex={b.tex} centre />;
          case 'figure': return b.fini ? <Figure key={k} source={b.source} /> : <div key={k} className="fig-attente">✏️ Le professeur dessine une figure…</div>;
          case 'table': {
            const [tete, ...corps] = b.lignes;
            return <div key={k} className="riche-table"><table><thead><tr>{(tete || []).map((c, j) => <th key={j}><EnLigne texte={c} cle={`${k}h${j}`} /></th>)}</tr></thead><tbody>{corps.map((r, j) => <tr key={j}>{r.map((c, n) => <td key={n}><EnLigne texte={c} cle={`${k}${j}-${n}`} /></td>)}</tr>)}</tbody></table></div>;
          }
        }
      })}
    </div>
  );
}
