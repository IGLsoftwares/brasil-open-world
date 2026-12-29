/** Verificação rápida de sintaxe de todos os módulos do jogo (node --check). */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js') || p.endsWith('.mjs')) files.push(p);
  }
};
walk('src');
walk('server');
let fail = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail++;
    console.error(`✗ ${f}\n${e.stderr}`);
  }
}
console.log(fail ? `${fail} arquivo(s) com erro` : `✓ ${files.length} arquivos sem erros de sintaxe`);
process.exit(fail ? 1 : 0);
