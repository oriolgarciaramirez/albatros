import type { Pal, Ronda, TipusCamp } from '../tipus';
import { copsRebuts, puntsStableford } from './handicap';
import { nombre } from './format';
import { foratsDeRonda, gir, jugat, troba } from './ronda';
import { tr } from './i18n';

export const MIN_COPS_MITJANA = 5;
export const MIN_RONDES_CONSELLS = 5;

export type Filtre = { periode: 'tot' | 'any' | '90' | '30'; campId: string | 'tots'; tipus: TipusCamp };
export function filtraRondes(rs: Ronda[], f: Filtre, ara = new Date()): Ronda[] {
  const dies = f.periode === '90' ? 90 : f.periode === '30' ? 30 : null;
  const limit = f.periode === 'any' ? `${ara.getFullYear()}-01-01` : dies ? new Date(ara.getTime() - dies * 864e5).toISOString().slice(0, 10) : '';
  return rs.filter((r) => r.estat === 'acabada' && r.copia.tipus === f.tipus && (f.campId === 'tots' || r.campId === f.campId) && r.data.slice(0, 10) >= limit);
}

/** Un indicador sempre porta la seva mostra. valor null = sense dades (mai zero). */
export type Indicador = { valor: number | null; mostra: number; unitat: 'rondes' | 'forats' };
export type Resum = {
  rondes: number;
  forats: number;
  respecte18: Indicador;
  mitjanaPar: Record<3 | 4 | 5, Indicador>;
  distribucio: { nom: string; n: number }[];
  carrers: Indicador;
  carrersEsquerra: number;
  carrersDreta: number;
  gir: Indicador;
  puttsRonda: Indicador;
  puttsGir: Indicador;
  tresPutts: Indicador;
  scrambling: Indicador;
  penalitats: Indicador;
  punts18: Indicador;
  bunkerSalvat: Indicador;
};
const mitj = (s: number, n: number) => (n ? s / n : null);

export function resum(rs: Ronda[]): Resum {
  const acc = { forats: 0, resp: 0, nResp: 0, pts: 0, nPts: 0, carrer: 0, nCarrer: 0, esq: 0, dre: 0, gir: 0, nGir: 0, pGir: 0, nPGir: 0, tres: 0, nPutts: 0, scr: 0, nScr: 0, pen: 0, nPen: 0, bunk: 0, nBunk: 0 };
  const par: Record<3 | 4 | 5, [number, number]> = { 3: [0, 0], 4: [0, 0], 5: [0, 0] };
  const dis = [0, 0, 0, 0, 0];
  let puttsR = 0, nPuttsR = 0;
  for (const r of rs) {
    const jo = r.jugadors.find((j) => j.jo);
    if (!jo) continue;
    const fs = foratsDeRonda(r);
    let putts = 0, foratsAmbPutts = 0;
    for (const f of fs) {
      const x = troba(r, jo.id, f.numero);
      if (!jugat(x)) continue;
      acc.forats++;
      acc.pts += puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(jo.handicapJoc, f.index, fs.length)) ?? 0;
      acc.nPts++;
      if (x.aixecada) dis[4]!++;
      else {
        const d = x.cops! - f.par;
        acc.resp += d; acc.nResp++;
        dis[d <= -2 ? 0 : d === -1 ? 1 : d === 0 ? 2 : d === 1 ? 3 : 4]!++;
        if (f.par === 3 || f.par === 4 || f.par === 5) { par[f.par][0] += x.cops!; par[f.par][1]++; }
      }
      if (f.par > 3 && x.carrer) { acc.nCarrer++; if (x.carrer === 'centre') acc.carrer++; else if (x.carrer === 'esquerra') acc.esq++; else acc.dre++; }
      const g = gir(x, f.par);
      if (g !== null) { acc.nGir++; if (g) acc.gir++; }
      if (x.putts !== null) {
        putts += x.putts; foratsAmbPutts++; acc.nPutts++;
        if (x.putts >= 3) acc.tres++;
        if (g) { acc.pGir += x.putts; acc.nPGir++; }
      }
      if (g === false && x.cops !== null) { acc.nScr++; if (x.cops <= f.par) acc.scr++; }
      if (x.penalitats !== null) { acc.pen += x.penalitats; acc.nPen++; }
      if (x.bunker && x.cops !== null) { acc.nBunk++; if (x.cops <= f.par) acc.bunk++; }
    }
    // Putts per ronda: només rondes de 18 forats amb els putts de tots els forats
    if (fs.length === 18 && foratsAmbPutts === 18) { puttsR += putts; nPuttsR++; }
  }
  const pct = (a: number, n: number) => { const m = mitj(a, n); return m === null ? null : m * 100; };
  const F = (valor: number | null, mostra: number): Indicador => ({ valor, mostra, unitat: 'forats' });
  return {
    rondes: rs.length,
    forats: acc.forats,
    respecte18: F(acc.nResp ? (acc.resp / acc.nResp) * 18 : null, acc.nResp),
    mitjanaPar: { 3: F(mitj(...par[3]), par[3][1]), 4: F(mitj(...par[4]), par[4][1]), 5: F(mitj(...par[5]), par[5][1]) },
    distribucio: [tr`Eagle o millor`, tr`Birdie`, tr`Par`, tr`Bogey`, tr`Doble o pitjor`].map((nom, i) => ({ nom, n: dis[i]! })),
    carrers: F(pct(acc.carrer, acc.nCarrer), acc.nCarrer),
    carrersEsquerra: acc.esq,
    carrersDreta: acc.dre,
    gir: F(pct(acc.gir, acc.nGir), acc.nGir),
    puttsRonda: { valor: mitj(puttsR, nPuttsR), mostra: nPuttsR, unitat: 'rondes' },
    puttsGir: F(mitj(acc.pGir, acc.nPGir), acc.nPGir),
    tresPutts: F(pct(acc.tres, acc.nPutts), acc.nPutts),
    scrambling: F(pct(acc.scr, acc.nScr), acc.nScr),
    penalitats: F(acc.nPen ? (acc.pen / acc.nPen) * 18 : null, acc.nPen),
    punts18: F(acc.nPts ? (acc.pts / acc.nPts) * 18 : null, acc.nPts),
    bunkerSalvat: F(pct(acc.bunk, acc.nBunk), acc.nBunk),
  };
}

