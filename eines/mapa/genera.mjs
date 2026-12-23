// Mapa general de Catalunya en imatges: relleu, boscos, rius i carreteres, sense textos. Sortida: public/mapa/{z}/{x}/{y}.webp (512 px).
// Ús: node eines/mapa/genera.mjs [zmin zmax]. Dades de l'ICGC (CC BY 4.0). Cal python3 amb Pillow per retallar.
import { chromium } from '@playwright/test'; import { execFile, execFileSync } from 'node:child_process'; import { promisify } from 'node:util'; import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream } from 'node:fs'; import { createServer } from 'node:http'; import { extname, join } from 'node:path';
const X = promisify(execFile), CAU = process.env.CAU ?? '/tmp/mg/cau', TMP = '/tmp/mg', [, , zmin = '7', zmax = '11'] = process.argv; mkdirSync(CAU, { recursive: true });
const MIME = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript' }, srv = createServer((q, r) => { const f = join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); if (!existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', MIME[extname(f)] ?? 'application/octet-stream'); createReadStream(f).pipe(r); }).listen(5190);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log(e.message));
await p.route(/geoserveis\.icgc\.cat/, async (r) => { const u = r.request().url(), f = join(CAU, createHash('sha1').update(u).digest('hex')); if (!existsSync(f)) { const { stdout } = await X('curl', ['-s', '--compressed', '-m', '60', '-w', '%{stderr}%{http_code}', u], { maxBuffer: 5e7, encoding: 'buffer' }).catch(() => ({ stdout: Buffer.alloc(0) })); writeFileSync(f, stdout); } const d = readFileSync(f); await r.fulfill(d.length > 200 ? { body: d, headers: { 'access-control-allow-origin': '*' } } : { status: 404, body: '' }); });
await p.goto('http://localhost:5190/eines/mapa/pagina.html'); await p.waitForFunction(() => window.llest);
const [W, E, S, N] = (process.env.CAIXA ?? '-0.05,3.5,40.38,42.98').split(',').map(Number), mx = (l, z) => ((l + 180) / 360) * 2 ** z, my = (l, z) => ((1 - Math.log(Math.tan((l * Math.PI) / 180) + 1 / Math.cos((l * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z, lat = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
for (let z = Number(zmin); z <= Number(zmax); z++) {
  const x0 = Math.floor(mx(W, z) / 4) * 4, x1 = Math.floor(mx(E, z)), y0 = Math.floor(my(N, z) / 4) * 4, y1 = Math.floor(my(S, z));
  for (let x = x0; x <= x1; x += 4) for (let y = y0; y <= y1; y += 4) {
    await p.evaluate(([a, c, q]) => window.vista(a, c, q), [((x + 2) / 2 ** z) * 360 - 180, lat(y + 2, z), z - 1]); await p.screenshot({ path: `${TMP}/v.png` });
    execFileSync('python3', ['-I', join(process.cwd(), 'eines/mapa/talla.py'), `${TMP}/v.png`, String(z), String(x), String(y), String(W), String(E), String(S), String(N)], { stdio: 'inherit' }); console.log(z, x, y);
  }
}
await b.close(); srv.close();
