import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import type { Camp, Perfil, Ronda, TargetaInici } from '../tipus';
import { clauHora } from '../lib/avisos';
import { bd } from '../lib/bd';
import { comptesActius } from '../lib/compte';
import { distancia } from '../lib/geo';
import { data, handicap, nombre, plural, respectePar } from '../lib/format';
import { ultimaUbicacio, useCamps } from '../lib/ganxos';
import { handicapEstimat } from '../lib/handicap';
import { tr } from '../lib/i18n';
import { codiTemps, obtePrevisio, type Previsio } from '../lib/meteo';
import { historialCamp } from '../lib/partida';
import { diferencialRonda, totals } from '../lib/ronda';
import { sessio } from '../lib/sessio';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, Foto, Grup, Pantalla } from '../ui/components';
import { Icona } from '../ui/Icona';
import { usePartides } from '../ui/Partida';

export const rondesAcabades = () => bd.rondes.where('estat').equals('acabada').toArray().then((r) => r.sort((a, b) => b.data.localeCompare(a.data)));
export function estimacio(rs: Ronda[]) {
  const d = [...rs].sort((a, b) => a.data.localeCompare(b.data)).map(diferencialRonda).flatMap((x) => ('valor' in x ? [x.valor] : []));
  return handicapEstimat(d);
}
export function FilaRonda({ r, senseCamp }: { r: Ronda; senseCamp?: boolean }) {
  const jo = r.jugadors.find((j) => j.jo)!, t = totals(r, jo);
  const detall = `${plural(r.foratsJugats.length, tr`forat`, tr`forats`)}${r.competicio ? ` · ${tr`Competició`}` : ''}`;
  return <Fila a={`/ronda/${r.id}`} titol={senseCamp ? data(r.data) : r.copia.campNom} detall={senseCamp ? detall : `${data(r.data)} · ${detall}`}
    valor={r.modalitat === 'stableford' ? <b className="xifra">{tr`${t.punts} pts`}</b> : <span className="xifra"><b>{t.cops || '–'}</b>{t.jugats > t.aixecades ? ` (${respectePar(t.respecte)})` : ''}</span>} />;
}

export function Inici({ perfil }: { perfil: Perfil }) {
  const rondes = useLiveQuery(rondesAcabades);
  const enCurs = usePartides()?.[0];
  const preferits = useLiveQuery(() => bd.preferits.toArray());
  const { camps } = useCamps();
  const est = rondes ? estimacio(rondes) : null;
  const ub = ultimaUbicacio();
  const pref = camps && preferits ? camps.filter((c) => preferits.some((p) => p.campId === c.id)).sort((a, b) => (ub ? distancia(ub, a) - distancia(ub, b) : a.nom.localeCompare(b.nom))) : null;
  const TARGETES: Record<TargetaInici, () => React.ReactNode> = {
    jugar: () => (
      <section className="heroi" key="jugar">
        <svg className="traç" viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path d="M0 190C70 160 120 178 180 170S300 130 360 150V240H0z" fill="#14643a" /><path d="M0 214c80-22 170-6 230-14s90-22 130-16v56H0z" fill="#1d8049" />
          <ellipse cx="286" cy="176" rx="46" ry="9" fill="#58b368" /><path d="M292 176V104" stroke="#f3fbf5" strokeWidth="2.5" /><path d="M292 104l30 10-30 11z" fill="#ff6a4d" />
          <path d="M22 196C90 100 200 84 284 172" fill="none" stroke="#d7f56c" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" /><circle cx="147" cy="115" r="4.5" fill="#fff" />
        </svg>
        <h2>{enCurs ? enCurs.copia.campNom : tr`Preparat per sortir?`}</h2>
        <p>{enCurs ? tr`Ets al forat ${enCurs.foratActual}. Tot el que has apuntat està desat.` : tr`Tria camp i tee, i apunta cada par amb un sol toc.`}</p>
        <button className="boto" onClick={() => ves(enCurs ? `/ronda/${enCurs.id}/joc` : '/jugar')}><Icona nom="bandera" mida={20} />{enCurs ? tr`Continuar ronda` : tr`Començar ronda`}</button>
      </section>
    ),
    preferits: () => (
      <section className="grup" key="preferits"><h2>{tr`Camps preferits`}</h2>
        {!pref ? <div className="carta"><Carregant /></div> : pref.length ? (
          <div className="tira" style={{ paddingInline: 'var(--marge)' }}>{pref.map((c) => { const h = historialCamp(rondes ?? [], c.id); return (
            <a key={c.id} href={`#/camps/${c.id}`} onClick={(e) => { e.preventDefault(); ves(`/camps/${c.id}`); }}><b>{c.nom}</b>
              <small>{h.rondes.length ? plural(h.rondes.length, tr`ronda`, tr`rondes`) : tr`Encara no hi has jugat`}</small>
              {h.millor && <small>{tr`Millor: ${respectePar(h.millor.respecte)}`}</small>}</a>); })}</div>
        ) : <div className="carta"><Fila a="/camps" icona="estrella" titol={tr`Marca els teus camps amb l'estrella`} detall={tr`Aquí hi tindràs accés directe, el temps i el teu historial.`} /></div>}
      </section>
    ),
    temps: () => (pref?.length ? <TempsAvui key="temps" camp={pref[0]!} /> : null),
    handicap: () => (
      <div className="parell grup" key="handicap">
        <div className="dada"><span>{tr`Hàndicap estimat`}</span>{est ? <b>{handicap(est.valor)}</b> : <b className="buit">{tr`Sense dades`}</b>}<small>{est ? tr`Estimació no oficial, amb ${est.usats} de ${plural(est.de, tr`ronda`, tr`rondes`)}` : tr`Calen rondes de golf de 18 forats en un tee valorat`}</small></div>
        <div className="dada"><span>{tr`Rondes acabades`}</span><b>{nombre(rondes?.length ?? 0)}</b><small>{perfil.hi !== null ? tr`Index al perfil: ${handicap(perfil.hi)}` : tr`Sense index al perfil`}</small></div>
      </div>
    ),
    coach: () => (
      <Grup key="coach"><Fila icona="video" titol={tr`Coach`} detall={tr`Vídeo del swing, pla d'entrenament i jocs de pràctica`} a="/coach" /><Fila icona="rellotge" titol={tr`Escalfament abans de jugar`} a="/coach/escalfament" /></Grup>
    ),
    rondes: () => (
      <Grup titol={tr`Últimes rondes`} key="rondes">
        {rondes?.length ? rondes.slice(0, 3).map((r) => <FilaRonda r={r} key={r.id} />)
          : !rondes ? <Carregant /> : <Estat icona="trofeu" titol={tr`Encara no hi ha rondes`} text={tr`Quan n'acabis una, la trobaràs aquí amb la targeta sencera.`} />}
        {rondes && rondes.length > 3 && <Fila a="/rondes" titol={tr`Totes les rondes`} valor={nombre(rondes.length)} />}
      </Grup>
    ),
  };
  return (
    <Pantalla titol={perfil.nom ? tr`Hola, ${perfil.nom}` : tr`Inici`} accions={<button className="rodo sencer" onClick={() => ves('/ajustos')} aria-label={tr`Ajustos i perfil`}>{perfil.foto ? <Foto foto={perfil.foto} nom={perfil.nom} /> : <Icona nom="ajustos" />}</button>}>
      <OfereixCompte teRondes={(rondes?.length ?? 0) > 0} />
      {!sessio && perfil.rondesDesDeCopia >= 5 && (
        <Avis icona="baixa"><b>{tr`Fes una còpia de seguretat.`}</b> {tr`Has acabat ${perfil.rondesDesDeCopia} rondes des de l'última.`} <a href="#/ajustos" onClick={(e) => { e.preventDefault(); ves('/ajustos'); }}>{tr`Obre Ajustos`}</a></Avis>
      )}
      {perfil.inici.map((t) => TARGETES[t]?.())}
      {!perfil.inici.length && <Estat icona="ajustos" titol={tr`Has amagat totes les targetes`}><button className="boto petit" onClick={() => ves('/ajustos/personalitza')}>{tr`Personalitza`}</button></Estat>}
    </Pantalla>
  );
}

