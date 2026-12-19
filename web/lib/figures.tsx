// Figures pédagogiques dessinées par l'appli à partir d'une description JSON écrite par le tuteur.
// Le tuteur ne produit jamais d'image ni de code : il décrit (« courbe de (2x+1)/(x-3) entre -10 et 10 »)
// et ces composants tracent proprement en SVG. Une description invalide affiche un message discret.
import { useId, type ReactNode } from 'react';
import { compiler } from './expr';

type Obj = Record<string, unknown>;
const COULEURS = ['#7357d8', '#e0703c', '#1d9a6c', '#d6457a'];
const ENCRE = '#192944', GRILLE = '#e8edf4', DOUX = '#77849a';

// ---------- Outils ----------
const num = (v: unknown, def: number) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(',', '.'))) ? Number(v.replace(',', '.')) : def);
const str = (v: unknown, max = 40) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 40) : []);
/** Texte lisible dans un SVG : on convertit les écritures LaTeX courantes en symboles. */
export function texteMath(v: unknown, max = 40): string {
  return str(v, 120)
    .replace(/\$/g, '')
    .replace(/\\dfrac|\\tfrac/g, '\\frac')
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√$1')
    .replace(/[+]?\\infty|\+?inf(ini)?\b|\+∞/gi, m => (m.startsWith('+') ? '+∞' : '∞'))
    .replace(/-\s*∞/g, '−∞').replace(/^-/, '−')
    .replace(/\\pi/g, 'π').replace(/\\times/g, '×').replace(/\\leq?/g, '≤').replace(/\\geq?/g, '≥')
    .replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/\\[a-z]+/gi, '').replace(/[{}]/g, '')
    .slice(0, max);
}
function pasJoli(etendue: number, cible = 8): number {
  const brut = etendue / cible, p = Math.pow(10, Math.floor(Math.log10(brut))), r = brut / p;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
}
const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : String(Math.round(v * 1000) / 1000).replace('.', ',').replace('-', '−'));

function Cadre({ titre, children, vb, label }: { titre?: string; children: ReactNode; vb: string; label: string }) {
  return (
    <figure className="fig">
      <svg viewBox={vb} role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="fl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={ENCRE} /></marker>
          <marker id="flv" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={COULEURS[0]} /></marker>
        </defs>
        {children}
      </svg>
      {titre && <figcaption>{titre}</figcaption>}
    </figure>
  );
}

