import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Perfil, TipusCamp } from '../tipus';
import { bd } from '../lib/bd';
import { consells, estadisticaPal, evolucio, filtraRondes, MIN_COPS_MITJANA, MIN_RONDES_CONSELLS, resum, type Filtre, type Indicador } from '../lib/estadistiques';
import { dist, nombre, plural } from '../lib/format';
import { ves } from '../lib/encaminador';
import { Carregant, Estat, Fila, FilaTria, Grup, Pantalla, Segment } from '../ui/components';
import { Evolucio } from '../ui/Evolucio';
import { rondesAcabades } from './Inici';

const mostra = (i: Indicador) => (i.unitat === 'rondes' ? plural(i.mostra, 'ronda', 'rondes') : plural(i.mostra, 'forat', 'forats'));
function Dada({ nom, i, f, nota }: { nom: string; i: Indicador; f: (x: number) => string; nota?: string }) {
  return <div className="dada"><span>{nom}</span>{i.valor === null ? <b className="buit">Sense dades</b> : <b>{f(i.valor)}</b>}<small>{i.valor === null ? nota ?? 'No s’ha apuntat mai' : `${nota ? nota + '. ' : ''}${mostra(i)}`}</small></div>;
}
const pc = (x: number) => `${nombre(x)} %`;
const sig = (x: number) => (x > 0 ? '+' : '') + nombre(x, 1);

