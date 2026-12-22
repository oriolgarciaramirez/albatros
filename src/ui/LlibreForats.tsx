import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useState } from 'react';
import type { Perfil, Posicions, Punt, Recorregut, Ronda, Tee } from '../tipus';
import { distancia } from '../lib/geo';
import { data, dist, nombre, respectePar } from '../lib/format';
import { td, tr } from '../lib/i18n';
import { historialForat } from '../lib/partida';
import { indexForat, parForat } from '../lib/ronda';
import { rondesAcabades } from '../pantalles/Inici';
import { Carregant, Fila, Grup } from './components';
import { Icona } from './Icona';
import { EditaNota } from './Nota';

const MapaForat = lazy(() => import('./MapaForat'));
/** Camp de 9 forats: el 12 és el 3 */
export const foratReal = (r: Pick<Recorregut, 'dobleVolta'>, n: number) => (r.dobleVolta && n > 9 ? n - 9 : n);

export function HistorialForat({ campId, r, numero, rondes, tret }: { campId: string; r: Recorregut; numero: number; rondes: Ronda[]; tret?: string }) {
  const h = historialForat(rondes, campId, r.id, numero, tret), n = foratReal(r, numero);
  return (
    <>
      <Grup titol={tr`El meu historial al forat ${numero}`}>
        {h.vegades ? (
          <>
            <Fila titol={tr`Mitjana`} detall={h.vegades === 1 ? tr`Jugat un cop` : tr`Jugat ${h.vegades} cops`} valor={h.mitjana === null ? '–' : <b className="xifra">{nombre(h.mitjana, 1)}</b>} />
            <Fila titol={tr`Millor resultat`} valor={h.millor === null ? '–' : <b className="xifra">{h.millor}</b>} />
            {h.putts !== null && <Fila titol={tr`Putts de mitjana`} valor={<b className="xifra">{nombre(h.putts, 1)}</b>} />}
            <Fila titol={tr`Últims cops`} detall={h.ultims.map((u) => `${data(u.data).slice(0, 5)}: ${u.cops ?? '–'}${u.cops === null ? '' : ` (${respectePar(u.cops - u.par)})`}`).join(' · ')} />
          </>
        ) : <Fila titol={tr`Encara no l'has jugat`} />}
      </Grup>
      <Grup titol={tr`La meva nota`} farcit><EditaNota key={n} campId={campId} recorregutId={r.id} numero={n} etiqueta={tr`Nota del forat ${numero}`} lloc={tr`Per on convé anar, on és el perill, quin pal vas fer servir…`} /></Grup>
    </>
  );
}

/** Distàncies en línia recta des del tee cartografiat. */
export function DistanciesTee({ pos, perfil }: { pos: Posicions; perfil: Perfil }) {
  if (!pos.tee || !pos.centre) return null;
  const des = pos.tee, dc = distancia(des, pos.centre);
  const obs = pos.obstacles.map((o) => ({ ...o, d: distancia(des, o) })).filter((o) => o.d > 8 && o.d < dc + 40).sort((a, b) => a.d - b.d);
  const u = (p: Punt | null) => (p ? dist(distancia(des, p), perfil.unitat) : '–');
  return (
    <Grup titol={tr`Des del tee`} peu={tr`En línia recta des del tee marcat al mapa. La longitud oficial pot ser una altra.`}>
      <Fila titol={tr`Entrada del green`} valor={<span className="xifra">{u(pos.entrada)}</span>} />
      <Fila titol={tr`Centre del green`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{u(pos.centre)}</b>} />
      <Fila titol={tr`Fons del green`} valor={<span className="xifra">{u(pos.fons)}</span>} />
      {obs.map((o, i) => <Fila key={i} icona={o.tipus === 'aigua' ? 'gota' : 'bola'} titol={o.tipus === 'aigua' ? tr`Aigua` : tr`Búnquer`} detall={tr`Al green li queden ${dist(distancia(o, pos.centre!), perfil.unitat)}`} valor={<span className="xifra">{dist(o.d, perfil.unitat)}</span>} />)}
    </Grup>
  );
}

export function LlibreForats({ campId, centreCamp, r, tee, perfil }: { campId: string; centreCamp: Punt; r: Recorregut; tee: Tee; perfil: Perfil }) {
  const rondes = useLiveQuery(rondesAcabades) ?? [];
  const [n, setN] = useState(1);
  const [toc, setToc] = useState<Punt | null>(null);
  const f = r.forats.find((x) => x.numero === n) ?? r.forats[0]!;
  const vesA = (k: number) => { setN(k); setToc(null); };
  const pos = f.posicions, m = f.metresPerTee[tee.id];
  return (
    <>
      <div className="forats-tira" role="group" aria-label={tr`Tria un forat`} style={{ marginBottom: 14 }}>
        {r.forats.map((x) => <button key={x.numero} aria-pressed={x.numero === f.numero} aria-label={tr`Forat ${x.numero}`} onClick={() => vesA(x.numero)}>{x.numero}</button>)}
      </div>
      <section className="forat-cap">
        <div className="forat-num" aria-hidden="true">{f.numero}</div>
        <div className="forat-dades">
          <div><span>{tr`Par`}</span><br /><b>{parForat(f, tee)}</b></div>
          <div><span>{td(tee.nom)}</span><br /><b>{m ? dist(m, perfil.unitat) : '–'}</b></div>
          <div><span>{tr`Hàndicap`}</span><br /><b>{indexForat(f, tee) ?? '–'}</b></div>
        </div>
      </section>
      {pos?.centre ? (
        <>
          <Suspense fallback={<Carregant text={tr`Carregant l'ortofoto…`} />}><MapaForat key={`${r.id}-${f.numero}`} posicions={pos} centreCamp={centreCamp} jo={null} editable={false} onCentre={() => {}} toc={toc} onToc={setToc} /></Suspense>
          <div className="parell" aria-live="polite" style={{ margin: '12px 0' }}>
            <div className="dada"><span>{tr`Del tee al punt`}</span><b className={toc && pos.tee ? '' : 'buit'}>{toc && pos.tee ? dist(distancia(pos.tee, toc), perfil.unitat) : '–'}</b></div>
            <div className="dada"><span>{tr`Del punt al green`}</span><b className={toc ? '' : 'buit'}>{toc ? dist(distancia(toc, pos.centre), perfil.unitat) : '–'}</b></div>
          </div>
          {!toc && <p className="nota" style={{ margin: '0 4px 16px' }}>{tr`Toca el mapa per mesurar fins a qualsevol punt.`}</p>}
          <DistanciesTee pos={pos} perfil={perfil} />
        </>
      ) : <div className="carta farcit grup"><p><b>{tr`Mapa del forat: no disponible`}</b></p><p className="nota">{tr`Aquest green encara no està situat. El pots marcar tu durant una ronda, amb el botó Mapa.`}</p></div>}
      <HistorialForat campId={campId} r={r} numero={f.numero} rondes={rondes} />
      <div className="botons grup">
        <button className="boto suau" disabled={f === r.forats[0]} onClick={() => vesA(f.numero - 1)}><Icona nom="enrere" mida={20} />{tr`Anterior`}</button>
        <button className="boto suau" disabled={f === r.forats.at(-1)} onClick={() => vesA(f.numero + 1)}>{tr`Següent`}<Icona nom="cap" mida={20} /></button>
      </div>
    </>
  );
}
