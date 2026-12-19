// Petit analyseur d'expressions mathématiques, sans eval : le tuteur décrit une fonction
// (« (2x+1)/(x-3) », « x^2 - 4x + 3 », « ln(x) », « e^(-x) ») et l'appli la trace.
// Écriture scolaire acceptée : multiplication implicite (2x, 3(x+1), x(x-2)), virgule décimale,
// ², ³, √, ×, ·, −. Toute expression invalide est refusée (null) : on ne trace rien plutôt que faux.

type F = (x: number) => number;
type Jeton = { t: 'n'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

const FONCTIONS: Record<string, (a: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  exp: Math.exp, ln: Math.log, log: Math.log10,
  sqrt: Math.sqrt, racine: Math.sqrt, abs: Math.abs,
  arctan: Math.atan, atan: Math.atan,
};
const CONSTANTES: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E };

function decouper(src: string): Jeton[] | null {
  const s = src
    .replace(/[−–]/g, '-').replace(/[×·∙]/g, '*').replace(/÷/g, '/')
    .replace(/²/g, '^2').replace(/³/g, '^3')
    .replace(/\\left|\\right/g, '').replace(/\\cdot|\\times/g, '*')
    .replace(/\\pi/g, 'pi').replace(/\\ln/g, 'ln').replace(/\\sqrt/g, 'sqrt')
    .replace(/[{}]/g, m => (m === '{' ? '(' : ')'))
    .replace(/^\s*[a-zA-Z]\s*\(\s*x\s*\)\s*=/, '') // « f(x) = ... »
    .replace(/^\s*y\s*=/, '');
  const jetons: Jeton[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+(?:[.,]\d+)?|[.,]\d+)/.exec(s.slice(i));
    if (num) { jetons.push({ t: 'n', v: parseFloat(num[1].replace(',', '.')) }); i += num[1].length; continue; }
    if (c === '√') { jetons.push({ t: 'id', v: 'sqrt' }); i++; continue; }
    if (c === 'π') { jetons.push({ t: 'id', v: 'pi' }); i++; continue; }
    const id = /^[a-zA-Z]+/.exec(s.slice(i));
    if (id) {
      // Découpe « xsin » / « 2pix » en morceaux connus : fonctions et constantes d'abord, sinon lettre par lettre.
      let mot = id[0].toLowerCase();
      i += id[0].length;
      while (mot) {
        const connu = Object.keys(FONCTIONS).concat(Object.keys(CONSTANTES)).sort((a, b) => b.length - a.length).find(k => mot.startsWith(k));
        const part = connu || mot[0];
        if (!connu && part !== 'x') return null; // seule variable autorisée : x
        jetons.push({ t: 'id', v: part });
        mot = mot.slice(part.length);
      }
      continue;
    }
    if ('+-*/^()'.includes(c)) { jetons.push({ t: 'op', v: c }); i++; continue; }
    return null;
  }
  return jetons;
}

/** Compile une expression en x. Renvoie null si elle est invalide. */
export function compiler(src: string): F | null {
  if (typeof src !== 'string' || src.length > 200) return null;
  const jj = decouper(src);
  if (!jj || !jj.length) return null;
  const j: Jeton[] = jj;
  let p = 0;
  const voir = () => j[p];
  const estOp = (v: string) => { const k = j[p]; return !!k && k.t === 'op' && k.v === v; };
  // Début d'un facteur : sert à repérer la multiplication implicite.
  const debutFacteur = () => { const k = j[p]; return !!k && (k.t === 'n' || k.t === 'id' || (k.t === 'op' && k.v === '(')); };

  function somme(): F {
    let g = produit();
    while (estOp('+') || estOp('-')) {
      const op = (j[p++] as { v: string }).v; const d = produit(); const a = g;
      g = op === '+' ? x => a(x) + d(x) : x => a(x) - d(x);
    }
    return g;
  }
  function produit(): F {
    let g = unaire();
    for (;;) {
      if (estOp('*') || estOp('/')) {
        const op = (j[p++] as { v: string }).v; const d = unaire(); const a = g;
        g = op === '*' ? x => a(x) * d(x) : x => a(x) / d(x);
      } else if (debutFacteur()) {
        const d = puissance(); const a = g; g = x => a(x) * d(x);
      } else return g;
    }
  }
  function unaire(): F {
    if (estOp('-')) { p++; const a = unaire(); return x => -a(x); }
    if (estOp('+')) { p++; return unaire(); }
    return puissance();
  }
  function puissance(): F {
    const base = atome();
    if (estOp('^')) { p++; const ex = unaire(); return x => Math.pow(base(x), ex(x)); } // associatif à droite
    return base;
  }
  function atome(): F {
    const k = voir();
    if (!k) throw new Error('fin');
    if (k.t === 'n') { p++; const v = k.v; return () => v; }
    if (k.t === 'op' && k.v === '(') { p++; const a = somme(); if (!estOp(')')) throw new Error(')'); p++; return a; }
    if (k.t === 'id') {
      p++;
      if (k.v === 'x') return x => x;
      if (k.v in CONSTANTES) { const v = CONSTANTES[k.v]; return () => v; }
      const fn = FONCTIONS[k.v];
      if (fn) {
        // sin(x), sin x, √(x+1), √x, e^x géré par CONSTANTES.
        const arg = estOp('(') ? atome() : puissance();
        if (estOp('^')) { p++; const ex = unaire(); return x => Math.pow(fn(arg(x)), ex(x)); } // sin(x)^2
        return x => fn(arg(x));
      }
    }
    throw new Error('jeton');
  }
  try {
    const f = somme();
    if (p !== j.length) return null;
    // Contrôle : l'expression doit donner au moins une valeur finie.
    const essais = [-2.3, -0.7, 0.4, 1.3, 2.9, 7.1];
    if (!essais.some(x => Number.isFinite(f(x)))) return null;
    return f;
  } catch {
    return null;
  }
}
