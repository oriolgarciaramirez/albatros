import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import type { Perfil, Ronda } from '../tipus';
import { avisosPartida, type AvisPartida } from '../lib/avisos';
import { bd, oblidaPendent } from '../lib/bd';
import { ves } from '../lib/encaminador';
import { respectePar } from '../lib/format';
import { tr } from '../lib/i18n';
import { obtePrevisio, type Previsio } from '../lib/meteo';
import { oblidaMesura } from '../lib/mesura';
import { textPartida } from '../lib/partida';
import { foratsDeRonda, jugat, totals, troba } from '../lib/ronda';
import { motorViu } from '../lib/viu';
import { Targeta } from '../pantalles/Ronda';
import { Avis, Fila, Full, Grup, useAvisos } from './components';
import { Icona } from './Icona';

export async function acabaRonda(r: Ronda) {
  const era = await bd.rondes.get(r.id);
  await bd.transaction('rw', bd.rondes, bd.perfil, async () => {
    await bd.rondes.put({ ...r, estat: 'acabada', acabada: r.acabada ?? new Date().toISOString() });
    const p = await bd.perfil.get('jo');
    if (era?.estat !== 'acabada') await bd.perfil.update('jo', { rondesDesDeCopia: (p?.rondesDesDeCopia ?? 0) + 1 });
  });
  oblidaPendent();
  oblidaMesura(r.id);
}
/** Esborrar una partida compartida també vol dir marxar-ne: els altres ho han de saber. */
export async function llencaRonda(r: Ronda) {
  if (r.directe) await motorViu().then((m) => m.surt(r.id, r.directe!.codi)).catch(() => {});
  oblidaPendent(); oblidaMesura(r.id); await bd.rondes.delete(r.id); await bd.rastres.delete(r.id);
}

export function useAvisosPartida(r: Ronda | undefined, actiu: boolean): AvisPartida[] {
  const [p, setP] = useState<Previsio | null>(null);
  const [ara, setAra] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setAra(new Date()), 5 * 60_000); return () => clearInterval(id); }, []);
  useEffect(() => { let mort = false; if (r && actiu) obtePrevisio(r.copia).then((x) => !mort && setP(x.previsio), () => {}); return () => { mort = true; }; }, [r?.id, actiu, ara]);
  return r && actiu ? avisosPartida(r, p, ara) : [];
}

export function Final({ r, tanca }: { r: Ronda; tanca: () => void }) {
  const jo = r.jugadors.find((j) => j.jo)!, t = totals(r, jo), txt = textPartida(r);
  const falten = foratsDeRonda(r).filter((f) => !jugat(troba(r, jo.id, f.numero)));
  const [fent, setFent] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <Full titol={tr`Acabar la ronda`} tanca={tanca} alt>
      {falten.length > 0 && <Avis>{falten.length === 1 ? tr`Falta el forat ${falten[0]!.numero}.` : tr`Falten ${falten.length} forats: ${falten.map((f) => f.numero).join(', ')}.`} {tr`La pots acabar igualment, però no comptarà per a l'hàndicap estimat.`}</Avis>}
      <div className="parell" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 16 }}>
        <div className="dada"><span>{tr`Total`}</span><b>{t.cops || '–'}</b></div><div className="dada"><span>{tr`Al par`}</span><b>{t.jugats > t.aixecades ? respectePar(t.respecte) : '–'}</b></div><div className="dada"><span>{tr`Punts`}</span><b>{t.punts}</b></div>
      </div>
      {txt && <p className="marcador">{txt}</p>}
      <Targeta r={r} />
      {err && <Avis to="mal">{tr`No s'ha pogut desar. Torna-ho a provar.`}</Avis>}
      <div className="apila" style={{ marginTop: 18 }}>
        <button className="boto" disabled={fent} onClick={() => { setFent(true); setErr(false); acabaRonda(r).then(() => { tanca(); ves(`/ronda/${r.id}`, true); }, () => { setFent(false); setErr(true); }); }}>{tr`Desa i acaba`}</button>
        <button className="boto suau" onClick={tanca}>{tr`Continua jugant`}</button>
      </div>
    </Full>
  );
}