// ---------- Courbes de fonctions ----------
function Courbe({ s }: { s: Obj }) {
  const W = 480, H = 330, M = 30;
  const clip = 'z' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const brutes = Array.isArray(s.fonctions) ? s.fonctions : s.f ? [{ f: s.f, nom: s.nom }] : [];
  const fonctions = brutes.slice(0, 4).map((b, i) => {
    const o = (typeof b === 'string' ? { f: b } : (b as Obj)) || {};
    return { f: compiler(str(o.f, 200)), nom: str(o.nom, 12) || (brutes.length > 1 ? `f${i + 1}` : 'f'), couleur: COULEURS[i % 4] };
  }).filter(f => f.f) as { f: (x: number) => number; nom: string; couleur: string }[];
  if (!fonctions.length) return <Illisible quoi="la courbe" />;
  const xr = liste(s.x);
  let x0 = num(xr[0], -5), x1 = num(xr[1], 5);
  if (!(x1 > x0) || x1 - x0 > 1e4) { x0 = -5; x1 = 5; }
  const N = 700, pas = (x1 - x0) / N;
  const echant = fonctions.map(f => Array.from({ length: N + 1 }, (_, k) => { const x = x0 + k * pas; const y = f.f(x); return [x, y] as [number, number]; }));
  const yr = liste(s.y);
  let y0: number, y1: number;
  if (yr.length === 2 && num(yr[1], 0) > num(yr[0], 0)) { y0 = num(yr[0], -5); y1 = num(yr[1], 5); }
  else {
    const ys = echant.flat().map(p => p[1]).filter(Number.isFinite).sort((a, b) => a - b);
    if (!ys.length) return <Illisible quoi="la courbe" />;
    const bas = ys[Math.floor(ys.length * 0.04)], haut = ys[Math.floor(ys.length * 0.96)];
    const marge = Math.max((haut - bas) * 0.15, 0.5);
    y0 = bas - marge; y1 = haut + marge;
    if (y0 > 0 && y0 < (y1 - y0) * 0.6) y0 = -marge; // garder l'axe des abscisses visible quand il est proche
    if (y1 < 0 && -y1 < (y1 - y0) * 0.6) y1 = marge;
  }
  const sx = (x: number) => M + ((x - x0) / (x1 - x0)) * (W - 2 * M);
  const sy = (y: number) => H - M - ((y - y0) / (y1 - y0)) * (H - 2 * M);
  const R = y1 - y0;
  const chemins = echant.map(pts => {
    let d = '', ouvert = false, prec: number | null = null;
    for (const [x, y] of pts) {
      const valide = Number.isFinite(y) && y > y0 - 3 * R && y < y1 + 3 * R && (prec === null || Math.abs(y - prec) < R * 1.2);
      if (valide) { d += `${ouvert ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`; ouvert = true; } else ouvert = false;
      prec = Number.isFinite(y) ? y : null;
    }
    return d;
  });
  const px = pasJoli(x1 - x0), py = pasJoli(y1 - y0, 6);
  const gx: number[] = [], gy: number[] = [];
  for (let v = Math.ceil(x0 / px) * px; v <= x1 + 1e-9; v += px) gx.push(v);
  for (let v = Math.ceil(y0 / py) * py; v <= y1 + 1e-9; v += py) gy.push(v);
  const axeX = y0 <= 0 && y1 >= 0 ? sy(0) : H - M, axeY = x0 <= 0 && x1 >= 0 ? sx(0) : M;
  const asy = (s.asymptotes as Obj) || {};
  const points = liste(s.points).map(p => p as Obj).filter(p => p && typeof p === 'object');
  const tangentes = liste(s.tangentes).map(t => t as Obj).filter(t => t && typeof t === 'object');
  // Étiquette de chaque courbe : sur le dernier point visible, côté droit.
  const etiquettes = echant.map(pts => { for (let k = pts.length - 1; k > 0; k -= 5) { const [x, y] = pts[k]; if (Number.isFinite(y) && y > y0 && y < y1) return [sx(x), sy(y)]; } return null; });
  return (
    <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label={`Courbe de ${fonctions.map(f => f.nom).join(', ')}`}>
      <clipPath id={clip}><rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} /></clipPath>
      {gx.map(v => <line key={'gx' + v} x1={sx(v)} x2={sx(v)} y1={M} y2={H - M} stroke={GRILLE} />)}
      {gy.map(v => <line key={'gy' + v} y1={sy(v)} y2={sy(v)} x1={M} x2={W - M} stroke={GRILLE} />)}
      <line x1={M - 6} x2={W - M + 10} y1={axeX} y2={axeX} stroke={ENCRE} markerEnd="url(#fl)" />
      <line y1={H - M + 6} y2={M - 10} x1={axeY} x2={axeY} stroke={ENCRE} markerEnd="url(#fl)" />
      {gx.filter(v => Math.abs(v) > 1e-9).map(v => <text key={'tx' + v} x={sx(v)} y={axeX + 14} className="fig-petit" textAnchor="middle">{fmt(v)}</text>)}
      {gy.filter(v => Math.abs(v) > 1e-9).map(v => <text key={'ty' + v} x={axeY - 5} y={sy(v) + 4} className="fig-petit" textAnchor="end">{fmt(v)}</text>)}
      <text x={axeY - 5} y={axeX + 14} className="fig-petit" textAnchor="end">0</text>
      <g clipPath={`url(#${clip})`}>
        {liste(asy.x).map((v, i) => <line key={'ax' + i} x1={sx(num(v, 0))} x2={sx(num(v, 0))} y1={M} y2={H - M} stroke={COULEURS[1]} strokeDasharray="6 5" />)}
        {liste(asy.y).map((v, i) => <line key={'ay' + i} y1={sy(num(v, 0))} y2={sy(num(v, 0))} x1={M} x2={W - M} stroke={COULEURS[1]} strokeDasharray="6 5" />)}
        {tangentes.map((t, i) => {
          const f = fonctions[Math.min(Math.max(num(t.fonction, 0), 0), fonctions.length - 1)].f, a = num(t.x, 0), h = 1e-5;
          const ya = f(a), m = (f(a + h) - f(a - h)) / (2 * h);
          if (!Number.isFinite(ya) || !Number.isFinite(m)) return null;
          return <line key={'t' + i} x1={sx(x0)} y1={sy(ya + m * (x0 - a))} x2={sx(x1)} y2={sy(ya + m * (x1 - a))} stroke={COULEURS[2]} strokeWidth={1.6} strokeDasharray="8 4" />;
        })}
        {chemins.map((d, i) => <path key={'c' + i} d={d} fill="none" stroke={fonctions[i].couleur} strokeWidth={2.4} strokeLinejoin="round" />)}
      </g>
      {etiquettes.map((e, i) => e && <text key={'e' + i} x={Math.min(e[0] - 4, W - M - 4)} y={e[1] - 8} textAnchor="end" className="fig-nom" fill={fonctions[i].couleur}>{'C'}<tspan fontSize="12" dy="4">{fonctions[i].nom}</tspan></text>)}
      {points.map((p, i) => {
        const x = num(p.x, NaN); const y = p.y === undefined ? fonctions[0].f(x) : num(p.y, NaN);
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < x0 || x > x1 || y < y0 || y > y1) return null;
        return <g key={'p' + i}><circle cx={sx(x)} cy={sy(y)} r={4} fill="#fff" stroke={ENCRE} strokeWidth={2} />{p.nom ? <text x={sx(x) + 7} y={sy(y) - 7} className="fig-nom">{str(p.nom, 12)}</text> : null}</g>;
      })}
    </Cadre>
  );
}

