import type { Ronda } from '../tipus';
import { tr } from './i18n';
import { RATXA_FORTA, type Previsio } from './meteo';
import { foratsDeRonda, jugat, troba } from './ronda';

export type AvisPartida = { id: string; to: 'mal' | 'avis' | 'info'; text: string };
const MINUTS_FORAT = 14;
const dos = (n: number) => String(n).padStart(2, '0');
export const clauHora = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:00`;

/** Avisos dins l'app mentre es juga. Els de seguretat (llamps, fosc) surten sempre; el vent, no en competició. */
export function avisosPartida(r: Ronda, p: Previsio | null, ara = new Date()): AvisPartida[] {
  const o: AvisPartida[] = [], fs = foratsDeRonda(r), jo = r.jugadors.find((j) => j.jo)!;
  const fets = fs.filter((f) => jugat(troba(r, jo.id, f.numero))).length, queden = fs.length - fets;
  if (p) {
    const i = p.hores.findIndex((h) => h.hora === clauHora(ara)), prop = i < 0 ? [] : p.hores.slice(i, i + 3);
    const llamp = prop.find((h) => h.codi >= 95);
    if (llamp) { const h = llamp.hora.slice(11, 16); o.push({ id: 'tempesta', to: 'mal', text: tr`Tempesta prevista cap a les ${h}. Si sents un tro, deixa de jugar i refugia't.` }); }
    const pluja = prop.slice(0, 2).find((h) => (h.probPluja ?? 0) >= 60 && h.pluja >= 0.3);
    if (pluja && !llamp) { const h = pluja.hora.slice(11, 16); o.push({ id: 'pluja', to: 'avis', text: tr`Pluja probable cap a les ${h} (${pluja.probPluja} %).` }); }
    const ratxa = Math.max(0, ...prop.map((h) => h.ratxa));
    if (ratxa >= RATXA_FORTA && !r.competicio) o.push({ id: 'ratxes', to: 'avis', text: tr`Ratxes de fins a ${Math.round(ratxa)} km/h les properes hores.` });
    const posta = p.dies.find((d) => d.data === clauHora(ara).slice(0, 10))?.posta;
    if (posta && queden > 0) {
      const min = (Date.parse(posta) - ara.getTime()) / 60000;
      if (min > 0 && min < queden * MINUTS_FORAT) { const h = posta.slice(11, 16); o.push({ id: 'fosc', to: 'avis', text: tr`El sol es pon a les ${h}. Al ritme habitual no acabaràs els ${queden} forats que queden.` }); }
    }
  }
  const i = fs.findIndex((f) => f.numero === r.foratActual);
  const buits = fs.slice(0, Math.max(0, i)).filter((f) => !jugat(troba(r, jo.id, f.numero))).map((f) => f.numero);
  if (buits.length && fets) o.push({ id: 'buits', to: 'info', text: buits.length === 1 ? tr`Falta apuntar el forat ${buits[0]}.` : tr`Falta apuntar els forats ${buits.join(', ')}.` });
  if (ara.getTime() - Date.parse(r.data) > 8 * 36e5) o.push({ id: 'oblidada', to: 'info', text: tr`Aquesta partida es va començar fa més de 8 hores. Si ja l'has acabada, desa-la.` });
  return o;
}
