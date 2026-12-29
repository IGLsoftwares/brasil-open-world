/**
 * Lista de pré-carga do index.html: o navegador baixa todos os módulos de uma vez, em vez de descobrir um por um.
 * Uso: node scripts/preload.mjs          (reescreve a lista)
 *      node scripts/preload.mjs --check  (só confere; usado pelo npm run check)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const seen = new Set(['public/vendor/three.module.js']);
const visit = (file) => {
  if (seen.has(file)) return; seen.add(file); const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) visit(normalize(join(dirname(file), m[1])).replaceAll('\\', '/'));
};
visit('src/main.js');
const html = readFileSync('index.html', 'utf8'), A = '  <!-- pré-carga: npm run preload -->\n', B = '  <!-- fim da pré-carga -->\n', i = html.indexOf(A), j = html.indexOf(B);
if (i < 0 || j < 0) { console.error('✗ index.html sem as marcas da pré-carga'); process.exit(1); }
const list = [...seen].map((f) => `  <link rel="modulepreload" href="./${f}">\n`).join(''), out = html.slice(0, i + A.length) + list + html.slice(j);
if (process.argv.includes('--check')) { if (out !== html) { console.error('✗ Lista de pré-carga desatualizada. Rode: npm run preload'); process.exit(1); } console.log(`✓ pré-carga em dia (${seen.size} módulos)`); } else { writeFileSync('index.html', out); console.log(`pré-carga: ${seen.size} módulos`); }
