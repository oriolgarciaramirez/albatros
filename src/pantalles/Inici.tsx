import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import type { Camp, Perfil, Ronda } from '../tipus';
import { bd } from '../lib/bd';
import { distancia } from '../lib/geo';
import { data, handicap, nombre, plural, respectePar } from '../lib/format';
import { ultimaUbicacio, useCamps } from '../lib/ganxos';
import { handicapEstimat } from '../lib/handicap';
import { codiTemps, obtePrevisio, type Previsio } from '../lib/meteo';
import { diferencialRonda, totals } from '../lib/ronda';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, Grup, Pantalla } from '../ui/components';
import { Icona } from '../ui/Icona';

export const rondesAcabades = () => bd.rondes.where('estat').equals('acabada').toArray().then((r) => r.sort((a, b) => b.data.localeCompare(a.data)));
export function estimacio(rs: Ronda[]) {
  const d = [...rs].sort((a, b) => a.data.localeCompare(b.data)).map(diferencialRonda).flatMap((x) => ('valor' in x ? [x.valor] : []));
  return handicapEstimat(d);
}
export function FilaRonda({ r }: { r: Ronda }) {
  const jo = r.jugadors.find((j) => j.jo)!;
  const t = totals(r, jo);
  return <Fila a={`/ronda/${r.id}`} titol={r.copia.campNom} detall={`${data(r.data)} · ${plural(r.foratsJugats.length, 'forat', 'forats')}${r.competicio ? ' · Competició' : ''}`}
    valor={r.modalitat === 'stableford' ? <b className="xifra">{t.punts} pts</b> : <span className="xifra"><b>{t.cops || '–'}</b>{t.jugats > t.aixecades ? ` (${respectePar(t.respecte)})` : ''}</span>} />;
}

export function Inici({ perfil }: { perfil: Perfil }) {
  const rondes = useLiveQuery(rondesAcabades);
  const enCurs = useLiveQuery(() => bd.rondes.where('estat').equals('en_curs').first());
  const preferits = useLiveQuery(() => bd.preferits.toArray());
  const { camps } = useCamps();
  const est = rondes ? estimacio(rondes) : null;
  const ub = ultimaUbicacio();
  const pref = camps && preferits ? camps.filter((c) => preferits.some((p) => p.campId === c.id)) : [];
  const camp = pref.sort((a, b) => (ub ? distancia(ub, a) - distancia(ub, b) : a.nom.localeCompare(b.nom, 'ca')))[0];
  return (
    <Pantalla titol={perfil.nom ? `Hola, ${perfil.nom}` : 'Inici'} accions={<button className="rodo" onClick={() => ves('/ajustos')} aria-label="Ajustos"><Icona nom="ajustos" /></button>}>
      <section className="heroi">
        <svg className="traç" viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path d="M0 190C70 160 120 178 180 170S300 130 360 150V240H0z" fill="#14643a" /><path d="M0 214c80-22 170-6 230-14s90-22 130-16v56H0z" fill="#1d8049" />
          <ellipse cx="286" cy="176" rx="46" ry="9" fill="#58b368" /><path d="M292 176V104" stroke="#f3fbf5" strokeWidth="2.5" /><path d="M292 104l30 10-30 11z" fill="#ff6a4d" />
          <path d="M22 196C90 100 200 84 284 172" fill="none" stroke="#d7f56c" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" /><circle cx="147" cy="115" r="4.5" fill="#fff" />
        </svg>
        <h2>{enCurs ? enCurs.copia.campNom : 'Preparat per sortir?'}</h2>
        <p>{enCurs ? `Ets al forat ${enCurs.foratActual}. Tot el que has apuntat està desat.` : 'Tria camp i tee, i apunta cada par amb un sol toc.'}</p>
        <button className="boto" onClick={() => ves(enCurs ? `/ronda/${enCurs.id}/joc` : '/jugar')}><Icona nom="bandera" mida={20} />{enCurs ? 'Continuar ronda' : 'Començar ronda'}</button>
      </section>
      {perfil.rondesDesDeCopia >= 5 && (
        <Avis icona="baixa"><b>Fes una còpia de seguretat.</b> Has acabat {perfil.rondesDesDeCopia} rondes des de l'última. <a href="#/ajustos" onClick={(e) => { e.preventDefault(); ves('/ajustos'); }}>Obre Ajustos</a></Avis>
      )}
      <div className="parell grup">
        <div className="dada"><span>Hàndicap estimat</span>{est ? <b>{handicap(est.valor)}</b> : <b className="buit">Sense dades</b>}<small>{est ? `Estimació no oficial, amb ${est.usats} de ${plural(est.de, 'ronda', 'rondes')}` : 'Calen rondes de golf de 18 forats en un tee valorat'}</small></div>
        <div className="dada"><span>Rondes acabades</span><b>{nombre(rondes?.length ?? 0)}</b><small>{perfil.hi !== null ? `Index al perfil: ${handicap(perfil.hi)}` : 'Sense index al perfil'}</small></div>
      </div>
      <TempsAvui camp={camp} hiHaPreferits={pref.length > 0} />
      <Grup titol="Últimes rondes">
        {rondes?.length ? rondes.slice(0, 3).map((r) => <FilaRonda r={r} key={r.id} />)
          : !rondes ? <Carregant /> : <Estat icona="trofeu" titol="Encara no hi ha rondes" text="Quan n'acabis una, la trobaràs aquí amb la targeta sencera." />}
        {rondes && rondes.length > 3 && <Fila a="/rondes" titol="Totes les rondes" valor={nombre(rondes.length)} />}
      </Grup>
    </Pantalla>
  );
}

