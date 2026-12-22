// Comprova els enllaços de les fitxes: web, reserva, regles locals i opinions.
//   npm run enllacos
import { execFile } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
const cor = promisify(execFile);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const l = new Map();
for (const f of globSync('dades/camps/*.json').sort()) {
  const c = JSON.parse(readFileSync(f, 'utf8'));
  for (const [q, u] of [['web', c.web], ['reserva', c.enllacReserva], ['regles', c.reglesLocals?.url], ...(c.valoracions ?? []).map((v) => ['opinions', v.font])]) if (u) l.set(u, [...(l.get(u) ?? []), `${c.id}:${q}`]);
}
const mira = async (u) => {
  const { stdout } = await cor('curl', ['-sL', '-m', '30', '--compressed', '-A', UA, '-o', '/dev/null', '-w', '%{http_code} %{url_effective}', u]).catch((e) => ({ stdout: e.stdout || '000 ' + u }));
  const [codi, fi] = stdout.split(' ');
  return { u, codi: Number(codi), fi, extern: host(fi) !== host(u) };
};
const cua = [...l.keys()], r = [];
await Promise.all(Array.from({ length: 6 }, async () => { while (cua.length) r.push(await mira(cua.shift())); }));
const mals = r.filter((x) => x.codi !== 200 || x.extern);
console.log(`${r.length} enllaços, ${r.length - mals.length} bé.`);
for (const m of mals) console.log(m.codi, m.u, m.extern ? `→ ${m.fi}` : '', l.get(m.u).join(' '));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(r, null, 1));
process.exit(mals.length ? 1 : 0);
