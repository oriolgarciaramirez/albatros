import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Perfil, TipusCamp } from '../tipus';
import { bd, nomPal } from '../lib/bd';
import { consells, estadisticaPal, evolucio, filtraRondes, MIN_COPS_MITJANA, resum, type Filtre, type Indicador } from '../lib/estadistiques';
import { dist, nombre, plural } from '../lib/format';
import { MIN_FORATS_ANALISI, onPerdoCops, tendencia, textArea } from '../lib/partida';
import { Icona } from '../ui/Icona';
import { BLOCS_STATS } from './Personalitza';
import { ves } from '../lib/encaminador';
import { Carregant, Estat, Fila, FilaTria, Grup, Pantalla, Segment } from '../ui/components';
import { Evolucio } from '../ui/Evolucio';
import { rondesAcabades } from './Inici';
import { tr } from '../lib/i18n';

const mostra = (i: Indicador) => (i.unitat === 'rondes' ? plural(i.mostra, tr`ronda`, tr`rondes`) : plural(i.mostra, tr`forat`, tr`forats`));
function Dada({ nom, i, f, nota }: { nom: string; i: Indicador; f: (x: number) => string; nota?: string }) {
  return <div className="dada"><span>{nom}</span>{i.valor === null ? <b className="buit">{tr`Sense dades`}</b> : <b>{f(i.valor)}</b>}<small>{i.valor === null ? nota ?? tr`No s'ha apuntat mai` : `${nota ? nota + '. ' : ''}${mostra(i)}`}</small></div>;
}
const pc = (x: number) => `${nombre(x)} %`;
const sig = (x: number) => (x > 0 ? '+' : '') + nombre(x, 1);

