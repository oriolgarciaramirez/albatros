import { dadesClau, fiabilitat, type Apartat, type Origen } from '../lib/fiabilitat';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import type { Camp, Perfil, Preu, Recorregut } from '../tipus';
import { bd } from '../lib/bd';
import { aplicaCorreccions } from '../lib/camps';
import { evolucio } from '../lib/estadistiques';
import { urlComArribarHi } from '../lib/geo';
import { avuiISO, data, dist, euros, llegeixNombre, mesosDes, nombre, nouId, plural, respectePar } from '../lib/format';
import { useCamps } from '../lib/ganxos';
import { idioma, td, tr } from '../lib/i18n';
import { historialCamp } from '../lib/partida';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaText, FilaTria, Full, Grup, Pantalla, PuntTee, Segment, useAvisos } from '../ui/components';
import { Evolucio } from '../ui/Evolucio';
import { Icona } from '../ui/Icona';
import { LlibreForats } from '../ui/LlibreForats';
import { desaNota, EditaNota, idNota } from '../ui/Nota';
import { Ortofoto } from '../ui/Ortofoto';
import { FilaRonda, rondesAcabades } from './Inici';
import { FullTargeta, recorregutPropi, teePerDefecte } from './Jugar';
import { MeteoCamp } from './Meteo';

const domini = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const nd = () => tr`No disponible`;
const tel = (t: string) => `tel:+34${t.replace(/\s/g, '')}`;
/** Cerca pública de Google Maps, sense clau: hi ha les opinions, les fotos i l'hora punta */
const urlOpinions = (c: Camp) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.nom}, ${c.municipi}`)}&hl=${idioma()}`;

/** Sempre la mateixa llista buida: amb una de nova a cada pintada, es tornaria a calcular tota la fitxa */
const SENSE_CORR: never[] = [];
export function FitxaCamp({ id, perfil }: { id: string; perfil: Perfil }) {
  const { camps, error, reintenta } = useCamps();
  const camp = camps?.find((c) => c.id === id);
  if (error) return <Pantalla titol={tr`Camp`} enrereA="/camps"><Estat icona="avis" titol={tr`No s'ha pogut carregar la fitxa`}><button className="boto petit" onClick={reintenta}>{tr`Torna-ho a provar`}</button></Estat></Pantalla>;
  if (!camps) return <Pantalla titol={tr`Camp`} enrereA="/camps"><Carregant /></Pantalla>;
  if (!camp) return <Pantalla titol={tr`Camp no trobat`} enrereA="/camps"><Estat icona="mapa" titol={tr`Aquest camp ja no hi és`} text={tr`Pot ser que l'hagis esborrat o que hagi canviat d'identificador.`}><button className="boto petit" onClick={() => ves('/camps')}>{tr`Mostra tots els camps`}</button></Estat></Pantalla>;
  return <Fitxa camp={camp} perfil={perfil} />;
}