// ---------- Tableaux de signes et de variations ----------
function colonnes(n: number, W: number, X0: number) {
  const marge = 34;
  return (i: number) => X0 + marge + (i * (W - X0 - 2 * marge)) / Math.max(n - 1, 1);
}
function LigneSignes({ cases, y, h, col, n }: { cases: unknown[]; y: number; h: number; col: (i: number) => number; n: number }) {
  const out: ReactNode[] = [];
  cases.slice(0, 2 * n - 3).forEach((c, k) => {
    const v = texteMath(c, 6);
    if (k % 2 === 0) {
      const xm = (col(k / 2) + col(k / 2 + 1)) / 2;
      out.push(<text key={k} x={xm} y={y + h / 2 + 6} textAnchor="middle" className="fig-signe">{v === '-' ? '−' : v}</text>);
    } else {
      const xc = col((k + 1) / 2);
      if (v === '||') out.push(<g key={k}><line x1={xc - 2} x2={xc - 2} y1={y} y2={y + h} stroke={ENCRE} /><line x1={xc + 2} x2={xc + 2} y1={y} y2={y + h} stroke={ENCRE} /></g>);
      else {
        out.push(<line key={k + 'l'} x1={xc} x2={xc} y1={y} y2={y + h} stroke={GRILLE} strokeDasharray="3 3" />);
        if (v) out.push(<text key={k} x={xc} y={y + h / 2 + 5} textAnchor="middle" className="fig-txt" stroke="#fff" strokeWidth={6} paintOrder="stroke">{v}</text>);
      }
    }
  });
  return <>{out}</>;
}
function Tableau({ s, variations }: { s: Obj; variations: boolean }) {
  const xs = liste(s.x).slice(0, 8).map(v => texteMath(v, 10));
  const n = xs.length;
  if (n < 2) return <Illisible quoi="le tableau" />;
  const W = 480, X0 = 84, hx = 38, hs = 38, hv = 96;
  const col = colonnes(n, W, X0);
  const lignes = variations
    ? (s.derivee ? [{ nom: str(s.nom_derivee, 14) || `${str(s.nom, 6) || 'f'}'(x)`, s: liste(s.derivee) }] : [])
    : liste(s.lignes).slice(0, 6).map(l => ({ nom: texteMath((l as Obj)?.nom, 14), s: liste((l as Obj)?.s) }));
  const H = hx + lignes.length * hs + (variations ? hv : 0);
  const rows: ReactNode[] = [];
  lignes.forEach((l, i) => {
    const y = hx + i * hs;
    rows.push(<line key={'h' + i} x1={0} x2={W} y1={y} y2={y} stroke={ENCRE} strokeWidth={0.8} />);
    rows.push(<text key={'n' + i} x={X0 / 2} y={y + hs / 2 + 5} textAnchor="middle" className="fig-txt">{l.nom}</text>);
    rows.push(<LigneSignes key={'s' + i} cases={l.s} y={y} h={hs} col={col} n={n} />);
  });
  if (variations) {
    const y = hx + lignes.length * hs;
    rows.push(<line key="hv" x1={0} x2={W} y1={y} y2={y} stroke={ENCRE} strokeWidth={0.8} />);
    rows.push(<text key="nv" x={X0 / 2} y={y + hv / 2 + 5} textAnchor="middle" className="fig-txt">{str(s.nom, 8) || 'f'}</text>);
    // Sens de variation : signes de la dérivée (cases paires) ou liste « sens » (« + » / « - »).
    const der = liste(s.derivee).map(v => texteMath(v, 4));
    const sens: string[] = der.length ? der.filter((_, k) => k % 2 === 0) : liste(s.sens).map(v => texteMath(v, 4));
    const monte = (k: number) => (sens[k] || '+').replace('−', '-').replace('↗', '+').replace('↘', '-') !== '-';
    const vals = liste(s.valeurs).slice(0, n);
    const yH = y + 20, yB = y + hv - 12;
    const pos: { g: number; d: number }[] = [];
    for (let i = 0; i < n; i++) {
      const g = i > 0 ? (monte(i - 1) ? yH : yB) : monte(0) ? yB : yH;
      const d = i < n - 1 ? (monte(i) ? yB : yH) : g;
      pos.push({ g, d });
    }
    vals.forEach((v, i) => {
      const xc = col(i);
      if (Array.isArray(v)) { // valeur interdite : limites à gauche et à droite + double barre
        rows.push(<line key={'b1' + i} x1={xc - 2} x2={xc - 2} y1={y} y2={y + hv} stroke={ENCRE} />, <line key={'b2' + i} x1={xc + 2} x2={xc + 2} y1={y} y2={y + hv} stroke={ENCRE} />);
        rows.push(<text key={'vg' + i} x={xc - 6} y={pos[i].g} textAnchor="end" className="fig-txt">{texteMath(v[0], 10)}</text>);
        rows.push(<text key={'vd' + i} x={xc + 6} y={pos[i].d} textAnchor="start" className="fig-txt">{texteMath(v[1], 10)}</text>);
      } else if (str(v) !== '') {
        const yv = i === 0 ? pos[i].d : pos[i].g;
        rows.push(<text key={'v' + i} x={xc} y={yv} textAnchor="middle" className="fig-txt">{texteMath(v, 10)}</text>);
      }
    });
    for (let i = 0; i < n - 1; i++) {
      const m = monte(i), xa = col(i) + (Array.isArray(vals[i]) ? 34 : 22), xb = col(i + 1) - (Array.isArray(vals[i + 1]) ? 36 : 22);
      const ya = m ? yB - 8 : yH + 6, yb = m ? yH + 6 : yB - 8;
      rows.push(<line key={'f' + i} x1={xa} y1={ya} x2={xb} y2={yb} stroke={COULEURS[0]} strokeWidth={1.8} markerEnd="url(#flv)" />);
    }
  }
  return (
    <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label={variations ? 'Tableau de variations' : 'Tableau de signes'}>
      <rect x={0.5} y={0.5} width={W - 1} height={H - 1} fill="#fff" stroke={ENCRE} strokeWidth={1} rx={4} />
      <line x1={X0} x2={X0} y1={0} y2={H} stroke={ENCRE} strokeWidth={0.8} />
      <text x={X0 / 2} y={hx / 2 + 5} textAnchor="middle" className="fig-txt" fontStyle="italic">{str(s.variable, 4) || 'x'}</text>
      {xs.map((v, i) => <text key={'x' + i} x={col(i)} y={hx / 2 + 5} textAnchor="middle" className="fig-txt">{v}</text>)}
      {rows}
    </Cadre>
  );
}

