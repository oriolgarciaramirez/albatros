import type { PlaPractica } from '../tipus';
import type { Analisi, Area } from './partida';
import { tr } from './i18n';

export type Exercici = { id: string; nom: string; text: string; joc?: string };
export type BlocPla = { area: Area | 'escalfament' | 'joc'; minuts: number; e: Exercici };
export type Sessio = { id: string; n: number; lloc: string; blocs: BlocPla[] };
export type Pla = { sessions: Sessio[]; ambDades: boolean; forats: number; pesos: { area: Area; pct: number }[] };

const EXERCICIS = (): Record<Area, Exercici[]> => ({
  arribar: [
    { id: 'zona', nom: tr`Zona de 20 metres`, text: tr`Tria una zona de 20 metres d'ample al camp de pràctiques. Fes grups de 5 boles amb un ferro mig i compta quantes hi cauen.` },
    { id: 'canvi', nom: tr`Un pal cada bola`, text: tr`Canvia de pal i d'objectiu a cada bola, com si juguessis els teus forats. Fes la rutina sencera abans de cada cop.` },
    { id: 'tresquarts', nom: tr`Swing de tres quarts`, text: tr`Boles a tres quarts de velocitat, buscant el centre de la cara del pal. Puja el ritme només si en fas 4 de 5 netes.` },
    { id: 'sortida', nom: tr`Carrer imaginari`, text: tr`Marca un carrer de 30 metres entre dues referències. Fes 10 sortides amb el pal que fas servir als par 4 i apunta quantes hi queden.` },
  ],
  curt: [
    { id: 'approach20', nom: tr`Approach de 20 metres`, text: tr`Joc amb puntuació: deu boles des de 20 metres.`, joc: 'approach20' },
    { id: 'par18', nom: tr`Par 18`, text: tr`Joc amb puntuació: nou recuperacions al voltant del green.`, joc: 'par18' },
    { id: 'caiguda', nom: tr`On cau la bola`, text: tr`Posa una tovallola a un terç del camí cap al forat i fes que la bola hi caigui i després rodi. 20 boles amb dos pals diferents.` },
    { id: 'wedges', nom: tr`Escala de wedges`, text: tr`Joc amb puntuació: de 40 a 80 metres.`, joc: 'wedges' },
  ],
  putts: [
    { id: 'escala', nom: tr`Escala d'1, 2 i 3 metres`, text: tr`Joc amb puntuació: cinc putts des de cada distància.`, joc: 'escala' },
    { id: 'distancia', nom: tr`Control de distància`, text: tr`Joc amb puntuació: deu putts de 10 metres.`, joc: 'distancia' },
    { id: 'porta', nom: tr`La porta`, text: tr`Clava dos tees una mica més amples que el putter i fes 20 putts d'un metre i mig sense tocar-los.` },
    { id: 'rellotge', nom: tr`El rellotge`, text: tr`Joc amb puntuació: dotze putts al voltant del forat.`, joc: 'rellotge' },
  ],
  penalitats: [
    { id: 'segur', nom: tr`La sortida segura`, text: tr`Tria el pal que mai no et deixa sense bola. Fes 10 sortides amb aquest pal i compta quantes jugaries sense penalitat.` },
    { id: 'costat', nom: tr`Un costat prohibit`, text: tr`Imagina't aigua a un costat. Fes 5 boles sense que cap hi vagi. Si en falla una, torna a començar. Després, l'altre costat.` },
    { id: 'pla', nom: tr`Pla de forats`, text: tr`Obre el llibre de forats del teu camp i decideix, als 4 forats on més penalitats fas, amb quin pal sortiràs i cap on apuntaràs.` },
  ],
});
/** Setmana ISO: el pla canvia cada dilluns i és el mateix a tots els aparells */
export function setmana(d = new Date()): string { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7)); const a = x.getUTCFullYear(); return `${a}-${String(Math.ceil(((x.getTime() - Date.UTC(a, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`; }

/**
 * Regles: cada àrea rep temps en proporció als cops que hi perds (mínim un 10 %), de cada sessió la primera part és per a la que
 * toca més, i els exercicis van canviant setmana a setmana. Sense 18 forats amb putts apuntats el repartiment és equilibrat i es diu.
 */