function Fitxa({ camp: c, perfil }: { camp: Camp; perfil: Perfil }) {
  const preferit = useLiveQuery(async () => !!(await bd.preferits.get(c.id)), [c.id]);
  const corr = useLiveQuery(() => bd.posicions.toArray()) ?? SENSE_CORR;
  const { pregunta, torrada } = useAvisos();
  const [part, setPart] = useState<'info' | 'forats' | 'meu'>('info');
  const [recId, setRecId] = useState(c.recorreguts[0]?.id ?? '');
  const [genere, setGenere] = useState(perfil.genere);
  const recs = useMemo(() => c.recorreguts.map((r) => aplicaCorreccions(r, corr)), [c, corr]);
  const targeta = useLiveQuery(async () => (await bd.targetes.get(c.id)) ?? null, [c.id]) ?? null;
  const [edita, setEdita] = useState(false);
  const propia = useMemo(() => (c.recorreguts.length || !targeta ? undefined : aplicaCorreccions(recorregutPropi(c.id, c.tipus, targeta.pars, targeta.hcps), corr)), [c, targeta, corr]);
  const rec = recs.find((r) => r.id === recId) ?? recs[0] ?? propia;
  const [teeId, setTeeId] = useState('');
  const tee = rec && (rec.tees.find((t) => t.id === teeId) ?? teePerDefecte(rec, { ...perfil, genere }));
  const vell = !c.manual && mesosDes(c.verificat) >= 6;
  return (
    <Pantalla titol={c.nom} enrereA="/camps" subtitol={`${c.municipi}${c.provincia ? `, ${c.provincia}` : ''}`}
      accions={<button className="rodo" aria-pressed={!!preferit} aria-label={tr`Preferit`} onClick={() => void (preferit ? bd.preferits.delete(c.id) : bd.preferits.put({ campId: c.id }))}><Icona nom="estrella" ple={!!preferit} /></button>}>
      <Ortofoto camp={c} />
      <div className="etiquetes" style={{ marginBottom: 14 }}>
        <span className="etiqueta">{c.tipus === 'golf' ? tr`Golf` : tr`Pitch and putt`}</span>
        {c.nombreForats && <span className="etiqueta">{tr`${c.nombreForats} forats`}</span>}
        <span className={`etiqueta ${c.estat === 'obert' ? 'be' : c.estat === 'tancat' ? 'mal' : 'avis'}`}>{c.estat === 'obert' ? (c.manual ? tr`Camp propi` : tr`Obert`) : c.estat === 'tancat' ? tr`Tancat` : tr`Estat no confirmat`}</span>
      </div>
      <div className="accions">
        <a href={urlComArribarHi(c)} target="_blank" rel="noreferrer"><Icona nom="ruta" />{tr`Arribar-hi`}</a>
        {c.telefon && <a href={tel(c.telefon)}><Icona nom="telefon" />{tr`Truca`}</a>}
        {c.web && <a href={c.web} target="_blank" rel="noreferrer"><Icona nom="web" />{tr`Web`}</a>}
        {c.enllacReserva && <a href={c.enllacReserva} target="_blank" rel="noreferrer"><Icona nom="calendari" />{tr`Reserva`}</a>}
      </div>
      {c.estat !== 'tancat' && <button className="boto" style={{ marginBottom: 20 }} onClick={() => ves(`/jugar?camp=${encodeURIComponent(c.id)}`)}><Icona nom="bandera" mida={20} />{tr`Jugar aquí`}</button>}
      <Clau camp={c} perfil={perfil} />
      <Segment bloc etiqueta={tr`Apartats de la fitxa`} opcions={[{ v: 'info', t: tr`Informació` }, { v: 'forats', t: tr`Forats` }, { v: 'meu', t: tr`El meu joc` }]} valor={part} onCanvi={setPart} />

      {part === 'info' && <>
        {c.estatNota && <Avis>{td(c.estatNota)}</Avis>}
        {vell && <Avis icona="rellotge">{tr`Aquesta fitxa fa més de sis mesos que no es revisa. Confirma preus i horaris amb el club.`}</Avis>}
        <MeteoCamp camp={c} recorregut={rec} perfil={perfil} />
        <Preus camp={c} />
        <Grup titol={tr`Horaris`} farcit>{c.horaris ? td(c.horaris.text) : nd()}</Grup>
        <Grup titol={tr`Requisits per jugar`} farcit={!c.requisits?.length}>{c.requisits?.length ? c.requisits.map((q) => <Fila key={q.text} titol={<span style={{ fontWeight: 450 }}>{td(q.text)}</span>} />) : <>{nd()}. {tr`Pregunta al club si demanen llicència o un hàndicap mínim.`}</>}</Grup>
        <Grup titol={tr`Normes i terreny`}>
          {c.reglesLocals ? <Fila titol={tr`Regles locals`} href={c.reglesLocals.url} valor={tr`Obre-les`} cap /> : <Fila titol={tr`Regles locals`} valor={nd()} />}
          <Fila titol={tr`Gespa`} valor={c.gespa ? td(c.gespa) : nd()} /><Fila titol={tr`Greens`} valor={c.greens ? td(c.greens) : nd()} />
        </Grup>
        <Grup titol={tr`Serveis`} farcit>{c.serveis.length ? <div className="etiquetes">{c.serveis.map((s) => <span className="etiqueta" key={s}>{td(s)}</span>)}</div> : nd()}</Grup>
        {!c.manual && <Grup titol={tr`Opinions`} peu={c.valoracions?.length ? tr`Les puntuacions són de cada plataforma i canvien amb el temps.` : undefined}>
          {c.valoracions?.map((v) => <Fila key={v.plataforma} titol={v.plataforma} detall={`${v.opinions ? `${plural(v.opinions, tr`opinió`, tr`opinions`)} · ` : ''}${tr`el ${data(v.verificat)}`}`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{tr`${nombre(v.nota, 1)} de ${v.sobre}`}</b>} href={v.font} cap />)}
          <Fila icona="web" titol={tr`Opinions i fotos a Google Maps`} href={urlOpinions(c)} cap />
        </Grup>}
        <Grup titol={tr`Contacte`} peu={c.puntCoordenades === 'centre' ? tr`Arribar-hi porta al centre del camp: no tenim situada l'entrada.` : undefined}>
          <Fila titol={tr`Adreça`} valor={c.adreca ?? nd()} />
          {c.telefon ? <Fila titol={tr`Telèfon`} valor={c.telefon} href={tel(c.telefon)} /> : <Fila titol={tr`Telèfon`} valor={nd()} />}
          {c.correu ? <Fila titol={tr`Correu`} valor={c.correu} href={`mailto:${c.correu}`} /> : <Fila titol={tr`Correu`} valor={nd()} />}
          {c.web ? <Fila titol={tr`Web`} valor={domini(c.web)} href={c.web} /> : <Fila titol={tr`Web`} valor={nd()} />}
        </Grup>
        {!c.manual && <QueSabem camp={c} />}
        {c.manual && (
          <button className="boto perill" onClick={async () => {
            if (!(await pregunta({ titol: tr`Esborrar aquest camp?`, text: tr`Les rondes que hi has jugat es conserven.`, accepta: tr`Esborra`, perill: true }))) return;
            await bd.campsManuals.delete(c.id); await bd.preferits.delete(c.id); torrada(tr`Camp esborrat`); ves('/camps', true);
          }}>{tr`Esborra el camp`}</button>
        )}
      </>}

      {part === 'forats' && <>
        {rec && tee ? (
          <>
            <Grup>
              {recs.length > 1 && <FilaTria titol={tr`Recorregut`} valor={rec.id} onCanvi={(v) => { setRecId(v); setTeeId(''); }} opcions={recs.map((r) => ({ v: r.id, t: td(r.nom) }))} />}
              {rec.tees.length > 1 && <FilaTria titol={tr`Tee`} valor={tee.id} onCanvi={setTeeId} opcions={rec.tees.map((t) => ({ v: t.id, t: nomTee(t) }))} />}
            </Grup>
            <LlibreForats key={rec.id} campId={c.id} centreCamp={c} r={rec} tee={tee} perfil={perfil} />
            <section className="grup"><h2>{tr`Targeta i valoració`}</h2><Tecnica r={rec} perfil={perfil} genere={genere} setGenere={setGenere} /></section>
          </>
        ) : <Grup farcit><b>{tr`Targeta del camp: no disponible`}</b><p className="nota">{tr`El club no l'ha publicada. Hi pots jugar igualment si la copies tu.`}</p></Grup>}
        {!c.recorreguts.length && <Grup><Fila icona="llapis" titol={propia ? tr`Edita la teva targeta` : tr`Escriu la targeta`} detall={propia ? tr`Desada el ${data(targeta!.quan)}` : tr`Par i hàndicap de cada forat`} onClick={() => setEdita(true)} /></Grup>}
        {edita && <FullTargeta camp={c} targeta={targeta} tanca={() => setEdita(false)} />}
      </>}

      {part === 'meu' && <ElMeuJoc camp={c} />}
    </Pantalla>
  );
}
function Clau({ camp: c, perfil }: { camp: Camp; perfil: Perfil }) {
  const d = dadesClau(c); if (d.par === null && d.metres === null && d.desde === null) return null;
  const m = (x: number) => dist(x, perfil.unitat).split('\u00a0')[0], n = [d.par !== null && [String(d.par), tr`par`], d.metres && [d.metres[0] === d.metres[1] ? m(d.metres[1]) : `${m(d.metres[0])}–${m(d.metres[1])}`, perfil.unitat === 'm' ? tr`metres, segons el tee` : tr`iardes, segons el tee`], d.recorreguts > 1 && [String(d.recorreguts), tr`recorreguts`], d.desde !== null && [euros(d.desde), tr`green fee, des de`]].filter((x): x is [string, string] => !!x);
  return <dl className="clau">{n.map(([v, t]) => <div key={t}><dd>{v}</dd><dt>{t}</dt></div>)}</dl>;
}
/** Què hi ha confirmat i què no, amb la data. Les adreces concretes de les fonts són a FONTS.md i als fitxers de dades. */
function QueSabem({ camp: c }: { camp: Camp }) {
  const NOM: Record<Apartat['id'], string> = { targeta: tr`Targeta`, valoracio: tr`Course rating i slope`, posicions: tr`Tees i greens al mapa`, preus: tr`Preus`, horaris: tr`Horaris`, requisits: tr`Requisits`, serveis: tr`Serveis`, contacte: tr`Contacte` }, TEXT: Record<Origen, string> = { club: tr`Confirmat pel web del club`, federacio: tr`Confirmat per la federació`, altra: tr`D'una altra font, sense confirmar pel club`, estimat: tr`Estimat, no el publica el club`, no: tr`No disponible` };
  return <Grup titol={tr`Què sabem d'aquest camp`} peu={tr`Si una dada és important per a tu, confirma-la amb el club abans d'anar-hi.`}>{fiabilitat(c).map((x) => <Fila key={x.id} titol={NOM[x.id]} detall={`${TEXT[x.origen]}${x.verificat ? ` · ${data(x.verificat)}` : ''}`} valor={<span className={`fiable ${x.origen}`}><Icona nom={x.origen === 'club' || x.origen === 'federacio' ? 'fet' : x.origen === 'no' ? 'x' : 'info'} mida={18} /></span>} />)}</Grup>;
}
export const nomTee = (t: { nom: string; genere: string }) => `${td(t.nom)}${t.genere === 'home' ? `, ${tr`homes`}` : t.genere === 'dona' ? `, ${tr`dones`}` : ''}`;