export type PuntEvolucio = { id: string; data: string; camp: string; valor: number; forats: number };
/** Resultat respecte al par de cada ronda, portat a 18 forats perquè les de 9 es puguin comparar. Calen 9 forats amb cops. */
export function evolucio(rs: Ronda[], maxim = 20): PuntEvolucio[] {
  return [...rs].sort((a, b) => a.data.localeCompare(b.data)).flatMap((r) => {
    const s = resum([r]).respecte18;
    return s.valor === null || s.mostra < 9 ? [] : [{ id: r.id, data: r.data, camp: r.copia.campNom, valor: s.valor, forats: s.mostra }];
  }).slice(-maxim);
}

export type EstadisticaPal = { cops: number; mitjana: number | null; dispersio: number | null; min: number | null; max: number | null };
/** Distàncies mesurades amb GPS. La mitjana només surt a partir de 5 cops. */
export function estadisticaPal(rs: Ronda[], palId: string): EstadisticaPal {
  const m = rs.flatMap((r) => r.cops).filter((c) => c.palId === palId).map((c) => c.metres);
  if (m.length < MIN_COPS_MITJANA) return { cops: m.length, mitjana: null, dispersio: null, min: null, max: null };
  const mitjana = m.reduce((a, b) => a + b, 0) / m.length;
  const dispersio = Math.sqrt(m.reduce((a, b) => a + (b - mitjana) ** 2, 0) / (m.length - 1));
  return { cops: m.length, mitjana, dispersio, min: Math.min(...m), max: Math.max(...m) };
}

export type Recomanacio = { pal: Pal; mitjana: number; dispersio: number; cops: number; diferencia: number; alternativa: { pal: Pal; mitjana: number } | null };
/** Pal amb la mitjana pròpia més propera a la distància. Sense prou dades no recomana res. */
export function recomanaPal(distancia: number, pals: Pal[], rs: Ronda[]): Recomanacio | null {
  const c = pals
    .filter((p) => p.actiu && p.tipus !== 'putter')
    .map((pal) => ({ pal, e: estadisticaPal(rs, pal.id) }))
    .filter((x) => x.e.mitjana !== null)
    .map((x) => ({ pal: x.pal, mitjana: x.e.mitjana!, dispersio: x.e.dispersio!, cops: x.e.cops, diferencia: x.e.mitjana! - distancia }))
    .sort((a, b) => Math.abs(a.diferencia) - Math.abs(b.diferencia));
  const m = c[0];
  if (!m) return null;
  // Fora de l'abast del que ha mesurat (més de 20 m o del 15 % de diferència), callar és millor que endevinar
  if (Math.abs(m.diferencia) > Math.max(20, distancia * 0.15)) return null;
  return { ...m, alternativa: c[1] ? { pal: c[1].pal, mitjana: c[1].mitjana } : null };
}