export function plaSetmanal(an: Analisi, p: PlaPractica, set = setmana(), minim = 18): Pla {
  const E = EXERCICIS(), arees: Area[] = ['arribar', 'curt', 'putts', 'penalitats'], amb = an.forats >= minim;
  const cops = (a: Area) => Math.max(0, an.perdues.find((x) => x.area === a)?.cops ?? 0), tot = arees.reduce((s, a) => s + cops(a), 0);
  const base = { arribar: 0.35, curt: 0.25, putts: 0.3, penalitats: 0.1 };
  let w = arees.map((area) => ({ area, pct: amb && tot > 0.5 ? Math.max(0.1, cops(area) / tot) : base[area] })); const s = w.reduce((a, x) => a + x.pct, 0); w = w.map((x) => ({ ...x, pct: x.pct / s })).sort((a, b) => b.pct - a.pct);
  const llavor = Number(set.replace('-', '')), n = p.dies, sessions: Sessio[] = [], deute = new Map(w.map((x) => [x.area, x.pct * n * 2])), usats = new Map<Area, number>();
  for (let i = 0; i < n; i++) {
    const treball = p.minuts - Math.max(5, Math.round(p.minuts * 0.15 / 5) * 5), tria: Area[] = [];
    for (let k = 0; k < 2; k++) { const a = [...deute].filter(([x]) => !tria.includes(x)).sort((x, y) => y[1] - x[1])[0]![0]; tria.push(a); deute.set(a, deute.get(a)! - 1); }
    tria.sort((a, b) => w.findIndex((x) => x.area === a) - w.findIndex((x) => x.area === b));
    const p0 = w.find((x) => x.area === tria[0])!.pct, p1 = w.find((x) => x.area === tria[1])!.pct, m0 = Math.max(5, Math.min(treball - 5, Math.round((treball * p0) / (p0 + p1) / 5) * 5));
    const bloc = (a: Area, minuts: number): BlocPla => { const u = usats.get(a) ?? 0; usats.set(a, u + 1); return { area: a, minuts, e: E[a][(llavor + u) % E[a].length]! }; };
    const blocs: BlocPla[] = [{ area: 'escalfament', minuts: p.minuts - treball, e: { id: 'escalfa', nom: tr`Escalfament`, text: tr`Mobilitat i boles curtes, pujant a poc a poc.` } }, bloc(tria[0]!, m0), bloc(tria[1]!, treball - m0)];
    const green = tria.every((a) => a === 'putts' || a === 'curt'), camp = tria.every((a) => a === 'arribar' || a === 'penalitats');
    sessions.push({ id: `pla-${set}-${i + 1}`, n: i + 1, lloc: green ? tr`Zona de putt i approach` : camp ? tr`Camp de pràctiques` : tr`Camp de pràctiques i green`, blocs });
  }
  return { sessions, ambDades: amb && tot > 0.5, forats: an.forats, pesos: w };
}

export type Pas = { nom: string; text: string; seg: number };
/** Escalfament abans de sortir. Moviments suaus: si alguna cosa fa mal, es deixa. */
export function escalfament(minuts: 10 | 20 | 30): Pas[] {
  const cos: Pas[] = [
    { nom: tr`Camina de pressa`, text: tr`Al lloc o pel voltant, per entrar en calor.`, seg: 60 }, { nom: tr`Espatlles`, text: tr`Cercles amples amb els braços, endavant i endarrere.`, seg: 40 }, { nom: tr`Gir de tronc`, text: tr`Amb un pal creuat a les espatlles, gira a poc a poc cap a cada costat.`, seg: 60 },
    { nom: tr`Malucs`, text: tr`Una mà en un pal per aguantar-te i balanceja cada cama endavant i endarrere.`, seg: 60 }, { nom: tr`Canells i avantbraços`, text: tr`Cercles amb els canells i obre i tanca les mans.`, seg: 30 }, { nom: tr`Swings suaus`, text: tr`Deu swings sense bola, cada cop una mica més llargs.`, seg: 60 },
  ];
  const putt: Pas = { nom: tr`Putts llargs`, text: tr`Sense mirar el forat: només per saber com corre el green avui.`, seg: minuts === 10 ? 180 : 240 }, curts: Pas = { nom: tr`Putts d'un metre`, text: tr`Emboca'n uns quants per sortir amb confiança.`, seg: minuts === 10 ? 60 : 120 };
  const boles: Pas[] = [{ nom: tr`Wedges`, text: tr`8 o 10 boles curtes, buscant el contacte.`, seg: 180 }, { nom: tr`Ferros mitjans`, text: tr`8 boles amb un objectiu concret.`, seg: 180 }, { nom: tr`Pal de la primera sortida`, text: tr`5 boles amb la rutina sencera. L'última, com si fos el forat 1.`, seg: 180 }];
  return minuts === 10 ? [...cos.slice(0, 3), cos[5]!, putt, curts] : minuts === 20 ? [...cos, ...boles.map((b) => ({ ...b, seg: 140 })), putt, curts] : [...cos, ...boles.map((b) => ({ ...b, seg: 220 })), { nom: tr`Approachs`, text: tr`10 boles al voltant del green.`, seg: 240 }, putt, curts];
}
export const rutinaInicial = (): string[] => [tr`Mira el cop des de darrere i tria un objectiu petit`, tr`Decideix el pal i no el canviïs`, tr`Un swing de prova sentint el cop que vols`, tr`Col·loca't, mira l'objectiu un cop`, tr`Respira i tira abans de 5 segons`];