/** Un sol cop, a qui ja feia servir l'app com a convidat. */
function OfereixCompte({ teRondes }: { teRondes: boolean }) {
  const [vist, setVist] = useState(() => localStorage.getItem('compte-ofert') === '1');
  if (!comptesActius || sessio || vist || !teRondes) return null;
  const amaga = () => { try { localStorage.setItem('compte-ofert', '1'); } catch { /* mode privat */ } setVist(true); };
  return (
    <Avis to="info" icona="nuvolfet"><b>{tr`Ara pots tenir un compte.`}</b> {tr`Les teves rondes es veuran a tots els teus aparells.`}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button className="boto petit" onClick={() => { amaga(); ves('/ajustos/compte'); }}>{tr`Crea un compte`}</button><button className="boto petit suau" onClick={amaga}>{tr`Ara no`}</button></div></Avis>
  );
}

function TempsAvui({ camp }: { camp: Camp }) {
  const [p, setP] = useState<{ previsio: Previsio; deCau: boolean } | null>(null);
  const [err, setErr] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let mort = false;
    setErr(false);
    obtePrevisio(camp).then((x) => !mort && setP(x), () => !mort && setErr(true));
    return () => { mort = true; };
  }, [camp.id, n]);
  const clau = clauHora(new Date());
  const h = p?.previsio.hores.find((x) => x.hora === clau), dia = p?.previsio.dies.find((x) => x.data === clau.slice(0, 10));
  return (
    <Grup titol={tr`El temps avui`} peu={p && <><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>{p.deCau ? `. ${tr`Sense connexió: última previsió desada.`}` : ''}</>}>
      {err ? <Fila icona="nuvol" titol={tr`No s'ha pogut carregar el temps`} detall={tr`Comprova la connexió i torna-ho a provar.`} onClick={() => setN(n + 1)} valor={tr`Reintenta`} />
        : h ? <Fila a={`/camps/${camp.id}`} icona={codiTemps(h.codi).icona} titol={<><span className="xifra">{nombre(h.temp)}°</span> {codiTemps(h.codi).text}</>} detall={`${camp.nom} · ${tr`Vent ${nombre(h.vent)} km/h, ratxes de ${nombre(h.ratxa)}`}${dia ? ` · ${tr`Posta ${dia.posta.slice(11, 16)}`}` : ''}`} />
        : <Fila icona="rellotge" titol={p ? tr`Sense previsió per a aquesta hora` : tr`Consultant el temps…`} detall={camp.nom} />}
    </Grup>
  );
}
export function Rondes() {
  const rondes = useLiveQuery(rondesAcabades);
  return <Pantalla titol={tr`Rondes`} enrereA="/"><Grup>{!rondes ? <Carregant /> : rondes.length ? rondes.map((r) => <FilaRonda r={r} key={r.id} />) : <Estat icona="trofeu" titol={tr`Encara no hi ha rondes`} />}</Grup></Pantalla>;
}