function ElMeuJoc({ camp: c }: { camp: Camp }) {
  const totes = useLiveQuery(rondesAcabades);
  const nota = useLiveQuery(() => bd.notes.get(idNota(c.id, null, null)), [c.id]);
  if (!totes) return <Carregant />;
  const h = historialCamp(totes, c.id);
  const nomRec = (id: string) => (c.recorreguts.length > 1 ? c.recorreguts.find((r) => r.id === id)?.nom : undefined);
  return (
    <>
      <div className="graella-dades grup">
        <div className="dada"><span>{tr`Rondes aquí`}</span><b>{nombre(h.rondes.length)}</b><small>{h.rondes[0] ? tr`L'última, el ${data(h.rondes[0].data)}` : tr`Encara no hi has jugat`}</small></div>
        <div className="dada"><span>{tr`Millor resultat`}</span><b className={h.millor ? '' : 'buit'}>{h.millor ? respectePar(h.millor.respecte) : tr`Sense dades`}</b><small>{h.millor ? data(h.millor.r.data) : tr`Cal una ronda de 18 completa`}</small></div>
        <div className="dada"><span>{tr`Mitjana al par`}</span><b className={h.mitjana === null ? 'buit' : ''}>{h.mitjana === null ? tr`Sense dades` : `${h.mitjana > 0 ? '+' : ''}${nombre(h.mitjana, 1)}`}</b><small>{h.comptades ? tr`Amb ${plural(h.comptades, tr`ronda`, tr`rondes`)} de 18 forats` : tr`Cal una ronda de 18 completa`}</small></div>
        <div className="dada"><span>{tr`La meva valoració`}</span>
          <div role="group" aria-label={tr`La meva valoració`} style={{ display: 'flex', margin: '6px -8px 0' }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={n === 1 ? tr`1 estrella` : tr`${n} estrelles`} aria-pressed={(nota?.estrelles ?? 0) >= n} style={{ flex: 1, minHeight: 44, display: 'grid', placeItems: 'center', color: (nota?.estrelles ?? 0) >= n ? 'var(--accent)' : 'var(--text3)' }} onClick={() => void desaNota(c.id, null, null, { estrelles: nota?.estrelles === n ? undefined : n })}><Icona nom="estrella" mida={22} ple={(nota?.estrelles ?? 0) >= n} /></button>)}</div></div>
      </div>
      <Evolucio punts={evolucio(h.rondes)} />
      <Grup titol={tr`On hi perdo més cops`} peu={h.pitjors.length ? tr`Mitjana sobre el par, en forats que hi has jugat dos cops o més.` : undefined}>
        {h.pitjors.length ? h.pitjors.map((p) => <Fila key={`${p.recorregutId}${p.numero}`} titol={tr`Forat ${p.numero}`} detall={[nomRec(p.recorregutId) && td(nomRec(p.recorregutId)!), tr`Par ${p.par}`, tr`jugat ${p.vegades} cops`].filter(Boolean).join(' · ')} valor={<b className="xifra" style={{ color: 'var(--sobre)' }}>+{nombre(p.sobrePar, 1)}</b>} />)
          : <Fila titol={tr`Encara no es pot dir`} detall={tr`Surt quan has jugat el mateix forat dos cops o més.`} />}
      </Grup>
      <Grup titol={tr`Les meves notes`} farcit><EditaNota campId={c.id} recorregutId={null} numero={null} etiqueta={tr`Notes del camp`} lloc={tr`Aparcament, ritme de joc, greens ràpids, on dinar…`} /></Grup>
      <Grup titol={tr`Totes les meves rondes`}>{h.rondes.length ? h.rondes.map((r) => <FilaRonda r={r} key={r.id} senseCamp />) : <Fila titol={tr`Encara no hi has jugat`} />}</Grup>
    </>
  );
}

