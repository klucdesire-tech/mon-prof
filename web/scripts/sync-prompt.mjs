// Recopie ../PROMPT.md (source unique du comportement pédagogique, partagée avec
// l'agent Python) dans lib/prompt.generated.ts, lu par la route serveur du tuteur.
// Si PROMPT.md est absent (déploiement dont la racine est web/), on garde le fichier
// généré déjà enregistré dans le dépôt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, '..', '..', 'PROMPT.md');
const target = join(here, '..', 'lib', 'prompt.generated.ts');

if (!existsSync(source)) {
  console.log('[sync-prompt] PROMPT.md introuvable : on garde lib/prompt.generated.ts tel quel.');
  process.exit(0);
}
const text = readFileSync(source, 'utf8').replace(/\r\n/g, '\n');
const out =
  '// Fichier généré par scripts/sync-prompt.mjs à partir de ../PROMPT.md — ne pas modifier à la main.\n' +
  `export const PROMPT_MON_PROF = ${JSON.stringify(text)};\n`;
const previous = existsSync(target) ? readFileSync(target, 'utf8') : '';
if (previous !== out) {
  writeFileSync(target, out, 'utf8');
  console.log('[sync-prompt] lib/prompt.generated.ts mis à jour.');
}
