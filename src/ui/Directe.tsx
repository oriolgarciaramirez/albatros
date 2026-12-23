import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import type { Ronda } from '../tipus';
import { activitat, classificacio, horesMinuts } from '../lib/activitat';
import { bd } from '../lib/bd';
import type { Discrepancia } from '../lib/directe';
import { ves } from '../lib/encaminador';
import { nombre } from '../lib/format';
import { tr } from '../lib/i18n';
import { RONDA_DIRECTE_MS } from '../lib/ronda';
import { directeActiu, motorViu, useAra, useViu, type Connexio } from '../lib/viu';
import { Avis } from './components';
import { Icona } from './Icona';

/** Manté connectada la partida compartida més recent mentre l'app és oberta, a qualsevol pantalla. */
export function MotorDirecte() {
  const r = useLiveQuery(async () => (directeActiu ? ((await bd.rondes.filter((x) => !!x.directe && Date.now() - new Date(x.comencada ?? x.data).getTime() < RONDA_DIRECTE_MS).toArray()).sort((a, b) => (b.comencada ?? b.data).localeCompare(a.comencada ?? a.data))[0] ?? null) : null));
  const clau = r ? `${r.id}:${r.directe!.codi}` : '';
  useEffect(() => { if (!clau || !r) return; let mort = false; void motorViu().then((m) => { if (!mort) m.connecta(r); }).catch(() => {}); return () => { mort = true; void motorViu().then((m) => m.atura()).catch(() => {}); }; }, [clau]);
  useEffect(() => { if (!directeActiu) return; const id = setTimeout(() => void bd.rondes.filter((x) => !!x.directe && Date.now() - new Date(x.data).getTime() > 7 * 864e5).count().then((n) => { if (n && navigator.onLine) void motorViu().then((m) => m.neteja()); }).catch(() => {}), 8000); return () => clearTimeout(id); }, []);
  return null;
}

export const textConnexio = (c: Connexio) => ({ connectant: tr`Connectant…`, connectat: tr`En directe`, sense: tr`Sense connexió` })[c];
export const PuntViu = ({ c }: { c: Connexio | 'mai' | 'desconnectat' }) => <i className={`punt-viu ${c}`} aria-hidden="true" />;

/** Una línia a la targeta: temps, distància i, si és compartida, com va la connexió i la classificació. */
export function TiraViva({ r }: { r: Ronda }) {
  const ara = useAra(15_000), rastre = useLiveQuery(() => bd.rastres.get(r.id), [r.id]), v = useViu(r.id), a = activitat(r, rastre, ara);
  const c = r.jugadors.length > 1 ? classificacio(r).find((x) => x.j.jo) : null, amb = c && c.t.jugats ? tr`Posició ${c.pos} de ${r.jugadors.length}` : null;
  return (
    <button className="tira-viva" onClick={() => ves(`/ronda/${r.id}/activitat`)}>
      {r.directe && <span className="estat-viu"><PuntViu c={v?.connexio ?? 'connectant'} />{v?.connexio === 'sense' && v.pendents ? tr`Sense connexió, ${v.pendents} per pujar` : textConnexio(v?.connexio ?? 'connectant')}</span>}
      {a.rellotge ? <span><Icona nom="rellotge" mida={16} />{horesMinuts(a.durada)}</span> : !r.directe && <span>{tr`Activitat`}</span>}
      {a.metres !== null && <span><Icona nom="ruta" mida={16} />{tr`${nombre(a.metres / 1000, 1)} km`}</span>}
      {amb && <span><Icona nom="trofeu" mida={16} />{amb}</span>}
      <span className="nomes-lector">{tr`Obre l'activitat`}</span><Icona nom="cap" mida={14} />
    </button>
  );
}

const valor = (x: { c: number | null; a: boolean }) => (x.a ? tr`bola aixecada` : x.c === null ? tr`cap resultat` : String(x.c));
/** Dues persones han apuntat coses diferents: es pregunta, mai es tria sol. */
export function Discrepancies({ r, l }: { r: Ronda; l: Discrepancia[] }) {
  const [fent, setFent] = useState(false), d = l[0]; if (!d) return null;
  const nom = (id: string) => r.jugadors.find((j) => j.id === id)?.nom ?? tr`Un jugador`, qui = r.jugadors.find((j) => j.id === d.j);
  const tria = async (meu: boolean) => { setFent(true); await (await motorViu()).tria(d.clau, meu); setFent(false); };
  return (
    <Avis><b>{qui?.jo ? tr`Forat ${d.f}: el teu resultat no coincideix` : tr`Forat ${d.f}: el resultat de ${nom(d.j)} no coincideix`}</b><br />{tr`${nom(d.per)} hi ha apuntat ${valor(d.seu)}, i en aquest telèfon hi ha ${valor(d.meu)}.`}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}><button className="boto petit" disabled={fent} onClick={() => void tria(false)}>{tr`Val ${valor(d.seu)}`}</button><button className="boto petit suau" disabled={fent} onClick={() => void tria(true)}>{tr`Val ${valor(d.meu)}`}</button></div>
      {l.length > 1 && <small>{tr`En queden ${l.length - 1} més.`}</small>}</Avis>
  );
}