export function Estadistiques({ perfil }: { perfil: Perfil }) {
  const totes = useLiveQuery(rondesAcabades);
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray());
  const [f, setF] = useState<Filtre>({ periode: 'tot', campId: 'tots', tipus: 'golf' });
  if (!totes || !pals) return <Pantalla titol="Estadístiques"><Carregant /></Pantalla>;
  const camps = [...new Map(totes.filter((r) => r.copia.tipus === f.tipus).map((r) => [r.campId, r.copia.campNom]))];
  const rs = filtraRondes(totes, f);
  const s = resum(rs);
  const cs = perfil.competicio ? [] : consells(rs);
  const max = Math.max(1, ...s.distribucio.map((d) => d.n)), tot = s.distribucio.reduce((a, d) => a + d.n, 0);
  const distPals = pals.map((p) => ({ p, e: estadisticaPal(totes, p.id) })).filter((x) => x.e.cops > 0);
  const maxPal = Math.max(1, ...distPals.map((x) => x.e.mitjana ?? 0));
  return (
    <Pantalla titol="Estadístiques">
      <Segment bloc etiqueta="Tipus de camp" opcions={[{ v: 'golf', t: 'Golf' }, { v: 'pitch_and_putt', t: 'Pitch and putt' }]} valor={f.tipus} onCanvi={(tipus: TipusCamp) => setF({ ...f, tipus, campId: 'tots' })} />
      <Grup>
        <FilaTria titol="Període" valor={f.periode} onCanvi={(v) => setF({ ...f, periode: v as Filtre['periode'] })} opcions={[{ v: 'tot', t: 'Sempre' }, { v: 'any', t: 'Aquest any' }, { v: '90', t: 'Últims 90 dies' }, { v: '30', t: 'Últims 30 dies' }]} />
        <FilaTria titol="Camp" valor={f.campId} onCanvi={(campId) => setF({ ...f, campId })} opcions={[{ v: 'tots', t: 'Tots' }, ...camps.map(([v, t]) => ({ v, t }))]} />
      </Grup>
      {!rs.length ? (
        <Estat icona="grafic" titol={totes.length ? 'Cap ronda amb aquests filtres' : 'Encara no hi ha dades'} text={totes.length ? 'Canvia el període, el camp o el tipus.' : 'Acaba una ronda i aquí veuràs on guanyes i on perds cops.'}>{!totes.length && <button className="boto petit" onClick={() => ves('/jugar')}>Començar ronda</button>}</Estat>
      ) : (
        <>
          <p className="subtitol" style={{ margin: '0 4px 12px' }}>{plural(rs.length, 'ronda', 'rondes')} i {plural(s.forats, 'forat', 'forats')}. Sota cada xifra hi ha sobre quantes dades es calcula.</p>
          <section className="grup"><h2>Resultat</h2>
            <div className="graella-dades">
              <Dada nom="Respecte al par" i={s.respecte18} f={sig} nota="Cada 18 forats" />
              <Dada nom="Punts Stableford" i={s.punts18} f={(x) => nombre(x, 1)} nota="Cada 18 forats" />
            </div></section>
          <Evolucio punts={evolucio(rs)} />
          <Grup titol="Distribució" farcit peu={`Sobre ${plural(tot, 'forat', 'forats')}. Les boles aixecades compten com a doble o pitjor.`}>
            <div className="barres">{s.distribucio.map((d, i) => <div className="barra" key={d.nom}><span>{d.nom}</span><i className={i < 2 ? '' : i === 2 ? 'neutre' : 'sobre'} style={{ width: `${(d.n / max) * 100}%` }} /><span>{d.n} · {nombre(tot ? (d.n / tot) * 100 : 0)} %</span></div>)}</div>
          </Grup>
          <Grup titol="Mitjana de cops">
            {([3, 4, 5] as const).filter((p) => f.tipus === 'golf' || p === 3).map((p) => <Fila key={p} titol={`Par ${p}`} detall={mostra(s.mitjanaPar[p])} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{s.mitjanaPar[p].valor === null ? 'Sense dades' : nombre(s.mitjanaPar[p].valor!, 2)}</b>} />)}
          </Grup>
          <section className="grup"><h2>Joc</h2>
            <div className="graella-dades">
              {f.tipus === 'golf' && <Dada nom="Carrers" i={s.carrers} f={pc} nota={s.carrers.valor === null ? undefined : `${s.carrersEsquerra} per l'esquerra, ${s.carrersDreta} per la dreta`} />}
              <Dada nom="GIR" i={s.gir} f={pc} />
              <Dada nom="Scrambling" i={s.scrambling} f={pc} nota={s.scrambling.valor === null ? undefined : 'Par o millor sense GIR'} />
              <Dada nom="Putts per ronda" i={s.puttsRonda} f={(x) => nombre(x, 1)} nota={s.puttsRonda.valor === null ? 'Calen 18 forats amb putts' : undefined} />
              <Dada nom="Putts per GIR" i={s.puttsGir} f={(x) => nombre(x, 2)} />
              <Dada nom="Tres putts" i={s.tresPutts} f={pc} nota={s.tresPutts.valor === null ? undefined : 'Tres o més'} />
              <Dada nom="Par des del búnquer" i={s.bunkerSalvat} f={pc} />
              <Dada nom="Penalitats" i={s.penalitats} f={(x) => nombre(x, 1)} nota="Cada 18 forats" />
            </div></section>
          {!perfil.competicio && <Grup titol="Consells" peu="Regles fixes sobre les teves dades. No hi intervé cap servei extern.">
            {rs.length < MIN_RONDES_CONSELLS ? <Fila icona="info" titol={`Calen ${MIN_RONDES_CONSELLS} rondes`} detall={`En tens ${rs.length} amb aquests filtres.`} />
              : cs.length ? cs.map((c) => <Fila key={c.titol} icona="bandera" titol={c.titol} detall={<><span style={{ color: 'var(--text)' }}>{c.text}</span><br />D'on surt: {c.origen}</>} />)
              : <Fila icona="fet" titol="Cap regla destaca" detall="Apunta putts, carrers i penalitats per tenir consells més concrets." />}
          </Grup>}
        </>
      )}
      <Grup titol="Distància per pal" peu={`Cops mesurats amb GPS en totes les rondes. La mitjana surt a partir de ${MIN_COPS_MITJANA} cops.`} farcit={distPals.length > 0}>
        {distPals.length ? <div className="barres">{distPals.map(({ p, e }) => <div className="barra" key={p.id}><span>{p.nom}</span>{e.mitjana !== null ? <i style={{ width: `${(e.mitjana / maxPal) * 100}%` }} /> : <small style={{ color: 'var(--text2)' }}>{e.cops} de {MIN_COPS_MITJANA} cops</small>}<span>{e.mitjana !== null ? dist(e.mitjana, perfil.unitat) : ''}</span></div>)}</div>
          : <Fila icona="regle" titol="Cap cop mesurat" detall="Durant la ronda, activa el GPS i prem Mesura cop." />}
      </Grup>
    </Pantalla>
  );
}
