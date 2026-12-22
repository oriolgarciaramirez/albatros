import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import type { Camp, Perfil, Preu, Procedencia, Recorregut } from '../tipus';
import { bd } from '../lib/bd';
import { aplicaCorreccions } from '../lib/camps';
import { urlComArribarHi } from '../lib/geo';
import { avuiISO, data, dist, euros, llegeixNombre, mesosDes, nombre, nouId } from '../lib/format';
import { useCamps } from '../lib/ganxos';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaText, FilaTria, Full, Grup, Pantalla, PuntTee, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Ortofoto } from '../ui/Ortofoto';
import { FilaRonda, rondesAcabades } from './Inici';
import { FullTargeta, recorregutPropi } from './Jugar';
import { MeteoCamp } from './Meteo';

const domini = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
export const Font = ({ p }: { p: Procedencia | undefined }) => p ? <>Font: <a href={p.font} target="_blank" rel="noreferrer">{domini(p.font)}</a>, {data(p.verificat)}</> : null;
const ND = 'No disponible';

export function FitxaCamp({ id, perfil }: { id: string; perfil: Perfil }) {
  const { camps, error, reintenta } = useCamps();
  const camp = camps?.find((c) => c.id === id);
  if (error) return <Pantalla titol="Camp" enrereA="/camps"><Estat icona="avis" titol="No s'ha pogut carregar la fitxa"><button className="boto petit" onClick={reintenta}>Torna-ho a provar</button></Estat></Pantalla>;
  if (!camps) return <Pantalla titol="Camp" enrereA="/camps"><Carregant /></Pantalla>;
  if (!camp) return <Pantalla titol="Camp no trobat" enrereA="/camps"><Estat icona="mapa" titol="Aquest camp ja no hi és" text="Pot ser que l'hagis esborrat o que hagi canviat d'identificador."><button className="boto petit" onClick={() => ves('/camps')}>Mostra tots els camps</button></Estat></Pantalla>;
  return <Fitxa camp={camp} perfil={perfil} />;
}