/** Tot el que es pot fer amb una partida en curs, igual des del forat que des de la barra. */
export function AccionsPartida({ r, acaba, tanca, dins }: { r: Ronda; acaba: () => void; tanca: () => void; dins: boolean }) {
  const { pregunta, torrada } = useAvisos();
  return (
    <Grup titol={tr`Partida`} peu={tr`Cada cop es desa sol. Pots sortir quan vulguis i continuar després, també des d'un altre aparell si tens compte.`}>
      {!dins && <Fila icona="bandera" titol={tr`Continua jugant`} onClick={() => { tanca(); ves(`/ronda/${r.id}/joc`); }} cap />}
      <Fila icona="rellotge" titol={tr`Activitat`} detall={tr`Temps, distància, ritme, classificació i jugadors`} onClick={() => { tanca(); ves(`/ronda/${r.id}/activitat`); }} cap />
      <Fila icona="fet" titol={tr`Desa i acaba la partida`} detall={tr`Revisa la targeta abans de confirmar`} onClick={acaba} cap />
      {dins && <Fila icona="casa" titol={tr`Desa i surt`} detall={tr`La trobaràs a la barra de baix`} onClick={() => { tanca(); ves('/'); }} />}
      <Fila icona="paperera" perill titol={tr`Surt sense desar`} detall={tr`Esborra aquesta partida`} onClick={async () => {
        if (!(await pregunta({ titol: tr`Sortir sense desar?`, text: tr`S'esborrarà tot el que has apuntat en aquesta partida i no es podrà recuperar.`, accepta: tr`Esborra la partida`, perill: true }))) return;
        await llencaRonda(r); tanca(); torrada(tr`Partida esborrada`); ves('/', true);
      }} />
    </Grup>
  );
}

/** Partides obertes, la més recent primer. N'hi pot haver més d'una si es juga des de dos aparells. */
export const usePartides = () => useLiveQuery(() => bd.rondes.where('estat').equals('en_curs').toArray().then((l) => l.sort((a, b) => b.data.localeCompare(a.data))));

/** Opcions d'una partida oberta: continuar-la, acabar-la o descartar-la */
export function MenuPartida({ r, perfil, tanca }: { r: Ronda; perfil: Perfil; tanca: () => void }) {
  const [final, setFinal] = useState(false), avisos = useAvisosPartida(r, perfil.avisos);
  if (final) return <Final r={r} tanca={tanca} />;
  return <Full titol={r.copia.campNom} tanca={tanca}>{avisos.map((a) => <Avis key={a.id} to={a.to}>{a.text}</Avis>)}<AccionsPartida r={r} dins={false} acaba={() => setFinal(true)} tanca={tanca} /></Full>;
}
export function BarraPartida({ r, perfil }: { r: Ronda; perfil: Perfil }) {
  const [menu, setMenu] = useState(false);
  const jo = r.jugadors.find((j) => j.jo)!, t = totals(r, jo);
  const avisos = useAvisosPartida(r, perfil.avisos);
  const greu = avisos.find((a) => a.to !== 'info');
  return (
    <>
      <div className="partida" role="region" aria-label={tr`Partida en curs`}>
        <button className="cos" onClick={() => ves(`/ronda/${r.id}/joc`)}>
          <b>{r.foratActual}</b>
          <span>{r.copia.campNom}<small>{greu ? greu.text : <>{t.jugats ? `${t.jugats > t.aixecades ? respectePar(t.respecte) + ' · ' : ''}${tr`${t.punts} punts`} · ` : ''}{tr`Continua la partida`}</>}</small></span>
        </button>
        <button className="mes" onClick={() => setMenu(true)} aria-label={tr`Opcions de la partida`}><Icona nom={greu ? 'avis' : 'punts'} /></button>
      </div>
      {menu && <MenuPartida r={r} perfil={perfil} tanca={() => setMenu(false)} />}
    </>
  );
}
