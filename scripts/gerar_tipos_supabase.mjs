import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const destino = resolve(process.cwd(), 'src/types/supabase.ts');
const saida_bruta = execSync('npx supabase gen types typescript --local', {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});

const conteudo_lf = saida_bruta.replace(/\r\n/g, '\n').trimEnd() + '\n';
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, conteudo_lf, { encoding: 'utf8' });
console.log(`Tipos do Supabase gravados em UTF-8/LF: ${destino}`);