export function Estadistiques({ perfil }: { perfil: Perfil }) {
  const totes = useLiveQuery(rondesAcabades);
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray());
  const [f0, setF] = useState<Filtre | null>(null);
  if (!totes || !pals) return <Pantalla titol={tr`Estadístiques`}><Carregant /></Pantalla>;
  // S'obre amb el tipus de camp de l'última ronda
  const f: Filtre = f0 ?? { periode: 'tot', campId: 'tots', tipus: totes[0]?.copia.tipus ?? 'golf' };
  const veu = (b: (typeof BLOCS_STATS)[number]) => !perfil.statsAmagades.includes(b);
  const filtrat = f.periode !== 'tot' || f.campId !== 'tots';
  const camps = [...new Map(totes.filter((r) => r.copia.tipus === f.tipus).map((r) => [r.campId, r.copia.campNom]))];
  const rs = filtraRondes(totes, f);
  const s = resum(rs);
  const cs = consells(rs), an = onPerdoCops(rs), ten = tendencia(rs), maxArea = Math.max(0.1, ...an.perdues.map((x) => x.cops));
  const max = Math.max(1, ...s.distribucio.map((d) => d.n)), tot = s.distribucio.reduce((a, d) => a + d.n, 0);
  const distPals = pals.map((p) => ({ p, e: estadisticaPal(totes, p) })).filter((x) => x.e.cops > 0);
  const maxPal = Math.max(1, ...distPals.map((x) => x.e.mitjana ?? 0));
  return (
    <Pantalla titol={tr`Estadístiques`} accions={<button className="rodo" onClick={() => ves('/ajustos/personalitza')} aria-label={tr`Tria quines estadístiques vols veure`}><Icona nom="ajustos" /></button>}>
      <Grup><Fila icona="video" titol={tr`Coach`} detall={tr`Vídeo del swing, pla d'entrenament i jocs de pràctica`} a="/coach" /><Fila icona="llista" titol={tr`Totes les rondes`} detall={tr`Targeta, resum i traça de cada una`} a="/rondes" /><Fila icona="trofeu" titol={tr`Rècords i reptes`} detall={tr`Les teves millors marques, i reptes amb amics`} a="/reptes" /></Grup>
      <div className="accions dreceres"><button onClick={() => ves('/estadistiques/objectius')}><Icona nom="diana" />{tr`Objectius`}</button><button onClick={() => ves('/estadistiques/compara')}><Icona nom="grafic" />{tr`Compara`}</button><button onClick={() => ves('/estadistiques/forats')}><Icona nom="bandera" />{tr`Per forats`}</button><button onClick={() => ves('/estadistiques/mapa')}><Icona nom="mapa" />{tr`Mapa de cops`}</button></div>
      <Segment bloc etiqueta={tr`Tipus de camp`} opcions={[{ v: 'golf', t: tr`Golf` }, { v: 'pitch_and_putt', t: tr`Pitch and putt` }]} valor={f.tipus} onCanvi={(tipus: TipusCamp) => setF({ ...f, tipus, campId: 'tots' })} />
      <Grup>
        <FilaTria titol={tr`Període`} valor={f.periode} onCanvi={(v) => setF({ ...f, periode: v as Filtre['periode'] })} opcions={[{ v: 'tot', t: tr`Sempre` }, { v: 'any', t: tr`Aquest any` }, { v: '90', t: tr`Últims 90 dies` }, { v: '30', t: tr`Últims 30 dies` }]} />
        <FilaTria titol={tr`Camp`} valor={f.campId} onCanvi={(campId) => setF({ ...f, campId })} opcions={[{ v: 'tots', t: tr`Tots` }, ...camps.map(([v, t]) => ({ v, t }))]} />
      </Grup>
      {filtrat && <div className="xips" role="group" aria-label={tr`Filtres actius`}>
        {f.periode !== 'tot' && <button className="xip" onClick={() => setF({ ...f, periode: 'tot' })}>{{ any: tr`Aquest any`, 90: tr`Últims 90 dies`, 30: tr`Últims 30 dies` }[f.periode]}<Icona nom="x" mida={14} /></button>}
        {f.campId !== 'tots' && <button className="xip" onClick={() => setF({ ...f, campId: 'tots' })}>{camps.find(([v]) => v === f.campId)?.[1]}<Icona nom="x" mida={14} /></button>}
        <button className="xip neteja" onClick={() => setF({ ...f, periode: 'tot', campId: 'tots' })}>{tr`Neteja`}</button>
      </div>}
      {!rs.length ? (
        <Estat icona="grafic" titol={totes.length ? tr`Cap ronda amb aquests filtres` : tr`Encara no hi ha dades`} text={totes.length ? tr`Canvia el període, el camp o el tipus.` : tr`Acaba una ronda i aquí veuràs on guanyes i on perds cops.`}>{!totes.length && <button className="boto petit" onClick={() => ves('/jugar')}>{tr`Començar ronda`}</button>}</Estat>
      ) : (
        <>
          <p className="subtitol" style={{ margin: '0 4px 12px' }}>{tr`${plural(rs.length, tr`ronda`, tr`rondes`)} i ${plural(s.forats, tr`forat`, tr`forats`)}. Sota cada xifra hi ha sobre quantes dades es calcula.`}</p>
          {veu('perdues') && <Grup titol={tr`On perdo cops i què practico`} peu={an.forats >= MIN_FORATS_ANALISI ? tr`Cops sobre el par cada 18 forats, repartits segons els putts i les penalitats que apuntes. Amb ${plural(an.forats, tr`forat`, tr`forats`)}.` : undefined}>
            {an.forats < MIN_FORATS_ANALISI ? <Fila icona="info" titol={tr`Calen ${MIN_FORATS_ANALISI} forats amb putts apuntats`} detall={tr`En tens ${an.forats}. Apunta els putts, i també les penalitats si n'hi ha.`} />
              : an.perdues.map((x, i) => { const a = textArea(x.area); return (
                <div className="perdua" key={x.area}><b>{a.nom}</b><b className="xifra">{sig(x.cops)}</b><small>{a.que}</small><span />
                  <div className="barra-fina"><i style={{ width: `${Math.max(0, (x.cops / maxArea) * 100)}%` }} /></div>
                  {i < 2 && x.cops >= 0.5 && <div className="exercici"><b>{tr`Practica-ho`}</b><br />{a.exercici}</div>}
                </div>); })}
            {an.carrer && an.carrer.fallat - an.carrer.encertat >= 0.1 && <Fila icona="ruta" titol={tr`Fallar el carrer et costa ${nombre(an.carrer.fallat - an.carrer.encertat, 1)} cops per forat`} detall={tr`Comparat amb quan l'agafes, en ${an.carrer.mostra} forats de par 4 i 5.`} />}
          </Grup>}
          {ten && veu('evolucio') && <Grup titol={tr`Tendència`}><Fila icona="grafic" titol={ten.ara < ten.abans - 0.05 ? tr`Estàs millorant` : ten.ara > ten.abans + 0.05 ? tr`Vas una mica pitjor` : tr`Et mantens igual`} detall={tr`Últimes ${ten.rondes} rondes: ${sig(ten.ara)}. Les ${ten.rondes} d'abans: ${sig(ten.abans)}. Cada 18 forats.`} /></Grup>}
          {veu('resultat') && <section className="grup"><h2>{tr`Resultat`}</h2>
            <div className="graella-dades">
              <Dada nom={tr`Respecte al par`} i={s.respecte18} f={sig} nota={tr`Cada 18 forats`} />
              <Dada nom={tr`Punts Stableford`} i={s.punts18} f={(x) => nombre(x, 1)} nota={tr`Cada 18 forats`} />
            </div></section>}
          {veu('evolucio') && <Evolucio punts={evolucio(rs)} />}
          {veu('distribucio') && <Grup titol={tr`Distribució`} farcit peu={tr`Sobre ${plural(tot, tr`forat`, tr`forats`)}. Les boles aixecades compten com a doble o pitjor.`}>
            <div className="barres">{s.distribucio.map((d, i) => <div className="barra" key={d.nom}><span>{d.nom}</span><i className={i < 2 ? '' : i === 2 ? 'neutre' : 'sobre'} style={{ width: `${(d.n / max) * 100}%` }} /><span>{d.n} · {nombre(tot ? (d.n / tot) * 100 : 0)} %</span></div>)}</div>
          </Grup>}
          {veu('pars') && <Grup titol={tr`Mitjana de cops`}>
            {([3, 4, 5] as const).filter((p) => f.tipus === 'golf' || p === 3).map((p) => <Fila key={p} titol={tr`Par ${p}`} detall={mostra(s.mitjanaPar[p])} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{s.mitjanaPar[p].valor === null ? tr`Sense dades` : nombre(s.mitjanaPar[p].valor!, 2)}</b>} />)}
          </Grup>}
          {veu('joc') && <section className="grup"><h2>{tr`Joc`}</h2>
            <div className="graella-dades">
              {f.tipus === 'golf' && <Dada nom={tr`Carrers`} i={s.carrers} f={pc} nota={s.carrers.valor === null ? undefined : tr`${s.carrersEsquerra} per l'esquerra, ${s.carrersDreta} per la dreta`} />}
              <Dada nom={tr`GIR`} i={s.gir} f={pc} />
              <Dada nom={tr`Scrambling`} i={s.scrambling} f={pc} nota={s.scrambling.valor === null ? undefined : tr`Par o millor sense GIR`} />
              <Dada nom={tr`Putts per ronda`} i={s.puttsRonda} f={(x) => nombre(x, 1)} nota={s.puttsRonda.valor === null ? tr`Calen 18 forats amb putts` : undefined} />
              <Dada nom={tr`Putts per GIR`} i={s.puttsGir} f={(x) => nombre(x, 2)} />
              <Dada nom={tr`Tres putts`} i={s.tresPutts} f={pc} nota={s.tresPutts.valor === null ? undefined : tr`Tres o més`} />
              <Dada nom={tr`Par des del búnquer`} i={s.bunkerSalvat} f={pc} />
              <Dada nom={tr`Penalitats`} i={s.penalitats} f={(x) => nombre(x, 1)} nota={tr`Cada 18 forats`} />
            </div></section>}
          {veu('perdues') && cs.length > 0 && <Grup titol={tr`Consells`} peu={tr`Regles fixes sobre les teves dades.`}>
            {cs.map((c) => <Fila key={c.titol} icona="bandera" titol={c.titol} detall={<><span style={{ color: 'var(--text)' }}>{c.text}</span><br />{c.origen}</>} />)}
          </Grup>}
        </>
      )}
      {veu('pals') && <Grup titol={tr`Distància per pal`} peu={tr`Cops mesurats amb GPS en totes les rondes. La mitjana surt a partir de ${MIN_COPS_MITJANA} cops.`} farcit={distPals.length > 0}>
        {distPals.length ? <div className="barres">{distPals.map(({ p, e }) => <div className="barra" key={p.id}><span>{nomPal(p)}</span>{e.mitjana !== null ? <i style={{ width: `${(e.mitjana / maxPal) * 100}%` }} /> : <small style={{ color: 'var(--text2)' }}>{tr`${e.cops} de ${MIN_COPS_MITJANA} cops`}</small>}<span>{e.mitjana !== null ? dist(e.mitjana, perfil.unitat) : ''}</span></div>)}</div>
          : <Fila icona="regle" titol={tr`Cap cop mesurat`} detall={tr`Durant la ronda, activa el GPS i prem Pico aquí.`} />}
      </Grup>}
    </Pantalla>
  );
}