export type Consell = { titol: string; text: string; origen: string; pes: number };
/** Regles transparents. `pes` ordena els consells segons els cops que hi ha en joc per ronda. */
export function consells(rs: Ronda[]): Consell[] {
  if (rs.length < MIN_RONDES_CONSELLS) return [];
  const s = resum(rs);
  const n1 = (x: number) => nombre(x, 1);
  const n0 = (x: number) => nombre(x);
  const o: Consell[] = [];
  if (s.tresPutts.valor !== null && s.tresPutts.mostra >= 36 && s.tresPutts.valor > 10)
    o.push({ titol: tr`Redueix els tres putts`, text: tr`Dedica part de la pràctica als putts llargs, amb l'objectiu de deixar la bola a menys d'un metre.`, origen: tr`Fas tres putts o més en el ${n0(s.tresPutts.valor)} % dels forats (${s.tresPutts.mostra} forats amb putts apuntats). La regla salta per sobre del 10 %.`, pes: (s.tresPutts.valor / 100) * 18 });
  if (s.penalitats.valor !== null && s.penalitats.mostra >= 36 && s.penalitats.valor > 1.5)
    o.push({ titol: tr`Evita les penalitats`, text: tr`Als forats amb aigua o fora de límits, tria el pal que et deixa la bola en joc encara que quedi més curta.`, origen: tr`Sumes ${n1(s.penalitats.valor)} cops de penalitat cada 18 forats (${s.penalitats.mostra} forats amb la dada). La regla salta per sobre d'1,5.`, pes: s.penalitats.valor });
  if (s.carrers.valor !== null && s.carrers.mostra >= 30 && s.carrers.valor < 50) {
    const falla = s.carrersEsquerra + s.carrersDreta;
    const cap = Math.max(s.carrersEsquerra, s.carrersDreta) / (falla || 1);
    o.push({ titol: tr`Més carrers des del tee`, text: cap >= 0.65 ? (s.carrersEsquerra > s.carrersDreta ? tr`Falles sobretot per l'esquerra. Revisa l'alineació i apunta amb més marge cap a la dreta.` : tr`Falles sobretot per la dreta. Revisa l'alineació i apunta amb més marge cap a l'esquerra.`) : tr`Falles pels dos costats per igual. Prova un pal més curt als par 4 més estrets.`, origen: tr`Agafes el ${n0(s.carrers.valor)} % dels carrers en ${s.carrers.mostra} sortides de par 4 i 5: ${s.carrersEsquerra} per l'esquerra i ${s.carrersDreta} per la dreta. La regla salta per sota del 50 %.`, pes: ((50 - s.carrers.valor) / 100) * 14 * 0.5 });
  }
  if (s.scrambling.valor !== null && s.scrambling.mostra >= 30 && s.scrambling.valor < 30)
    o.push({ titol: tr`Entrena el joc curt`, text: tr`Practica l'approach de 10 a 30 metres seguit d'un sol putt, com si fos un forat real.`, origen: tr`Salves el par en el ${n0(s.scrambling.valor)} % dels ${s.scrambling.mostra} forats en què no has agafat el green en regulació. La regla salta per sota del 30 %.`, pes: ((30 - s.scrambling.valor) / 100) * 12 });
  const p = ([3, 4, 5] as const).map((x) => ({ par: x, sobre: s.mitjanaPar[x].valor === null ? null : s.mitjanaPar[x].valor! - x, n: s.mitjanaPar[x].mostra })).filter((x) => x.sobre !== null && x.n >= 10);
  if (p.length >= 2) {
    const pitjor = [...p].sort((a, b) => b.sobre! - a.sobre!)[0]!;
    const resta = p.filter((x) => x !== pitjor);
    const mitjana = resta.reduce((a, x) => a + x.sobre!, 0) / resta.length;
    if (pitjor.sobre! - mitjana > 0.3)
      o.push({ titol: tr`Planifica millor els par ${pitjor.par}`, text: pitjor.par === 3 ? tr`Apunta al centre del green i oblida't de la bandera.` : tr`Decideix abans de sortir des de quina distància vols jugar el tercer cop o l'approach.`, origen: tr`Hi fas ${n1(pitjor.sobre!)} cops sobre el par de mitjana (${pitjor.n} forats), contra ${n1(mitjana)} a la resta. La regla salta amb més de 0,3 cops de diferència.`, pes: (pitjor.sobre! - mitjana) * 4 });
  }
  if (s.gir.valor !== null && s.gir.mostra >= 36 && s.gir.valor < 30)
    o.push({ titol: tr`Agafa un pal més als greens`, text: tr`Compara la distància al centre del green amb la mitjana mesurada de cada pal, no amb el teu millor cop.`, origen: tr`Agafes el ${n0(s.gir.valor)} % dels greens en regulació (${s.gir.mostra} forats amb la dada). La regla salta per sota del 30 %.`, pes: ((30 - s.gir.valor) / 100) * 10 });
  if (s.puttsGir.valor !== null && s.puttsGir.mostra >= 15 && s.puttsGir.valor > 2.1)
    o.push({ titol: tr`Aprofita els greens en regulació`, text: tr`Treballa els putts de 2 a 4 metres: són els que converteixen un green en birdie.`, origen: tr`Fas ${n1(s.puttsGir.valor)} putts de mitjana quan agafes el green en regulació (${s.puttsGir.mostra} greens). La regla salta per sobre de 2,1.`, pes: (s.puttsGir.valor - 2) * 5 });
  return o.sort((a, b) => b.pes - a.pes).slice(0, 3);
}