const dia = (d: Preu['dia']): string => ({ laborable: tr`Laborable`, festiu: tr`Festiu`, tots: tr`Cada dia` })[d];
function Preus({ camp: c }: { camp: Camp }) {
  const propis = useLiveQuery(() => bd.preus.where('campId').equals(c.id).toArray(), [c.id]) ?? [];
  const [full, setFull] = useState(false);
  const gf = c.preus.filter((p) => p.categoria === 'greenfee'), ll = c.preus.filter((p) => p.categoria === 'lloguer');
  const temporades = [...new Set(gf.map((p) => p.temporada))];
  const fila = (p: Preu) => <Fila key={p.id} titol={td(p.concepte)} detall={[p.forats && tr`${p.forats} forats`, p.categoria === 'greenfee' && dia(p.dia), p.nota && td(p.nota)].filter(Boolean).join(' · ') || undefined} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{p.orientatiu && '≈ '}{euros(p.importEur)}</b>} />;
  return (
    <>
      {temporades.map((t, i) => <Grup key={t ?? ''} titol={i === 0 ? tr`Preus per jugar` : undefined}>{t && <Fila titol={<small style={{ color: 'var(--text2)' }}>{td(t)}</small>} />}{gf.filter((p) => p.temporada === t).map(fila)}</Grup>)}
      {!gf.length && <Grup titol={tr`Preus per jugar`} farcit>{c.preuVariable ? tr`El preu canvia segons el dia i l'hora, i surt quan reserves.` : <>{nd()}. {tr`Truca al club o apunta el preu que et diguin.`}</>}</Grup>}
      <Grup titol={propis.length ? tr`Els teus preus` : undefined}>
        {propis.map((p) => <Fila key={p.id} titol={p.concepte} detall={tr`Apuntat el ${data(p.quan)}`} valor={<><b className="xifra" style={{ color: 'var(--text)' }}>{euros(p.importEur)}</b> <button className="rodo" aria-label={tr`Esborra ${p.concepte}`} onClick={() => void bd.preus.delete(p.id)}><Icona nom="paperera" mida={18} /></button></>} />)}
        <Fila icona="llapis" titol={tr`Apunta un preu`} onClick={() => setFull(true)} />
      </Grup>
      <Grup titol={tr`Lloguers`} farcit={!ll.length}>{ll.length ? ll.map(fila) : nd()}</Grup>
      {full && <NouPreu campId={c.id} tanca={() => setFull(false)} />}
    </>
  );
}
function NouPreu({ campId, tanca }: { campId: string; tanca: () => void }) {
  const [tipus, setTipus] = useState<'greenfee' | 'altres'>('greenfee');
  const [concepte, setC] = useState(() => tr`Green fee 18 forats`);
  const [i, setI] = useState('');
  const v = llegeixNombre(i);
  const be = v !== null && !Number.isNaN(v) && v >= 0 && v < 2000 && concepte.trim();
  return (
    <Full titol={tr`Apunta un preu`} tanca={tanca}>
      <Segment bloc etiqueta={tr`Tipus de preu`} opcions={[{ v: 'greenfee', t: tr`Green fee` }, { v: 'altres', t: tr`Lloguer o altres` }]} valor={tipus} onCanvi={(t) => { setTipus(t); setC(t === 'greenfee' ? tr`Green fee 18 forats` : ''); }} />
      <Grup peu={tipus === 'greenfee' ? tr`És el preu que es farà servir per filtrar i ordenar els camps.` : undefined}><FilaText titol={tr`Concepte`} valor={concepte} onCanvi={setC} /><FilaText titol={tr`Import en euros`} valor={i} onCanvi={setI} mode="decimal" lloc={nombre(0, 2)} error={i && !be ? tr`Escriu un import vàlid.` : null} /></Grup>
      <button className="boto" disabled={!be} onClick={async () => { await bd.preus.add({ id: nouId(), campId, tipus, concepte: concepte.trim(), importEur: v!, quan: avuiISO() }); tanca(); }}>{tr`Desa el preu`}</button>
    </Full>
  );
}

