import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { Jugador, Perfil, Ronda } from '../tipus';
import { activitat, classificacio, cronologia, mesLluny, ordreTee, type Fet, type Rastre } from '../lib/activitat';
import { bd, nomPalDe } from '../lib/bd';
import { llegeixCodi, presencia } from '../lib/directe';
import { ves } from '../lib/encaminador';
import { dataHora, dist, handicapEnter, nombre, plural, respectePar } from '../lib/format';
import { tr } from '../lib/i18n';
import { copsRebuts, puntsStableford } from '../lib/handicap';
import { nomModalitat, textPartida } from '../lib/partida';
import { foratsDeRonda, jugat, NOM_RESULTAT, totals, troba } from '../lib/ronda';
import { directeActiu, faQuant, motorViu, textErrorViu, textPresencia, useAra, useViu, type Connexio, type Convidat, type EstatViu } from '../lib/viu';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, Full, Grup, Pantalla, Score, useAvisos } from '../ui/components';
import { Discrepancies, PuntViu, textConnexio } from '../ui/Directe';
import { Icona } from '../ui/Icona';
import type { EnMapa } from '../ui/MapaGrup';
import { EditaJugador } from './Jugadors';

const MapaGrup = lazy(() => import('../ui/MapaGrup'));
const COLORS = ['#1f6feb', '#d9480f', '#8a3ffc', '#0b7285'], CAP: never[] = [];
const hora = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const rellotge = (ms: number) => { const s = Math.floor(ms / 1000), d = (n: number) => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${d(Math.floor(s / 60) % 60)}:${d(s % 60)}`; };
const marcador = (r: Ronda, j: Jugador) => { const t = totals(r, j); return !t.jugats ? '–' : r.modalitat === 'stableford' ? tr`${t.punts} pts` : t.jugats > t.aixecades ? respectePar(t.respecte) : '–'; };

/** Temps, distància, ritme i progrés. Val igual per a qui juga i per a qui mira. */
function Resum({ r, rastre, mira }: { r: Ronda; rastre?: Rastre | null; mira?: boolean }) {
  const ara = useAra(r.estat === 'acabada' ? 60_000 : 1000), jo = r.jugadors.find((j) => j.jo);
  const lent = useMemo(() => activitat(r, rastre, ara), [r, rastre, Math.floor(ara / 1000)]), fs = foratsDeRonda(r);
  const acabats = fs.filter((f) => r.jugadors.length && r.jugadors.every((j) => jugat(troba(r, j.id, f.numero)))).length, ultim = Math.max(...r.resultatsPerForat.map((x) => (x.quan ? Date.parse(x.quan) : 0)), 0), tot = mira && acabats === fs.length && ultim > 0, durada = tot ? ultim - lent.inici : lent.durada;
  const llarg = [...lent.minuts].sort((a, b) => b.minuts - a.minuts)[0], fets = mira ? acabats : lent.fets;
  return (
    <section className="viva-resum">
      {(lent.rellotge || mira) && <div className="viva-temps"><span>{r.estat === 'acabada' || tot ? tr`Durada total` : tr`Temps de joc`}</span><b role="timer">{rellotge(durada)}</b><small>{tr`Començada a les ${hora(lent.inici)}`}{lent.fi ? ` · ${tr`acabada a les ${hora(lent.fi)}`}` : ''}</small></div>}
      <div className="viva-barra" role="img" aria-label={tr`${fets} de ${fs.length} forats`}>{fs.map((f) => { const x = jo ? troba(r, jo.id, f.numero) : undefined, d = jugat(x) && x.cops !== null ? x.cops - f.par : null, ple = mira ? r.jugadors.some((j) => jugat(troba(r, j.id, f.numero))) : jugat(x); return <i key={f.numero} className={`${ple ? 'ple' : ''} ${d === null ? '' : d < 0 ? 'sota' : d > 0 ? 'sobre' : ''} ${!mira && r.estat !== 'acabada' && f.numero === r.foratActual ? 'ara' : ''}`} />; })}</div>
      <div className="viva-dades">
        <div><b>{fets}<small>/{fs.length}</small></b><span>{tr`forats`}</span></div>
        {!mira && <div><b>{lent.metres === null ? '–' : nombre(lent.metres / 1000, 2)}</b><span>{tr`km a peu`}</span></div>}
        {!mira && <div><b>{lent.ritme === null ? '–' : nombre(lent.ritme, 0)}</b><span>{tr`min per forat`}</span></div>}
        {!mira && r.estat !== 'acabada' && <div><b>{lent.previst === null ? '–' : hora(lent.previst)}</b><span>{tr`final previst`}</span></div>}
        {!mira && r.estat === 'acabada' && <div><b>{llarg ? llarg.numero : '–'}</b><span>{llarg ? tr`el més lent, ${nombre(llarg.minuts, 0)} min` : tr`el més lent`}</span></div>}
      </div>
    </section>
  );
}

/** Classificació amb la presència de cadascú. Un toc obre el seu detall. */
function Classificacio({ r, v, obre }: { r: Ronda; v: EstatViu | null; obre: (j: Jugador) => void }) {
  const ara = useAra(10_000);
  return (
    <Grup titol={tr`Classificació`} peu={textPartida(r) ?? undefined}>
      {classificacio(r).map(({ j, pos, empat, t }) => {
        const s = v?.jugadors.find((x) => x.id === j.id), p = v?.posicions[j.id], pr = presencia(p, ara), estat = !v || !s ? null : j.jo ? tr`En aquest telèfon` : s.fora ? tr`Ha marxat de la partida` : s.sense ? tr`Sense mòbil a la partida` : textPresencia(pr, p, ara);
        return <Fila key={j.id} titol={<><span className="pos-viva">{t.jugats ? `${empat ? 'T' : ''}${pos}` : '–'}</span>{j.nom}</>} detall={<>{estat && <>{!s!.sense && !s!.fora && !j.jo && <PuntViu c={pr} />}{estat} · </>}{t.jugats ? `${plural(t.jugats, tr`forat`, tr`forats`)}, ${plural(t.cops, tr`cop`, tr`cops`)}` : tr`Sense començar`}</>} valor={<b className="xifra" style={{ color: 'var(--text)', fontSize: '1.15rem' }}>{marcador(r, j)}</b>} onClick={() => obre(j)} cap />;
      })}
    </Grup>
  );
}
/** El que ha fet un jugador, forat a forat. */
function Detall({ r, j, rastre, v, perfil, tanca }: { r: Ronda; j: Jugador; rastre?: Rastre | null; v: EstatViu | null; perfil: Perfil; tanca: () => void }) {
  const t = totals(r, j), fs = foratsDeRonda(r), cops = v?.cops[j.id] ?? CAP, mins = activitat({ ...r, jugadors: r.jugadors.map((x) => ({ ...x, jo: x.id === j.id })) }, j.jo ? rastre : null, Date.now()).minuts;
  return (
    <Full titol={j.nom} tanca={tanca} alt>
      <div className="parell tres" style={{ marginBottom: 14 }}><div className="dada"><span>{tr`Cops`}</span><b>{t.cops || '–'}</b></div><div className="dada"><span>{tr`Al par`}</span><b>{t.jugats > t.aixecades ? respectePar(t.respecte) : '–'}</b></div><div className="dada"><span>{tr`Punts`}</span><b>{t.punts}</b></div></div>
      <Grup peu={tr`Hàndicap de joc ${handicapEnter(j.handicapJoc)}`}>
        {fs.filter((f) => jugat(troba(r, j.id, f.numero))).map((f) => { const x = troba(r, j.id, f.numero)!, m = mins.find((q) => q.numero === f.numero), seus = cops.filter((c) => c.f === f.numero); return <Fila key={f.numero} titol={tr`Forat ${f.numero}, par ${f.par}`} detall={[x.quan && tr`acabat a les ${hora(Date.parse(x.quan))}`, m && tr`${nombre(Math.max(1, m.minuts), 0)} min`, x.putts !== null && tr`${x.putts} putts`, seus.length > 0 && seus.map((c) => `${c.p ?? tr`Cop`} ${dist(c.m, perfil.unitat)}`).join(', ')].filter(Boolean).join(' · ')} valor={<><Score cops={x.cops} par={f.par} aixecada={x.aixecada} /> <small>{puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(j.handicapJoc, f.index, fs.length)) ?? ''}</small></>} />; })}
        {!t.jugats && <Estat titol={tr`Encara no té cap forat apuntat`} />}
      </Grup>
    </Full>
  );
}
function Cronologia({ r, perfil }: { r: Ronda; perfil: Perfil }) {
  const [tot, setTot] = useState(false), pals = useLiveQuery(() => bd.pals.toArray()) ?? CAP, l = useMemo(() => cronologia(r), [r]);
  const text = (x: Fet) => x.tipus === 'inici' ? tr`Comença la partida` : x.tipus === 'fi' ? tr`Ronda acabada` : x.tipus === 'cop' ? tr`Cop de ${dist(x.metres!, perfil.unitat)}${x.palId ? `, ${nomPalDe(pals, x.palId)}` : ''}` : x.cops === null ? tr`${x.jugador!.nom} aixeca la bola` : `${x.jugador!.nom}: ${x.cops} · ${NOM_RESULTAT(x.cops! - x.par!, x.cops!)}`;
  return (
    <Grup titol={tr`Cronologia`}>
      <ol className="cronologia">{(tot ? l : l.slice(0, 8)).map((x, i) => <li key={i} className={x.tipus}><time>{hora(x.quan)}</time><span><b>{text(x)}</b>{x.forat && <small>{tr`Forat ${x.forat}`}</small>}</span></li>)}</ol>
      {l.length > 8 && <Fila titol={tot ? tr`Mostra'n menys` : tr`Mostra'ls tots (${l.length})`} onClick={() => setTot(!tot)} />}
    </Grup>
  );
}

export function enllacDirecte(codi: string) { return `${location.origin}${import.meta.env.BASE_URL}#/directe/${codi}`; }
export const codiBonic = (c: string) => `${c.slice(0, 4)} ${c.slice(4)}`;
function GrupDirecte({ r, v }: { r: Ronda; v: EstatViu | null }) {
  const { pregunta, torrada } = useAvisos(), [fent, setFent] = useState(false), [nou, setNou] = useState(false), [obert, setObert] = useState<string | null>(null), d = r.directe!, amo = d.amo, l = v?.jugadors.filter((j) => !j.fora) ?? [];
  const fes = async (f: (m: Awaited<ReturnType<typeof motorViu>>) => Promise<unknown>, be?: string) => { setFent(true); try { await f(await motorViu()); if (be) torrada(be); return true; } catch (e) { torrada(textErrorViu(e)); return false; } finally { setFent(false); } };
  const comparteix = async () => { const text = tr`Uneix-te a la partida a ${r.copia.campNom} amb el codi ${codiBonic(d.codi)}, o segueix-la aquí:`, url = enllacDirecte(d.codi); if (navigator.share) { await navigator.share({ title: "Riu's Golf", text, url }).catch(() => {}); return; } await navigator.clipboard.writeText(`${text} ${url}`).then(() => torrada(tr`Enllaç copiat`), () => torrada(tr`No s'ha pogut copiar`)); };
  const triat = l.find((j) => j.id === obert);
  return (
    <>
      <Grup titol={tr`Partida compartida`} peu={tr`Els companys posen el codi a Jugar, Uneix-te amb un codi. Amb l'enllaç, qualsevol pot seguir els resultats, però mai la posició de ningú.`}>
        <div className="codi-viu"><span>{tr`Codi`}</span><b>{codiBonic(d.codi)}</b><button className="boto petit" onClick={() => void comparteix()}><Icona nom="comparteix" mida={18} />{tr`Convida`}</button></div>
        <FilaInterruptor icona="mira" titol={tr`Comparteix la meva posició`} detall={tr`Els de la partida veuran on ets i els cops que mesuris. S'esborra en apagar-ho`} valor={d.posicio} onCanvi={(si) => void fes((m) => m.comparteixPosicio(r.id, si))} />
        {d.posicio && localStorage.getItem('gps') !== '1' && <div style={{ padding: '0 12px 10px' }}><Avis>{tr`El GPS és apagat. Activa'l a la targeta perquè et vegin al mapa.`}</Avis></div>}
      </Grup>
      <Grup titol={tr`Jugadors`} peu={l.length >= 4 ? tr`Sou quatre, el màxim d'un partit.` : undefined}>
        {l.map((j) => <Fila key={j.id} icona="persona" titol={j.nom} detall={[j.id === v?.amo && tr`Organitza`, j.id === d.uid && tr`Tu`, j.sense && tr`Sense mòbil a la partida`, tr`Hàndicap de joc ${handicapEnter(j.hj)}`].filter(Boolean).join(' · ')} {...(amo && j.id !== d.uid ? { onClick: () => setObert(j.id), valor: <Icona nom="punts" mida={18} /> } : {})} />)}
        {amo && l.length > 0 && l.length < 4 && <Fila icona="mes" titol={tr`Afegeix algú sense mòbil`} detall={tr`Els seus cops els pot apuntar qualsevol`} onClick={() => setNou(true)} />}
      </Grup>
      <Grup>
        <Fila icona="x" titol={tr`Deixa la partida compartida`} detall={tr`La teva targeta es queda en aquest telèfon`} perill onClick={async () => { if (fent || !(await pregunta({ titol: tr`Deixar la partida?`, text: tr`Els altres veuran que has marxat. Pots continuar apuntant els teus cops tot sol.`, accepta: tr`Deixa-la`, perill: true }))) return; await fes((m) => m.surt(r.id, d.codi), tr`Has deixat la partida`); }} />
        {amo && <Fila icona="paperera" titol={tr`Esborra-la del servidor`} detall={tr`Atura el directe per a tothom. Cada telèfon conserva la seva targeta`} perill onClick={async () => { if (fent || !(await pregunta({ titol: tr`Esborrar la partida compartida?`, text: tr`Els companys que encara no hagin pujat els seus resultats els tindran només al seu telèfon.`, accepta: tr`Esborra-la`, perill: true }))) return; await fes((m) => m.esborra(r.id, d.codi), tr`Partida esborrada del servidor`); }} />}
      </Grup>
      {nou && <EditaJugador j={null} tanca={() => setNou(false)} desat={(h) => void fes((m) => m.afegeix(d.codi, r, { nom: h.nom, hi: h.hi }))} />}
      {triat && <Full titol={triat.nom} tanca={() => setObert(null)}><Grup peu={triat.sense ? undefined : tr`No hi podrà tornar a entrar amb aquest codi. Els forats que ja té apuntats es conserven.`}><Fila icona="paperera" perill titol={tr`Treu-lo de la partida`} onClick={async () => { const id = triat.id, vet = !triat.sense; setObert(null); await fes((m) => m.treu(d.codi, id, vet), tr`Jugador tret`); }} /></Grup></Full>}
    </>
  );
}

function Ordre({ r, v }: { r: Ronda; v: EstatViu | null }) {
  const ara = useAra(10_000), f = foratsDeRonda(r).find((x) => x.numero === r.foratActual)!, comencat = r.jugadors.some((j) => jugat(troba(r, j.id, f.numero))), l = mesLluny(Object.values(v?.posicions ?? {}), f.numero, f.forat.posicions?.centre, ara), nom = (id: string) => r.jugadors.find((j) => j.id === id)?.nom ?? '?', o = ordreTee(r, f.numero);
  if (r.jugadors.length < 2 || comencat) return null;
  return <Grup titol={tr`Ordre de joc al forat ${f.numero}`}>
    <Fila icona="bandera" titol={o.map((j) => j.nom).join(', ')} detall={tr`Al tee, per honor: surt primer qui ha fet menys cops al forat anterior`} />
    {l.length > 0 && <Fila icona="mira" titol={l.map((x) => `${nom(x.id)} (${Math.round(x.metres)} m)`).join(', ')} detall={tr`Fora del tee, juga primer qui és més lluny del green. Segons la posició que compartiu`} />}
  </Grup>;
}

export function Activitat({ id, perfil }: { id: string; perfil: Perfil }) {
  const r = useLiveQuery(async () => (await bd.rondes.get(id)) ?? null, [id]), rastre = useLiveQuery(async () => (await bd.rastres.get(id)) ?? null, [id]), v = useViu(id), pals = useLiveQuery(() => bd.pals.toArray()) ?? CAP, ara = useAra(20_000);
  const { torrada } = useAvisos(), [qui, setQui] = useState<string | null>(null), [fent, setFent] = useState(false);
  if (r === undefined) return <Pantalla titol={tr`Activitat`}><Carregant /></Pantalla>;
  if (!r) return <Pantalla titol={tr`Activitat`} enrereA="/"><Estat icona="avis" titol={tr`Aquesta ronda ja no hi és`} /></Pantalla>;
  const viva = r.estat === 'en_curs', j = r.jugadors.find((x) => x.id === qui), jo = r.jugadors.find((x) => x.jo)!;
  const gent: EnMapa[] = r.jugadors.map((x, i) => ({ id: x.id, nom: x.nom, jo: x.jo, color: COLORS[i % 4]!, pos: v?.posicions[x.id] ?? null, cops: x.jo ? r.cops.map((c) => ({ f: c.numeroForat, i: [c.inici.lat, c.inici.lng], e: [c.final.lat, c.final.lng], m: Math.round(c.metres), p: c.palId ? nomPalDe(pals, c.palId) : null, q: c.quan })) : v?.cops[x.id] ?? CAP })), camina = rastre?.punts ?? CAP;
  const teMapa = camina.length > 3 || gent.some((g) => g.cops.length || (g.pos?.lat ?? null) !== null);
  return (
    <Pantalla titol={tr`Activitat`} enrereA={viva ? `/ronda/${id}/joc` : `/ronda/${id}`} subtitol={`${r.copia.campNom} · ${nomModalitat(r.modalitat)}`}>
      {r.directe && <p className="connexio-viva" role="status"><PuntViu c={v?.connexio ?? 'connectant'} />{textConnexio(v?.connexio ?? 'connectant')}{v?.connexio === 'sense' && v.contacte !== null ? `, ${faQuant(ara - v.contacte)}` : ''}{v && v.pendents > 0 ? `. ${v.pendents === 1 ? tr`Un canvi per pujar` : tr`${v.pendents} canvis per pujar`}` : ''}</p>}
      {v?.connexio === 'sense' && !v.aturada && <Avis to="info">{tr`Continua jugant: tot es desa en aquest telèfon i es pujarà sol quan torni la connexió.`}</Avis>}
      {v?.aturada && r.directe && <Avis>{v.aturada === 'fora' ? tr`Ja no ets en aquesta partida compartida.` : tr`Qui organitzava la partida l'ha esborrada del servidor.`} {tr`La teva targeta continua aquí.`}<div style={{ marginTop: 10 }}><button className="boto petit" onClick={() => void motorViu().then((m) => m.desvincula(id, r.directe!.codi))}>{tr`Entesos`}</button></div></Avis>}
      {v && <Discrepancies r={r} l={v.discrepancies} />}
      <Resum r={r} rastre={rastre} />
      {viva && !rastre && <p className="nota" style={{ margin: '-6px 4px 14px' }}>{tr`La distància es compta amb el GPS activat i la targeta oberta.`}</p>}
      {r.jugadors.length > 1 && <Classificacio r={r} v={v} obre={(x) => setQui(x.id)} />}
      {viva && <Ordre r={r} v={v} />}
      {teMapa && <section className="grup"><h2>{viva ? tr`Al camp, forat ${r.foratActual}` : tr`Recorregut`}</h2><Suspense fallback={<Carregant />}><MapaGrup r={r} gent={gent} camina={camina} forat={viva ? r.foratActual : null} ara={ara} /></Suspense>
        {r.jugadors.length > 1 && <p className="llegenda-grup">{gent.map((g) => <span key={g.id}><i style={{ background: g.color }} />{g.nom}</span>)}</p>}</section>}
      {r.directe ? <GrupDirecte r={r} v={v} /> : directeActiu && viva && <Grup titol={tr`Jugueu cadascú amb el seu mòbil?`} peu={tr`Crea un codi i els companys s'hi uneixen. Calen connexió i l'app al seu telèfon.`}><Fila icona="persones" titol={fent ? tr`Creant la partida…` : tr`Comparteix aquesta partida`} detall={tr`Resultats de tothom al moment`} onClick={async () => { if (fent) return; setFent(true); try { await (await motorViu()).crea(r); } catch (e) { torrada(textErrorViu(e)); } finally { setFent(false); } }} cap /></Grup>}
      <Cronologia r={r} perfil={perfil} />
      {!r.jugadors.some((x) => !x.jo) && viva && totals(r, jo).jugats > 0 && <Grup><Fila icona="llista" titol={tr`El meu detall, forat a forat`} onClick={() => setQui(jo.id)} cap /></Grup>}
      {j && <Detall r={r} j={j} rastre={rastre} v={v} perfil={perfil} tanca={() => setQui(null)} />}
    </Pantalla>
  );
}

// ---------- Seguir i unir-se

/** Entrar amb un codi o seguir una partida des d'un enllaç. */
export function Directe({ codi: c0, perfil }: { codi: string | null; perfil?: Perfil }) {
  const [text, setText] = useState(c0 ?? ''), codi = llegeixCodi(text), triat = c0 ? llegeixCodi(c0) : null;
  if (!directeActiu) return <Pantalla titol={tr`Partida compartida`} enrereA="/"><Avis to="info">{tr`Les partides compartides encara no estan activades al servidor.`}</Avis></Pantalla>;
  if (triat) return <Segueix codi={triat} perfil={perfil} />;
  return (
    <Pantalla titol={tr`Uneix-te a una partida`} enrereA="/jugar" subtitol={tr`Demana el codi a qui l'ha creat.`}>
      {c0 && <Avis to="mal">{tr`Aquest codi no és vàlid.`}</Avis>}
      <Grup peu={text.replace(/[^a-z0-9]/gi, '').length >= 8 && !codi ? <span style={{ color: 'var(--mal)' }}>{tr`Aquest codi no és vàlid. En té vuit, de lletres i xifres, sense I, L, O, 0 ni 1.`}</span> : tr`Surt a la pantalla Activitat de qui ha creat la partida.`}>
        <div className="fila"><input className="entra-codi" aria-label={tr`Codi de la partida`} value={text} onChange={(e) => setText(e.target.value.toUpperCase())} placeholder={'X'.repeat(8)} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={80} enterKeyHint="go" onKeyDown={(e) => { if (e.key === 'Enter' && codi) ves(`/directe/${codi}`); }} /></div>
      </Grup>
      <button className="boto" disabled={!codi} onClick={() => ves(`/directe/${codi}`)}>{tr`Busca la partida`}</button>
    </Pantalla>
  );
}
function Segueix({ codi, perfil }: { codi: string; perfil?: Perfil }) {
  const [x, setX] = useState<{ convidat: Convidat | null; connexio: Connexio; contacte: number | null; error: unknown }>({ convidat: null, connexio: 'connectant', contacte: null, error: null }), [n, setN] = useState(0), [fent, setFent] = useState(false), [err, setErr] = useState(''), [qui, setQui] = useState<string | null>(null), ara = useAra(20_000);
  const meva = useLiveQuery(() => bd.rondes.filter((r) => r.directe?.codi === codi).first().then((r) => r ?? null), [codi]);
  useEffect(() => { let mort = false, a: (() => void) | undefined; void motorViu().then((m) => { if (!mort) a = m.segueix(codi, setX); }, (error) => setX((y) => ({ ...y, error, connexio: 'sense' }))); return () => { mort = true; a?.(); }; }, [codi, n]);
  const [tard, setTard] = useState(false); useEffect(() => { const id = setTimeout(() => setTard(true), 12_000); return () => clearTimeout(id); }, [n]);
  // Si aquest navegador ja té un perfil, és on aquesta persona juga. Si no, l'app instal·lada té les dades a part i cal entrar-hi amb el codi
  const c = x.convidat;
  if (!c) return <Pantalla titol={tr`Partida en directe`} enrereA="/jugar">{x.error || tard ? <Estat icona="avis" titol={tr`No s'ha pogut obrir`} text={textErrorViu(x.error ?? new Error('temps'))}><button className="boto petit" onClick={() => { setTard(false); setX({ convidat: null, connexio: 'connectant', contacte: null, error: null }); setN(n + 1); }}>{tr`Torna-ho a provar`}</button></Estat> : <Carregant text={tr`Buscant la partida…`} />}</Pantalla>;
  const r = c.ronda, dins = c.jugadors.filter((j) => !j.fora).length, j = r.jugadors.find((q) => q.id === qui);
  const uneix = async () => { if (!perfil) return; setFent(true); setErr(''); try { const id = await (await motorViu()).uneix(codi, { nom: perfil.nom || tr`Jugador`, hi: perfil.hi }); ves(`/ronda/${id}/joc`); } catch (e) { setErr(textErrorViu(e)); setFent(false); } };
  return (
    <Pantalla titol={r.copia.campNom} enrereA="/jugar" subtitol={`${dataHora(r.data)} · ${nomModalitat(r.modalitat)}`}>
      <p className="connexio-viva" role="status"><PuntViu c={x.connexio} />{textConnexio(x.connexio)}{x.connexio === 'sense' && x.contacte !== null ? `. ${tr`Resultats de ${faQuant(ara - x.contacte)}`}` : ''}</p>
      {meva && meva.directe?.uid ? <button className="boto" style={{ marginBottom: 16 }} onClick={() => ves(`/ronda/${meva.id}/${meva.estat === 'en_curs' ? 'joc' : 'activitat'}`)}>{tr`Obre la meva targeta`}</button>
        : perfil?.configurat ? (dins < 4 ? <button className="boto" style={{ marginBottom: 8 }} disabled={fent} onClick={() => void uneix()}><Icona nom="bandera" mida={20} />{fent ? tr`Entrant…` : tr`Hi jugo, uneix-m'hi`}</button> : <Avis to="info">{tr`La partida ja té quatre jugadors. La pots seguir des d'aquí.`}</Avis>)
        : <Avis to="info">{tr`Per jugar-hi, obre l'app des de la pantalla d'inici i posa el codi ${codiBonic(codi)} a Jugar, Uneix-te amb un codi.`}</Avis>}
      {err && <Avis to="mal">{err}</Avis>}
      {perfil?.configurat && !meva && dins < 4 && <p className="nota" style={{ margin: '0 4px 16px' }}>{perfil.hi === null ? tr`No tens hàndicap al perfil: jugaràs sense cops de més.` : tr`Entraràs com a ${perfil.nom || tr`Jugador`}, amb hàndicap ${nombre(perfil.hi, 1)}.`}</p>}
      <Resum r={r} mira />
      <Classificacio r={r} v={null} obre={(q) => setQui(q.id)} />
      {r.resultatsPerForat.length > 0 && <Cronologia r={r} perfil={(perfil ?? { unitat: 'm' }) as Perfil} />}
      {j && <Detall r={r} j={j} v={null} perfil={(perfil ?? { unitat: 'm' }) as Perfil} tanca={() => setQui(null)} />}
    </Pantalla>
  );
}