function TempsAvui({ camp, hiHaPreferits }: { camp: Camp | undefined; hiHaPreferits: boolean }) {
  const [p, setP] = useState<{ previsio: Previsio; deCau: boolean } | null>(null);
  const [err, setErr] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let mort = false;
    setErr(false);
    if (camp) obtePrevisio(camp).then((x) => !mort && setP(x), () => !mort && setErr(true));
    return () => { mort = true; };
  }, [camp?.id, n]);
  if (!hiHaPreferits) return <Grup titol="El temps avui"><Fila a="/camps" icona="estrella" titol="Marca un camp com a preferit" detall="Aquí hi veuràs el temps d'avui al que tinguis més a prop." /></Grup>;
  const ara = new Date();
  const clau = `${ara.getFullYear()}-${String(ara.getMonth() + 1).padStart(2, '0')}-${String(ara.getDate()).padStart(2, '0')}T${String(ara.getHours()).padStart(2, '0')}:00`;
  const h = p?.previsio.hores.find((x) => x.hora === clau);
  const dia = p?.previsio.dies.find((x) => x.data === clau.slice(0, 10));
  return (
    <Grup titol="El temps avui" peu={p && <>Dades: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, CC BY 4.0{p.deCau ? '. Sense connexió: última previsió desada.' : ''}</>}>
      {err ? <Fila icona="nuvol" titol="No s'ha pogut carregar el temps" detall="Comprova la connexió i torna-ho a provar." onClick={() => setN(n + 1)} valor="Reintenta" />
        : h && camp ? <Fila a={`/camps/${camp.id}`} icona={codiTemps(h.codi).icona} titol={<><span className="xifra">{nombre(h.temp)}°</span> {codiTemps(h.codi).text}</>} detall={`${camp.nom} · Vent ${nombre(h.vent)} km/h, ratxes de ${nombre(h.ratxa)}${dia ? ` · Posta ${dia.posta.slice(11, 16)}` : ''}`} />
        : <Fila icona="rellotge" titol={p ? "Sense previsió per a aquesta hora" : 'Consultant el temps…'} detall={camp?.nom} />}
    </Grup>
  );
}
export function Rondes() {
  const rondes = useLiveQuery(rondesAcabades);
  return <Pantalla titol="Rondes" enrereA="/"><Grup>{!rondes ? <Carregant /> : rondes.length ? rondes.map((r) => <FilaRonda r={r} key={r.id} />) : <Estat icona="trofeu" titol="Encara no hi ha rondes" />}</Grup></Pantalla>;
}