function Tecnica({ r, perfil, genere, setGenere }: { r: Recorregut; perfil: Perfil; genere: Perfil['genere']; setGenere: (g: Perfil['genere']) => void }) {
  const hi = r.tees.some((t) => t.genere === 'home'), di = r.tees.some((t) => t.genere === 'dona');
  const tees = r.tees.filter((t) => t.genere === 'mixt' || t.genere === (hi && di ? genere : hi ? 'home' : 'dona'));
  const par = tees[0]?.parPerForat ?? r.forats.map((f) => f.par);
  const hcp = tees[0]?.handicapPerForat ?? r.forats.map((f) => f.handicap);
  const sol = (m: number) => dist(m, perfil.unitat).split('\u00a0')[0];
  return (
    <>
      {hi && di && <Segment bloc etiqueta={tr`Valoració`} opcions={[{ v: 'home', t: tr`Homes` }, { v: 'dona', t: tr`Dones` }]} valor={genere} onCanvi={setGenere} />}
      <div className="carta taula-scroll">
        <table className="tauleta">
          <thead><tr><th>{tr`Tee`}</th><th>{tr`Par`}</th><th>{perfil.unitat === 'm' ? tr`Metres` : tr`Iardes`}</th><th>{tr`C. rating`}</th><th>{tr`Slope`}</th></tr></thead>
          <tbody>{tees.map((t) => <tr key={t.id}><td><PuntTee color={t.color} />{td(t.nom)}</td><td>{t.par}</td><td>{t.metres ? sol(t.metres) : '–'}</td><td>{t.courseRating !== null ? nombre(t.courseRating, 1) : '–'}</td><td>{t.slope ?? '–'}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="carta taula-scroll" style={{ marginTop: 10 }}>
        <table className="tauleta">
          <thead><tr><th>{tr`Forat`}</th><th>{tr`Par`}</th><th>{tr`Hcp`}</th>{tees.map((t) => <th key={t.id}><PuntTee color={t.color} /><span className="nomes-lector">{td(t.nom)}</span></th>)}</tr></thead>
          <tbody>{r.forats.map((f, i) => <tr key={f.numero}><td>{f.numero}</td><td>{par[i]}</td><td>{hcp[i] ?? '–'}</td>{tees.map((t) => <td key={t.id}>{f.metresPerTee[t.id] ? sol(f.metresPerTee[t.id]!) : '–'}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="nota" style={{ margin: '8px 4px 0' }}>
        {r.dobleVolta && <>{tr`Camp de 9 forats: la segona volta repeteix els mateixos.`} </>}
        {r.tees.every((t) => t.courseRating === null) && tr`Sense course rating ni slope publicats: no s'hi pot estimar l'hàndicap.`}
      </p>
    </>
  );
}