function Fitxa({ camp: c, perfil }: { camp: Camp; perfil: Perfil }) {
  const preferit = useLiveQuery(async () => !!(await bd.preferits.get(c.id)), [c.id]);
  const rondes = useLiveQuery(rondesAcabades)?.filter((r) => r.campId === c.id) ?? [];
  const corr = useLiveQuery(() => bd.posicions.toArray()) ?? [];
  const { pregunta, torrada } = useAvisos();
  const [recId, setRecId] = useState(c.recorreguts[0]?.id ?? '');
  const recs = useMemo(() => c.recorreguts.map((r) => aplicaCorreccions(r, corr)), [c, corr]);
  const targeta = useLiveQuery(async () => (await bd.targetes.get(c.id)) ?? null, [c.id]) ?? null;
  const [edita, setEdita] = useState(false);
  const propia = useMemo(() => (c.recorreguts.length || !targeta ? undefined : aplicaCorreccions(recorregutPropi(c.id, c.tipus, targeta.pars, targeta.hcps), corr)), [c, targeta, corr]);
  const rec = recs.find((r) => r.id === recId) ?? recs[0] ?? propia;
  const vell = !c.manual && mesosDes(c.verificat) >= 6;
  return (
    <Pantalla titol={c.nom} enrereA="/camps" subtitol={`${c.municipi}${c.provincia ? `, ${c.provincia}` : ''}`}
      accions={<button className="rodo" aria-pressed={!!preferit} aria-label="Preferit" onClick={() => void (preferit ? bd.preferits.delete(c.id) : bd.preferits.put({ campId: c.id }))}><Icona nom="estrella" ple={!!preferit} /></button>}>
      {c.fotos.length ? (
        <figure className="orto"><img src={c.fotos[0]!.url} alt={c.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /><figcaption>Foto: {c.fotos[0]!.autor}, {c.fotos[0]!.llicencia}</figcaption></figure>
      ) : <Ortofoto camp={c} />}
      <div className="etiquetes" style={{ marginBottom: 14 }}>
        <span className="etiqueta">{c.tipus === 'golf' ? 'Golf' : 'Pitch and putt'}</span>
        {c.nombreForats && <span className="etiqueta">{c.nombreForats} forats</span>}
        <span className={`etiqueta ${c.estat === 'obert' ? 'be' : c.estat === 'tancat' ? 'mal' : 'avis'}`}>{c.estat === 'obert' ? (c.manual ? 'Camp propi' : 'Obert') : c.estat === 'tancat' ? 'Tancat' : 'No verificat'}</span>
      </div>
      {c.estatNota && <Avis>{c.estatNota} {c.procedencia.estat && <a href={c.procedencia.estat.font} target="_blank" rel="noreferrer">Font</a>}</Avis>}
      {vell && <Avis icona="rellotge">La fitxa es va verificar fa més de sis mesos, el {data(c.verificat)}. Pot estar desactualitzada.</Avis>}
      <div className="accions">
        <a href={urlComArribarHi(c)} target="_blank" rel="noreferrer"><Icona nom="ruta" /><span>Com <span style={{ whiteSpace: 'nowrap' }}>arribar-hi</span></span></a>
        {c.telefon && <a href={`tel:+34${c.telefon.replace(/\s/g, '')}`}><Icona nom="telefon" />Truca</a>}
        {c.web && <a href={c.web} target="_blank" rel="noreferrer"><Icona nom="web" />Web</a>}
        {c.enllacReserva && <a href={c.enllacReserva} target="_blank" rel="noreferrer"><Icona nom="calendari" />Reserva</a>}
      </div>
      {c.puntCoordenades === 'centre' && <p className="nota" style={{ margin: '0 4px 14px' }}>Com arribar-hi porta al centre del camp: no tenim situada l'entrada. {c.adreca ? `Adreça: ${c.adreca}.` : 'Comprova la ruta abans de sortir.'}</p>}
      {c.estat !== 'tancat' && <button className="boto" style={{ marginBottom: 24 }} onClick={() => ves(`/jugar?camp=${encodeURIComponent(c.id)}`)}><Icona nom="bandera" mida={20} />Jugar aquí</button>}

      <MeteoCamp camp={c} recorregut={rec} perfil={perfil} />
      <Preus camp={c} />

      <Grup titol="Horaris" peu={<Font p={c.horaris ?? undefined} />} farcit>{c.horaris?.text ?? ND}</Grup>

      <section className="grup">
        <h2>Dades tècniques</h2>
        {recs.length > 1 && <div className="carta" style={{ marginBottom: 10 }}><FilaTria titol="Recorregut" valor={rec!.id} onCanvi={setRecId} opcions={recs.map((r) => ({ v: r.id, t: r.nom }))} /></div>}
        {rec ? <Tecnica r={rec} perfil={perfil} /> : <div className="carta farcit">Par, longituds i valoració: {ND.toLowerCase()}. Pots jugar-hi igualment si copies la targeta del club.</div>}
        {!c.recorreguts.length && <div className="carta" style={{ marginTop: 10 }}><Fila icona="llapis" titol={propia ? 'Edita la teva targeta' : 'Escriu la targeta'} detall={propia ? `Desada el ${data(targeta!.quan)}, només al telèfon` : 'Par i hàndicap de cada forat. Es queda al telèfon'} onClick={() => setEdita(true)} /></div>}
        {edita && <FullTargeta camp={c} targeta={targeta} tanca={() => setEdita(false)} />}
        <div className="carta" style={{ marginTop: 10 }}>
          <Fila titol="Gespa" valor={c.gespa ?? ND} /><Fila titol="Greens" valor={c.greens ?? ND} />
          {c.reglesLocals ? <Fila titol="Regles locals" href={c.reglesLocals.url} valor="Al web del club" cap /> : <Fila titol="Regles locals" valor={ND} />}
        </div>
      </section>

      <Grup titol="Serveis" farcit peu={<Font p={c.procedencia.serveis} />}>
        {c.serveis.length ? <div className="etiquetes">{c.serveis.map((s) => <span className="etiqueta" key={s}>{s}</span>)}</div> : ND}
      </Grup>
      <Grup titol="Contacte" peu={<Font p={c.procedencia.contacte} />}>
        <Fila titol="Adreça" valor={c.adreca ?? ND} />
        {c.telefon ? <Fila titol="Telèfon" valor={c.telefon} href={`tel:+34${c.telefon.replace(/\s/g, '')}`} /> : <Fila titol="Telèfon" valor={ND} />}
        {c.correu ? <Fila titol="Correu" valor={c.correu} href={`mailto:${c.correu}`} /> : <Fila titol="Correu" valor={ND} />}
        {c.web ? <Fila titol="Web" valor={domini(c.web)} href={c.web} /> : <Fila titol="Web" valor={ND} />}
        <Fila titol="Coordenades" valor={<span className="xifra">{c.lat.toFixed(5).replace('.', ',')} N, {c.lng.toFixed(5).replace('.', ',')} E</span>} detall={<Font p={c.procedencia.coordenades} />} />
      </Grup>
      <Grup titol="Les teves rondes aquí">
        {rondes.length ? rondes.map((r) => <FilaRonda r={r} key={r.id} />) : <Fila titol="Encara no hi has jugat" />}
      </Grup>
      {c.manual ? (
        <button className="boto perill" onClick={async () => {
          if (!(await pregunta({ titol: 'Esborrar aquest camp?', text: 'Les rondes que hi has jugat es conserven.', accepta: 'Esborra', perill: true }))) return;
          await bd.campsManuals.delete(c.id); await bd.preferits.delete(c.id); torrada('Camp esborrat'); ves('/camps', true);
        }}>Esborra el camp</button>
      ) : (
        <Grup titol="Fonts" peu={`Última verificació: ${data(c.verificat)}. Coordenades i forats cartografiats: © OpenStreetMap, ODbL.`}>
          {c.fonts.map((f) => <Fila key={f} titol={domini(f)} detall={decodeURI(f).replace(/^https?:\/\/(www\.)?/, '')} href={f} cap />)}
        </Grup>
      )}
    </Pantalla>
  );
}

const DIA = { laborable: 'Laborable', festiu: 'Festiu', tots: 'Cada dia' } as const;
function Preus({ camp: c }: { camp: Camp }) {
  const propis = useLiveQuery(() => bd.preus.where('campId').equals(c.id).toArray(), [c.id]) ?? [];
  const [full, setFull] = useState(false);
  const gf = c.preus.filter((p) => p.categoria === 'greenfee'), ll = c.preus.filter((p) => p.categoria === 'lloguer');
  const temporades = [...new Set(gf.map((p) => p.temporada))];
  const fila = (p: Preu) => <Fila key={p.id} titol={p.concepte} detall={[p.forats && `${p.forats} forats`, p.categoria === 'greenfee' && DIA[p.dia], p.nota].filter(Boolean).join(' · ') || undefined} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{euros(p.importEur)}</b>} />;
  return (
    <>
      {temporades.map((t, i) => <Grup key={t ?? ''} titol={i === 0 ? 'Green fees' : undefined} peu={i === temporades.length - 1 ? <Font p={gf[0]} /> : undefined}>{t && <Fila titol={<small style={{ color: 'var(--text2)' }}>{t}</small>} />}{gf.filter((p) => p.temporada === t).map(fila)}</Grup>)}
      {!gf.length && <Grup titol="Green fees" farcit>{ND}. Truca al club o apunta el preu que et diguin.</Grup>}
      <Grup titol={propis.length ? 'Els teus preus' : undefined} peu="Els preus que apuntis es queden al telèfon i cap actualització els canvia.">
        {propis.map((p) => <Fila key={p.id} titol={p.concepte} detall={`Apuntat el ${data(p.quan)}`} valor={<><b className="xifra" style={{ color: 'var(--text)' }}>{euros(p.importEur)}</b> <button className="rodo" aria-label={`Esborra ${p.concepte}`} onClick={() => void bd.preus.delete(p.id)}><Icona nom="paperera" mida={18} /></button></>} />)}
        <Fila icona="llapis" titol="Apunta un preu" onClick={() => setFull(true)} />
      </Grup>
      <Grup titol="Lloguers" farcit={!ll.length} peu={<Font p={ll[0]} />}>{ll.length ? ll.map(fila) : ND}</Grup>
      {full && <NouPreu campId={c.id} tanca={() => setFull(false)} />}
    </>
  );
}
function NouPreu({ campId, tanca }: { campId: string; tanca: () => void }) {
  const [tipus, setTipus] = useState<'greenfee' | 'altres'>('greenfee');
  const [concepte, setC] = useState('Green fee 18 forats');
  const [i, setI] = useState('');
  const v = llegeixNombre(i);
  const be = v !== null && !Number.isNaN(v) && v >= 0 && v < 2000 && concepte.trim();
  return (
    <Full titol="Apunta un preu" tanca={tanca}>
      <Segment bloc etiqueta="Tipus de preu" opcions={[{ v: 'greenfee', t: 'Green fee' }, { v: 'altres', t: 'Lloguer o altres' }]} valor={tipus} onCanvi={(t) => { setTipus(t); setC(t === 'greenfee' ? 'Green fee 18 forats' : ''); }} />
      <Grup peu={tipus === 'greenfee' ? 'És el preu que es farà servir per filtrar i ordenar els camps.' : undefined}><FilaText titol="Concepte" valor={concepte} onCanvi={setC} /><FilaText titol="Import en euros" valor={i} onCanvi={setI} mode="decimal" lloc="0,00" error={i && !be ? 'Escriu un import vàlid.' : null} /></Grup>
      <button className="boto" disabled={!be} onClick={async () => { await bd.preus.add({ id: nouId(), campId, tipus, concepte: concepte.trim(), importEur: v!, quan: avuiISO() }); tanca(); }}>Desa el preu</button>
    </Full>
  );
}

function Tecnica({ r, perfil }: { r: Recorregut; perfil: Perfil }) {
  const [genere, setGenere] = useState(perfil.genere);
  const hi = r.tees.some((t) => t.genere === 'home'), di = r.tees.some((t) => t.genere === 'dona');
  const tees = r.tees.filter((t) => t.genere === 'mixt' || t.genere === (hi && di ? genere : hi ? 'home' : 'dona'));
  const cartografiats = r.forats.filter((f) => f.posicions?.centre).length;
  const par = tees[0]?.parPerForat ?? r.forats.map((f) => f.par);
  const hcp = tees[0]?.handicapPerForat ?? r.forats.map((f) => f.handicap);
  return (
    <>
      {hi && di && <Segment bloc etiqueta="Valoració" opcions={[{ v: 'home', t: 'Homes' }, { v: 'dona', t: 'Dones' }]} valor={genere} onCanvi={setGenere} />}
      <div className="carta taula-scroll">
        <table className="tauleta">
          <thead><tr><th>Tee</th><th>Par</th><th>{perfil.unitat === 'm' ? 'Metres' : 'Iardes'}</th><th>C. rating</th><th>Slope</th></tr></thead>
          <tbody>{tees.map((t) => <tr key={t.id}><td><PuntTee color={t.color} />{t.nom}</td><td>{t.par}</td><td>{t.metres ? dist(t.metres, perfil.unitat).split('\u00a0')[0] : '–'}</td><td>{t.courseRating !== null ? nombre(t.courseRating, 1) : '–'}</td><td>{t.slope ?? '–'}</td></tr>)}</tbody>
        </table>
      </div>
      <details className="carta" style={{ marginTop: 10 }}>
        <summary className="fila"><span className="fila-cos"><b>Forat a forat</b><small>Par, hàndicap i longitud</small></span><span className="cap"><Icona nom="cap" mida={16} /></span></summary>
        <div className="taula-scroll">
          <table className="tauleta">
            <thead><tr><th>Forat</th><th>Par</th><th>Hcp</th>{tees.map((t) => <th key={t.id}><PuntTee color={t.color} /><span className="nomes-lector">{t.nom}</span></th>)}</tr></thead>
            <tbody>{r.forats.map((f, i) => <tr key={f.numero}><td>{f.numero}</td><td>{par[i]}</td><td>{hcp[i] ?? '–'}</td>{tees.map((t) => <td key={t.id}>{f.metresPerTee[t.id] ? dist(f.metresPerTee[t.id]!, perfil.unitat).split('\u00a0')[0] : '–'}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
      <p className="nota" style={{ margin: '8px 4px 0' }}>
        {r.dobleVolta && 'Camp de 9 forats: la segona volta repeteix els mateixos. '}
        {r.tees.every((t) => t.courseRating === null) && "Sense course rating ni slope publicats: no s'hi pot estimar l'hàndicap. "}
        {cartografiats ? `Distàncies al green per GPS en ${cartografiats} de ${r.forats.length} forats. ` : 'Cap green cartografiat: el pots marcar tu durant la ronda. '}
        {r.font && <Font p={r} />}
      </p>
    </>
  );
}
