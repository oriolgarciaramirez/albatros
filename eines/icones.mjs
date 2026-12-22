// Genera icones i pantalles d'arrencada a partir de public/icona.svg. Cal Chromium de Playwright.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
const svg = readFileSync('public/icona.svg', 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const p = await b.newPage();
const foto = async (w, h, html, path) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;background:#0b3d25;display:grid;place-items:center}</style>${html}`); await p.screenshot({ path }); };
const mida = (n) => `<div style="width:${n}px;height:${n}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>`;
await foto(192, 192, mida(192), 'public/icona-192.png');
await foto(512, 512, mida(512), 'public/icona-512.png');
await foto(180, 180, mida(180), 'public/apple-touch-icon.png');
await foto(512, 512, mida(420), 'public/icona-mascara-512.png');
mkdirSync('public/arrencada', { recursive: true });
for (const [w, h, d] of [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]])
  await foto(w * d, h * d, `<div style="border-radius:22%;overflow:hidden">${mida(120 * d)}</div>`, `public/arrencada/${w * d}x${h * d}.png`);
await b.close();
