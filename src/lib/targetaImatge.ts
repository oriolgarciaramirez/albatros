import type { Ronda } from '../tipus';
import { data, handicapEnter, respectePar } from './format';
import { copsRebuts, puntsStableford } from './handicap';
import { foratsDeRonda, indexForat, jugat, totals, troba } from './ronda';
import { textPartida } from './partida';
import { td, tr } from './i18n';

/** null si la imatge no es pot llegir: es dibuixa la resta igualment */
export const carregaImatge = async (dades: string): Promise<HTMLImageElement | null> => { const i = new Image(); i.src = dades; try { await i.decode(); return i; } catch { return null; } };

/** Dibuixa la targeta en un PNG de 1080 px d'ample, sense dependències. */
export async function imatgeTargeta(r: Ronda, golfista: string | null = null): Promise<Blob> {
  const fs = foratsDeRonda(r), W = 1080, M = 56, alt = 64, cap = 330;
  const voltes = fs.length === 18 ? [fs.slice(0, 9), fs.slice(9)] : [fs];
  const files = fs.length + voltes.length + (voltes.length > 1 ? 1 : 0) + 1;
  const txt = textPartida(r);
  const H = cap + files * alt + 110 + (txt ? 64 : 0);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const F = "-apple-system, system-ui, 'Segoe UI', Roboto, sans-serif";
  const t = (s: string, px: number, py: number, mida: number, pes = 400, color = '#111713', al: CanvasTextAlign = 'left', max?: number) => { x.font = `${pes} ${mida}px ${F}`; x.fillStyle = color; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, px, py, max); };
  x.fillStyle = '#f1f3ef'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#0b3d25'; x.fillRect(0, 0, W, 250);
  const g = golfista ? await carregaImatge(golfista) : null, ampleG = g ? 236 * (g.width / g.height) : 0; if (g) x.drawImage(g, W - 40 - ampleG, 14, ampleG, 236);
  const jo = r.jugadors.find((j) => j.jo)!, tot = totals(r, jo);
  t(r.copia.campNom, M, 72, 50, 700, '#ffffff', 'left', W - 2 * M - ampleG);
  t(`${data(r.data)}  ·  ${td(r.copia.recorregut.nom)}  ·  ${td(r.copia.tee.nom)}`, M, 124, 30, 400, '#cfe6d6', 'left', W - 2 * M - ampleG);
  t(`${tot.cops || '–'}`, M, 196, 68, 700, '#d7f56c');
  const w = (x.font = `700 68px ${F}`, x.measureText(String(tot.cops || '–')).width);
  t(`${tot.jugats > tot.aixecades ? respectePar(tot.respecte) : ''}   ${tr`${tot.punts} punts`}`, M + w + 24, 202, 36, 600, '#ffffff');
  const col = (i: number) => 440 + (i + 0.5) * ((W - M - 440) / r.jugadors.length);
  let y = 290;
  t(tr`Forat`, M + 40, y, 26, 600, '#525c55', 'center'); t(tr`Par`, 220, y, 26, 600, '#525c55', 'center'); t(tr`Hcp`, 330, y, 26, 600, '#525c55', 'center');
  r.jugadors.forEach((j, i) => t(!j.jo && j.hi === null ? j.nom : `${j.nom} (${handicapEnter(j.handicapJoc)})`, col(i), y, 26, 600, '#525c55', 'center', (W - M - 440) / r.jugadors.length - 10));
  y = cap + alt / 2;
  const pts = (jid: string, hj: number, f: (typeof fs)[number]) => { const q = troba(r, jid, f.numero); return jugat(q) ? puntsStableford(q.cops, q.aixecada, f.par, copsRebuts(hj, f.index, fs.length)) ?? 0 : 0; };
  const suma = (nom: string, l: typeof fs) => {
    x.fillStyle = '#dfe7dd'; x.fillRect(M - 16, y - alt / 2 + 3, W - 2 * M + 32, alt - 6);
    t(nom, M, y, 28, 700); t(String(l.reduce((s, f) => s + f.par, 0)), 220, y, 28, 700, '#111713', 'center');
    r.jugadors.forEach((j, i) => t(String(l.reduce((s, f) => s + (troba(r, j.id, f.numero)?.cops ?? 0), 0) || '–'), col(i), y, 30, 700, '#111713', 'center'));
    y += alt;
  };
  voltes.forEach((l, k) => {
    for (const f of l) {
      t(String(f.numero), M + 40, y, 30, 700, '#111713', 'center'); t(String(f.par), 220, y, 28, 400, '#525c55', 'center');
      t(String(indexForat(f.forat, r.copia.tee) ?? '–'), 330, y, 28, 400, '#525c55', 'center');
      r.jugadors.forEach((j, i) => {
        const q = troba(r, j.id, f.numero), cx = col(i);
        const d = q?.aixecada ? 2 : q?.cops == null ? 0 : Math.max(-2, Math.min(2, q.cops - f.par));
        const color = d < 0 ? '#0a6b3b' : d > 0 ? '#b42318' : '#111713';
        x.strokeStyle = color;
        for (let n = 0; n < Math.abs(d); n++) { const m = 25 - n * 6; x.lineWidth = n ? 2 : 3; x.beginPath(); if (d < 0) x.arc(cx, y, m, 0, 7); else x.rect(cx - m, y - m, m * 2, m * 2); x.stroke(); }
        t(q?.aixecada ? '–' : q?.cops == null ? '·' : String(q.cops), cx, y + 1, 32, 650, color, 'center');
      });
      x.fillStyle = '#d5dcd3'; x.fillRect(M, y + alt / 2 - 1, W - 2 * M, 1);
      y += alt;
    }
    suma(voltes.length > 1 ? (k ? tr`Tornada` : tr`Anada`) : tr`Total`, l);
  });
  if (voltes.length > 1) suma(tr`Total`, fs);
  t(tr`Punts`, M, y, 28, 700);
  r.jugadors.forEach((j, i) => t(String(fs.reduce((s, f) => s + pts(j.id, j.handicapJoc, f), 0)), col(i), y, 32, 700, '#0a6b3b', 'center'));
  if (txt) t(txt, M, y + 62, 30, 700, '#0a6b3b', 'left', W - 2 * M);
  t(`Riu's Golf. ${tr`Cercle: sota par. Quadrat: sobre par.`}`, M, H - 40, 24, 400, '#525c55');
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('imatge'))), 'image/png'));
}