// ---------- Géométrie ----------
function Geometrie({ s }: { s: Obj }) {
  const brut = (s.points as Obj) || {};
  const P: Record<string, [number, number]> = {};
  for (const [k, v] of Object.entries(brut).slice(0, 26)) { const a = liste(v); const x = num(a[0], NaN), y = num(a[1], NaN); if (Number.isFinite(x) && Number.isFinite(y)) P[k.slice(0, 4)] = [x, y]; }
  const noms = Object.keys(P);
  if (!noms.length) return <Illisible quoi="la figure" />;
  const paire = (v: unknown) => { const a = liste(v).map(z => str(z, 4)); return a.length >= 2 && P[a[0]] && P[a[1]] ? [P[a[0]], P[a[1]]] as const : null; };
  const cercles = liste(s.cercles).map(c => c as Obj).map(c => {
    const o = P[str(c?.centre, 4)]; if (!o) return null;
    const passe = P[str(c?.passe, 4)];
    const r = passe ? Math.hypot(passe[0] - o[0], passe[1] - o[1]) : num(c?.rayon, NaN);
    return Number.isFinite(r) && r > 0 ? { o, r } : null;
  }).filter(Boolean) as { o: [number, number]; r: number }[];
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  const etendre = (x: number, y: number) => { xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); };
  noms.forEach(k => etendre(...P[k]));
  cercles.forEach(c => { etendre(c.o[0] - c.r, c.o[1] - c.r); etendre(c.o[0] + c.r, c.o[1] + c.r); });
  const repere = s.repere === true;
  if (repere) { etendre(0, 0); etendre(1, 1); }
  const span = Math.max(xmax - xmin, ymax - ymin, 1);
  const marge = span * 0.16;
  xmin -= marge; xmax += marge; ymin -= marge; ymax += marge;
  const W = 480, k = W / (xmax - xmin), H = Math.min(Math.max((ymax - ymin) * k, 200), 420);
  const kk = Math.min(k, H / (ymax - ymin));
  const ox = (W - (xmax - xmin) * kk) / 2, oy = (H - (ymax - ymin) * kk) / 2;
  const X = (x: number) => ox + (x - xmin) * kk, Y = (y: number) => H - oy - (y - ymin) * kk;
  const cx = noms.reduce((a, n) => a + P[n][0], 0) / noms.length, cy = noms.reduce((a, n) => a + P[n][1], 0) / noms.length;
  const el: ReactNode[] = [];
  if (repere) {
    const pas = pasJoli(xmax - xmin, 10);
    for (let v = Math.ceil(xmin / pas) * pas; v <= xmax; v += pas) el.push(<line key={'gx' + v} x1={X(v)} x2={X(v)} y1={0} y2={H} stroke={GRILLE} />);
    for (let v = Math.ceil(ymin / pas) * pas; v <= ymax; v += pas) el.push(<line key={'gy' + v} y1={Y(v)} y2={Y(v)} x1={0} x2={W} stroke={GRILLE} />);
    el.push(<line key="ax" x1={0} x2={W - 4} y1={Y(0)} y2={Y(0)} stroke={DOUX} markerEnd="url(#fl)" />, <line key="ay" y1={H} y2={4} x1={X(0)} x2={X(0)} stroke={DOUX} markerEnd="url(#fl)" />);
    el.push(<text key="o" x={X(0) - 5} y={Y(0) + 14} textAnchor="end" className="fig-petit">O</text>);
    for (let v = Math.ceil(xmin / pas) * pas; v <= xmax; v += pas) if (Math.abs(v) > 1e-9) el.push(<text key={'lx' + v} x={X(v)} y={Y(0) + 14} textAnchor="middle" className="fig-petit">{fmt(v)}</text>);
    for (let v = Math.ceil(ymin / pas) * pas; v <= ymax; v += pas) if (Math.abs(v) > 1e-9) el.push(<text key={'ly' + v} x={X(0) - 5} y={Y(v) + 4} textAnchor="end" className="fig-petit">{fmt(v)}</text>);
  }
  liste(s.polygones).forEach((pg, i) => { const pts = liste(pg).map(z => P[str(z, 4)]).filter(Boolean); if (pts.length >= 3) el.push(<polygon key={'pg' + i} points={pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')} fill={i ? '#fdf0e8' : '#f0edff'} stroke={ENCRE} strokeWidth={1.8} strokeLinejoin="round" />); });
  cercles.forEach((c, i) => el.push(<circle key={'c' + i} cx={X(c.o[0])} cy={Y(c.o[1])} r={c.r * kk} fill="none" stroke={COULEURS[0]} strokeWidth={1.8} />));
  const prolonge = (a: readonly [number, number], b: readonly [number, number], debut: number) => {
    const L = span * 4; const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
    return [a[0] + (dx / n) * debut * L, a[1] + (dy / n) * debut * L, a[0] + (dx / n) * L, a[1] + (dy / n) * L];
  };
  liste(s.droites).forEach((d, i) => { const p = paire(d); if (p) { const [x1, y1, x2, y2] = prolonge(p[0], p[1], -1); el.push(<line key={'d' + i} x1={X(x1)} y1={Y(y1)} x2={X(x2)} y2={Y(y2)} stroke={DOUX} strokeWidth={1.4} />); } });
  liste(s.demi_droites).forEach((d, i) => { const p = paire(d); if (p) { const [, , x2, y2] = prolonge(p[0], p[1], 0); el.push(<line key={'dd' + i} x1={X(p[0][0])} y1={Y(p[0][1])} x2={X(x2)} y2={Y(y2)} stroke={DOUX} strokeWidth={1.4} />); } });
  liste(s.segments).forEach((d, i) => { const p = paire(d); if (p) el.push(<line key={'s' + i} x1={X(p[0][0])} y1={Y(p[0][1])} x2={X(p[1][0])} y2={Y(p[1][1])} stroke={ENCRE} strokeWidth={1.8} />); });
  liste(s.vecteurs).forEach((d, i) => { const p = paire(d); if (p) el.push(<line key={'v' + i} x1={X(p[0][0])} y1={Y(p[0][1])} x2={X(p[1][0])} y2={Y(p[1][1])} stroke={COULEURS[0]} strokeWidth={2} markerEnd="url(#flv)" />); });
  liste(s.codages).forEach((c, i) => {
    const o = c as Obj; const p = paire(o?.segment); if (!p) return;
    const mx = X((p[0][0] + p[1][0]) / 2), my = Y((p[0][1] + p[1][1]) / 2);
    const dx = X(p[1][0]) - X(p[0][0]), dy = Y(p[1][1]) - Y(p[0][1]), n = Math.hypot(dx, dy) || 1;
    const ux = dx / n, uy = dy / n, nb = Math.min(Math.max(num(o.marque, 1), 1), 3);
    for (let t = 0; t < nb; t++) { const off = (t - (nb - 1) / 2) * 5; el.push(<line key={`cd${i}-${t}`} x1={mx + ux * off - uy * 7} y1={my + uy * off + ux * 7} x2={mx + ux * off + uy * 7} y2={my + uy * off - ux * 7} stroke={COULEURS[1]} strokeWidth={1.8} />); }
  });
  liste(s.longueurs).forEach((c, i) => {
    const o = c as Obj; const p = paire(o?.segment); if (!p) return;
    const mx = (X(p[0][0]) + X(p[1][0])) / 2, my = (Y(p[0][1]) + Y(p[1][1])) / 2;
    const dx = X(p[1][0]) - X(p[0][0]), dy = Y(p[1][1]) - Y(p[0][1]), n = Math.hypot(dx, dy) || 1;
    let nx = -dy / n, ny = dx / n; // côté opposé au centre de la figure
    if ((mx + nx * 10 - X(cx)) ** 2 + (my + ny * 10 - Y(cy)) ** 2 < (mx - X(cx)) ** 2 + (my - Y(cy)) ** 2) { nx = -nx; ny = -ny; }
    el.push(<text key={'lg' + i} x={mx + nx * 10} y={my + ny * 14 + 4} textAnchor={nx > 0.5 ? 'start' : nx < -0.5 ? 'end' : 'middle'} className="fig-petit" fill={COULEURS[1]}>{texteMath(o.texte, 14)}</text>);
  });
  liste(s.angles).forEach((a, i) => {
    const o = a as Obj; const S = P[str(o?.sommet, 4)]; const c = liste(o?.cotes).map(z => P[str(z, 4)]);
    if (!S || !c[0] || !c[1]) return;
    const sxp = X(S[0]), syp = Y(S[1]);
    const a1 = Math.atan2(Y(c[0][1]) - syp, X(c[0][0]) - sxp), a2 = Math.atan2(Y(c[1][1]) - syp, X(c[1][0]) - sxp);
    let d = a2 - a1; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI;
    const r = 20;
    if (o.droit === true) {
      const u = [Math.cos(a1), Math.sin(a1)], v = [Math.cos(a2), Math.sin(a2)], q = 11;
      el.push(<path key={'an' + i} d={`M${sxp + u[0] * q} ${syp + u[1] * q}L${sxp + (u[0] + v[0]) * q} ${syp + (u[1] + v[1]) * q}L${sxp + v[0] * q} ${syp + v[1] * q}`} fill="none" stroke={COULEURS[2]} strokeWidth={1.6} />);
    } else {
      const b = a1 + d;
      el.push(<path key={'an' + i} d={`M${sxp + Math.cos(a1) * r} ${syp + Math.sin(a1) * r}A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${sxp + Math.cos(b) * r} ${syp + Math.sin(b) * r}`} fill="none" stroke={COULEURS[2]} strokeWidth={1.6} />);
    }
    if (o.texte) { const m = a1 + d / 2; el.push(<text key={'at' + i} x={sxp + Math.cos(m) * (r + 14)} y={syp + Math.sin(m) * (r + 14) + 4} textAnchor="middle" className="fig-petit" fill={COULEURS[2]}>{texteMath(o.texte, 10)}</text>); }
  });
  const caches = new Set(liste(s.cacher).map(z => str(z, 4)));
  noms.forEach(n => {
    if (caches.has(n)) return;
    const [x, y] = P[n]; let dx = x - cx, dy = y - cy; const l = Math.hypot(dx, dy);
    if (l < 1e-9) { dx = -0.7; dy = 0.7; } else { dx /= l; dy /= l; }
    el.push(<g key={'pt' + n}><circle cx={X(x)} cy={Y(y)} r={3} fill={ENCRE} /><text x={X(x) + dx * 13} y={Y(y) - dy * 13 + 5} textAnchor="middle" className="fig-nom">{n}</text></g>);
  });
  return <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label="Figure de géométrie">{el}</Cadre>;
}

// ---------- Droite graduée ----------
function Droite({ s }: { s: Obj }) {
  let a = num(s.min, -5), b = num(s.max, 5);
  if (!(b > a) || b - a > 1e4) { a = -5; b = 5; }
  const pas = Math.max(num(s.pas, pasJoli(b - a, 10)), (b - a) / 40);
  const W = 480, H = 110, M = 26, y = 62;
  const X = (v: number) => M + ((v - a) / (b - a)) * (W - 2 * M);
  const el: ReactNode[] = [<line key="axe" x1={M - 12} x2={W - 8} y1={y} y2={y} stroke={ENCRE} strokeWidth={1.6} markerEnd="url(#fl)" />];
  for (let v = a, k = 0; v <= b + 1e-9 && k < 60; v += pas, k++) {
    el.push(<line key={'t' + k} x1={X(v)} x2={X(v)} y1={y - 6} y2={y + 6} stroke={ENCRE} />);
    el.push(<text key={'l' + k} x={X(v)} y={y + 22} textAnchor="middle" className="fig-petit">{fmt(v)}</text>);
  }
  liste(s.intervalles).forEach((it, i) => {
    const o = it as Obj; const infG = /inf|∞/i.test(str(o?.de)), infD = /inf|∞/i.test(str(o?.a));
    const g = infG ? M - 8 : X(num(o?.de, a)), d = infD ? W - 14 : X(num(o?.a, b)), yy = y - 16 - i * 12;
    el.push(<line key={'i' + i} x1={g} x2={d} y1={yy} y2={yy} stroke={COULEURS[i % 4]} strokeWidth={4} strokeLinecap="butt" opacity={0.85} />);
    // Crochets à la française : [ fermé tourné vers l'intérieur, ] ouvert tourné vers l'extérieur.
    if (!infG) el.push(<text key={'cg' + i} x={g} y={yy + 6} textAnchor="middle" className="fig-crochet" fill={COULEURS[i % 4]}>{o?.de_inclus === false ? ']' : '['}</text>);
    if (!infD) el.push(<text key={'cd' + i} x={d} y={yy + 6} textAnchor="middle" className="fig-crochet" fill={COULEURS[i % 4]}>{o?.a_inclus === false ? '[' : ']'}</text>);
  });
  liste(s.points).forEach((p, i) => {
    const o = p as Obj; const v = num(o?.x, NaN); if (!Number.isFinite(v) || v < a || v > b) return;
    el.push(<g key={'p' + i}><circle cx={X(v)} cy={y} r={4.5} fill={COULEURS[0]} /><text x={X(v)} y={y - 12} textAnchor="middle" className="fig-nom" fill={COULEURS[0]}>{str(o.nom, 6)}</text></g>);
  });
  return <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label="Droite graduée">{el}</Cadre>;
}

// ---------- Fractions (primaire) ----------
function Fractions({ s }: { s: Obj }) {
  const fr = (Array.isArray(s.fractions) ? s.fractions : [{ num: s.num, den: s.den }]).slice(0, 4).map(f => {
    const o = f as Obj; const d = Math.round(num(o?.den, 0)), n = Math.round(num(o?.num, 0));
    return d >= 1 && d <= 24 && n >= 0 && n <= 4 * d ? { n, d } : null;
  }).filter(Boolean) as { n: number; d: number }[];
  if (!fr.length) return <Illisible quoi="la fraction" />;
  const disque = s.forme !== 'barre';
  const items: { n: number; d: number; tout: number; idx: number }[] = [];
  fr.forEach((f, idx) => { const touts = Math.max(1, Math.ceil(f.n / f.d)); for (let t = 0; t < touts; t++) items.push({ n: Math.min(f.d, f.n - t * f.d), d: f.d, tout: t, idx }); });
  const parLigne = disque ? Math.min(items.length, 4) : 1;
  const cw = disque ? 112 : 440, ch = disque ? 128 : 58;
  const W = disque ? Math.max(parLigne * cw, 240) : 480, H = Math.ceil(items.length / parLigne) * ch + 10;
  const el: ReactNode[] = [];
  items.forEach((it, k) => {
    const c = COULEURS[it.idx % 4];
    const gx = disque ? (k % parLigne) * cw + (W - parLigne * cw) / 2 : 20, gy = Math.floor(k / parLigne) * ch + 6;
    if (disque) {
      const R = 44, ox = gx + cw / 2, oy = gy + 50;
      for (let p = 0; p < it.d; p++) {
        const a0 = -Math.PI / 2 + (p * 2 * Math.PI) / it.d, a1 = a0 + (2 * Math.PI) / it.d;
        const d = it.d === 1 ? `M${ox - R} ${oy}A${R} ${R} 0 1 1 ${ox + R} ${oy}A${R} ${R} 0 1 1 ${ox - R} ${oy}Z` : `M${ox} ${oy}L${ox + R * Math.cos(a0)} ${oy + R * Math.sin(a0)}A${R} ${R} 0 0 1 ${ox + R * Math.cos(a1)} ${oy + R * Math.sin(a1)}Z`;
        el.push(<path key={`${k}-${p}`} d={d} fill={p < it.n ? c : '#fff'} fillOpacity={p < it.n ? 0.75 : 1} stroke={ENCRE} strokeWidth={1.3} />);
      }
      if (it.tout === 0) el.push(<text key={'t' + k} x={ox} y={gy + 116} textAnchor="middle" className="fig-txt">{fr[it.idx].n}/{fr[it.idx].d}</text>);
    } else {
      const w = 360 / it.d;
      for (let p = 0; p < it.d; p++) el.push(<rect key={`${k}-${p}`} x={gx + p * w} y={gy} width={w} height={34} fill={p < it.n ? c : '#fff'} fillOpacity={p < it.n ? 0.75 : 1} stroke={ENCRE} strokeWidth={1.3} />);
      if (it.tout === 0) el.push(<text key={'t' + k} x={gx + 372} y={gy + 23} className="fig-txt">{fr[it.idx].n}/{fr[it.idx].d}</text>);
    }
  });
  return <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label={`Fractions ${fr.map(f => `${f.n} sur ${f.d}`).join(', ')}`}>{el}</Cadre>;
}

// ---------- Circuit électrique (schéma en série) ----------
function Symbole({ type, x, y, vertical }: { type: string; x: number; y: number; vertical?: boolean }) {
  const t = type.toLowerCase();
  const rot = vertical ? `rotate(90 ${x} ${y})` : undefined;
  const fond = <rect x={x - 24} y={y - 18} width={48} height={36} fill="#fff" />;
  let s: ReactNode;
  if (/pile|generateur|générateur/.test(t)) s = <><line x1={x - 24} x2={x - 5} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><line x1={x - 5} x2={x - 5} y1={y - 16} y2={y + 16} stroke={ENCRE} strokeWidth={2} /><line x1={x + 5} x2={x + 5} y1={y - 8} y2={y + 8} stroke={ENCRE} strokeWidth={4} /><line x1={x + 5} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><text x={x - 12} y={y - 9} className="fig-petit" transform={vertical ? `rotate(-90 ${x - 12} ${y - 12})` : undefined}>+</text></>;
  else if (/lampe/.test(t)) s = <><line x1={x - 24} x2={x - 13} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><circle cx={x} cy={y} r={13} fill="#fff8d6" stroke={ENCRE} strokeWidth={2} /><path d={`M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}`} stroke={ENCRE} strokeWidth={1.6} /><line x1={x + 13} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /></>;
  else if (/resist|résist/.test(t)) s = <><line x1={x - 24} x2={x - 16} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><rect x={x - 16} y={y - 7} width={32} height={14} fill="#fff" stroke={ENCRE} strokeWidth={2} /><line x1={x + 16} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /></>;
  else if (/interrupteur/.test(t)) {
    const ouvert = /ouvert/.test(t);
    s = <><line x1={x - 24} x2={x - 12} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><circle cx={x - 12} cy={y} r={2.5} fill={ENCRE} /><line x1={x - 12} y1={y} x2={x + 12} y2={ouvert ? y - 13 : y} stroke={ENCRE} strokeWidth={2} /><circle cx={x + 12} cy={y} r={2.5} fill={ENCRE} /><line x1={x + 12} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /></>;
  } else if (/moteur|amperemetre|ampèremètre/.test(t)) {
    const l = /moteur/.test(t) ? 'M' : 'A';
    s = <><line x1={x - 24} x2={x - 13} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><circle cx={x} cy={y} r={13} fill="#fff" stroke={ENCRE} strokeWidth={2} /><text x={x} y={y + 5} textAnchor="middle" className="fig-txt" transform={vertical ? `rotate(-90 ${x} ${y})` : undefined}>{l}</text><line x1={x + 13} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /></>;
  } else if (/del|diode|led/.test(t)) s = <><line x1={x - 24} x2={x - 9} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} /><path d={`M${x - 9} ${y - 10}L${x + 7} ${y}L${x - 9} ${y + 10}Z`} fill="#fff" stroke={ENCRE} strokeWidth={2} /><line x1={x + 7} x2={x + 7} y1={y - 10} y2={y + 10} stroke={ENCRE} strokeWidth={2} /><line x1={x + 7} x2={x + 24} y1={y} y2={y} stroke={ENCRE} strokeWidth={2} />{/del|led/.test(t) && <path d={`M${x} ${y - 13}l6 -7M${x + 6} ${y - 11}l6 -7`} stroke={COULEURS[1]} strokeWidth={1.4} />}</>;
  else s = <><rect x={x - 18} y={y - 10} width={36} height={20} fill="#fff" stroke={ENCRE} strokeWidth={2} /></>;
  return <g transform={rot}>{fond}{s}</g>;
}
const NOMS_COMPOSANTS: Record<string, string> = { pile: 'pile', generateur: 'générateur', lampe: 'lampe', resistance: 'résistance', interrupteur: 'interrupteur fermé', interrupteur_ouvert: 'interrupteur ouvert', moteur: 'moteur', del: 'DEL', diode: 'diode', amperemetre: 'ampèremètre' };
function Circuit({ s }: { s: Obj }) {
  const comps = liste(s.composants).slice(0, 7).map(c => str(c, 24).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_'));
  if (!comps.length) return <Illisible quoi="le circuit" />;
  const gen = Math.max(comps.findIndex(c => /pile|generateur/.test(c)), 0);
  const autres = comps.filter((_, i) => i !== gen);
  const W = 430, H = 230, L = 74, R = 400, T = 50, B = 180;
  const haut = autres.slice(0, Math.ceil(autres.length / 2)), bas = autres.slice(Math.ceil(autres.length / 2)).reverse();
  const place = (arr: string[], y: number) => arr.map((c, i) => ({ c, x: L + ((i + 1) * (R - L)) / (arr.length + 1), y }));
  const items = [...place(haut, T), ...place(bas, B)];
  const nom = (c: string) => NOMS_COMPOSANTS[c] || c.replace(/_/g, ' ');
  return (
    <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label={`Circuit : ${comps.map(nom).join(', ')}`}>
      <rect x={L} y={T} width={R - L} height={B - T} fill="none" stroke={ENCRE} strokeWidth={2} />
      <Symbole type={comps[gen]} x={L} y={(T + B) / 2} vertical />
      <text x={L - 30} y={(T + B) / 2 + 4} textAnchor="end" className="fig-petit">{nom(comps[gen])}</text>
      {items.map((it, i) => <g key={i}><Symbole type={it.c} x={it.x} y={it.y} /><text x={it.x} y={it.y === T ? T - 24 : B + 34} textAnchor="middle" className="fig-petit">{nom(it.c)}</text></g>)}
    </Cadre>
  );
}

// ---------- Étapes et cycles (sciences, méthodes) ----------
function coupe(t: string, n = 16): string[] {
  const mots = t.split(/\s+/), lignes: string[] = []; let cur = '';
  for (const m of mots) { if ((cur + ' ' + m).trim().length > n && cur) { lignes.push(cur); cur = m; } else cur = (cur + ' ' + m).trim(); }
  if (cur) lignes.push(cur);
  return lignes.slice(0, 3);
}
function Etapes({ s }: { s: Obj }) {
  const et = liste(s.etapes).slice(0, 8).map(e => str(e, 48)).filter(Boolean);
  if (et.length < 2) return <Illisible quoi="le schéma" />;
  if (s.cycle !== true) {
    return (
      <figure className="fig fig-etapes">
        <ol>{et.map((e, i) => <li key={i}><span>{i + 1}</span>{e}</li>)}</ol>
        {s.titre ? <figcaption>{str(s.titre, 80)}</figcaption> : null}
      </figure>
    );
  }
  const W = 420, H = 350, cx = W / 2, cy = H / 2, R = 118, bw = 134, bh = 62;
  const pos = et.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / et.length; return [cx + R * 1.12 * Math.cos(a), cy + R * Math.sin(a)]; });
  return (
    <Cadre vb={`0 0 ${W} ${H}`} titre={str(s.titre, 80)} label={`Cycle : ${et.join(', ')}`}>
      {pos.map((p, i) => {
        const q = pos[(i + 1) % pos.length];
        const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
        const bord = (vx: number, vy: number) => Math.min(Math.abs((bw / 2 + 6) / (vx || 1e-9)), Math.abs((bh / 2 + 6) / (vy || 1e-9)));
        const d0 = bord(ux, uy), d1 = bord(ux, uy);
        const x1 = p[0] + ux * d0, y1 = p[1] + uy * d0, x2 = q[0] - ux * d1, y2 = q[1] - uy * d1;
        const mx = (x1 + x2) / 2 + (cx - (x1 + x2) / 2) * -0.18, my = (y1 + y2) / 2 + (cy - (y1 + y2) / 2) * -0.18;
        return <path key={'a' + i} d={`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`} fill="none" stroke={COULEURS[0]} strokeWidth={1.8} markerEnd="url(#flv)" />;
      })}
      {pos.map((p, i) => { const l = coupe(et[i], 15); return <g key={'b' + i}><rect x={p[0] - bw / 2} y={p[1] - bh / 2} width={bw} height={bh} rx={10} fill="#f0edff" stroke="#cfc4f5" />{l.map((t, k) => <text key={k} x={p[0]} y={p[1] + (k - (l.length - 1) / 2) * 17 + 5} textAnchor="middle" className="fig-petit" fontSize={15} fill={ENCRE}>{t}</text>)}</g>; })}
    </Cadre>
  );
}

function Illisible({ quoi }: { quoi: string }) {
  return <div className="fig-erreur">Je n’ai pas pu dessiner {quoi}. Demande au professeur de la refaire.</div>;
}

/** Point d'entrée : reçoit le texte JSON d'un bloc ```figure. */
export function Figure({ source }: { source: string }) {
  let s: Obj;
  try { s = JSON.parse(source.trim()); } catch { return <Illisible quoi="la figure" />; }
  if (!s || typeof s !== 'object' || Array.isArray(s)) return <Illisible quoi="la figure" />;
  try {
    switch (str(s.type, 20).toLowerCase()) {
      case 'courbe': case 'fonction': return <Courbe s={s} />;
      case 'variations': return <Tableau s={s} variations />;
      case 'signes': return <Tableau s={s} variations={false} />;
      case 'geometrie': case 'géométrie': return <Geometrie s={s} />;
      case 'droite': return <Droite s={s} />;
      case 'fraction': case 'fractions': return <Fractions s={s} />;
      case 'circuit': return <Circuit s={s} />;
      case 'etapes': case 'étapes': case 'cycle': return <Etapes s={s.type === 'cycle' ? { ...s, cycle: true } : s} />;
      default: return <Illisible quoi="la figure" />;
    }
  } catch {
    return <Illisible quoi="la figure" />;
  }
}
