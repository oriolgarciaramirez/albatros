import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Perfil, Ronda as TipusRonda } from '../tipus';
import { bd } from '../lib/bd';
import { data, dist, handicap, handicapEnter, nombre, plural, respectePar } from '../lib/format';
import { comparteixFitxer } from '../lib/ganxos';
import { copsRebuts, puntsStableford } from '../lib/handicap';
import { csvRonda, diferencialRonda, foratsDeRonda, indexForat, jugat, TEXT_MOTIU, totals, troba, type ForatJugat } from '../lib/ronda';
import { imatgeTargeta } from '../lib/targetaImatge';
import { ves } from '../lib/encaminador';
import { Carregant, Estat, Fila, Grup, Pantalla, PuntTee, Score, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';

export function Targeta({ r }: { r: TipusRonda }) {
  const fs = foratsDeRonda(r);
  const voltes = fs.length === 18 ? [fs.slice(0, 9), fs.slice(9)] : [fs];
  const suma = (l: ForatJugat[], jid: string, hj: number) => {
    let c = 0, p = 0;
    for (const f of l) { const x = troba(r, jid, f.numero); if (!jugat(x)) continue; c += x.cops ?? 0; p += puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(hj, f.index, fs.length)) ?? 0; }
    return { c, p };
  };
  const files = (l: ForatJugat[]) => l.map((f) => (
    <tr key={f.numero}><th scope="row">{f.numero}</th><td className="gris">{f.par}</td><td className="gris">{indexForat(f.forat, r.copia.tee) ?? '–'}</td>
      {r.jugadors.map((j) => {
        const x = troba(r, j.id, f.numero);
        const pts = jugat(x) ? puntsStableford(x.cops, x.aixecada, f.par, copsRebuts(j.handicapJoc, f.index, fs.length)) : null;
        return <td key={j.id}><Score cops={x?.cops ?? null} par={f.par} aixecada={x?.aixecada} />{r.jugadors.length <= 2 && <small style={{ color: 'var(--text2)', marginLeft: 6, display: 'inline-block', width: 12 }}>{pts ?? ''}</small>}</td>;
      })}
    </tr>
  ));
  const filaSuma = (nom: string, l: ForatJugat[]) => <tr className="suma" key={nom}><th scope="row">{nom}</th><td>{l.reduce((s, f) => s + f.par, 0)}</td><td></td>{r.jugadors.map((j) => { const s = suma(l, j.id, j.handicapJoc); return <td key={j.id}>{s.c || '–'}{r.jugadors.length <= 2 && <small style={{ marginLeft: 6 }}>{s.p}</small>}</td>; })}</tr>;
  return (
    <div className="carta">
      <table className="targeta">
        <thead><tr><th>Forat</th><th>Par</th><th>Hcp</th>{r.jugadors.map((j) => <th key={j.id}>{j.nom}<br />{!j.jo && j.hi === null ? '' : `(${handicapEnter(j.handicapJoc)})`}</th>)}</tr></thead>
        <tbody>
          {voltes.flatMap((l, k) => [...files(l), ...(voltes.length > 1 ? [filaSuma(k === 0 ? 'Anada' : 'Tornada', l)] : [])])}
          {filaSuma('Total', fs)}
          <tr><th scope="row">Punts</th><td></td><td></td>{r.jugadors.map((j) => <td key={j.id}><b>{totals(r, j).punts}</b></td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

export function Ronda({ id, perfil }: { id: string; perfil: Perfil }) {
  const r = useLiveQuery(async () => (await bd.rondes.get(id)) ?? null, [id]);
  const pals = useLiveQuery(() => bd.pals.toArray()) ?? [];
  const { pregunta, torrada } = useAvisos();
  const [fent, setFent] = useState(false);
  if (r === undefined) return <Pantalla titol="Ronda" enrereA="/"><Carregant /></Pantalla>;
  if (!r) return <Pantalla titol="Ronda" enrereA="/"><Estat icona="avis" titol="Aquesta ronda ja no hi és" /></Pantalla>;
  const jo = r.jugadors.find((j) => j.jo)!;
  const t = totals(r, jo);
  const d = diferencialRonda(r);
  const nomFitxer = `targeta-${r.data.slice(0, 10)}`;
  const envia = async (f: () => Promise<File>) => {
    setFent(true);
    try { const x = await comparteixFitxer(await f(), `Targeta de ${r.copia.campNom}`, () => pregunta({ titol: 'La targeta és a punt', accepta: 'Comparteix' })); if (x === 'baixat') torrada('Fitxer baixat'); }
    catch { torrada("No s'ha pogut crear el fitxer"); }
    finally { setFent(false); }
  };
  return (
    <Pantalla titol={r.copia.campNom} enrereA="/rondes" subtitol={`${data(r.data)} · ${r.copia.recorregut.nom} · ${r.modalitat === 'stableford' ? 'Stableford' : 'Stroke play'}${r.competicio ? ' · Competició' : ''}`}>
      <div className="graella-dades grup">
        <div className="dada"><span>Cops</span><b>{t.cops || '–'}</b><small>{t.aixecades ? `${plural(t.aixecades, 'bola aixecada', 'boles aixecades')}, sense comptar` : t.complet ? 'Tots els forats' : `${t.jugats} de ${r.foratsJugats.length} forats`}</small></div>
        <div className="dada"><span>Respecte al par</span><b>{t.jugats > t.aixecades ? respectePar(t.respecte) : '–'}</b><small>{t.net !== null ? `Net: ${t.net}` : 'Net: falten forats'}</small></div>
        <div className="dada"><span>Punts Stableford</span><b>{t.punts}</b><small>Hàndicap de joc {handicapEnter(jo.handicapJoc)}</small></div>
        <div className="dada"><span>Diferencial</span>{'valor' in d ? <b>{handicap(d.valor).replace('+', '−')}</b> : <b className="buit">No calculat</b>}<small>{'valor' in d ? `Resultat ajustat ${d.ajustat}. Estimació no oficial` : TEXT_MOTIU[d.motiu]}</small></div>
      </div>
      <section className="grup"><h2>Targeta</h2><Targeta r={r} />
        <p className="nota" style={{ margin: '8px 4px 0' }}>Cercle: per sota del par. Quadrat: per sobre. Doble traç: dos cops o més. Tee: <PuntTee color={r.copia.tee.color} />{r.copia.tee.nom}.</p></section>
      <div className="botons grup">
        <button className="boto" disabled={fent} onClick={() => envia(async () => new File([await imatgeTargeta(r)], `${nomFitxer}.png`, { type: 'image/png' }))}><Icona nom="comparteix" mida={20} />Imatge</button>
        <button className="boto suau" disabled={fent} onClick={() => envia(async () => new File([csvRonda(r)], `${nomFitxer}.csv`, { type: 'text/csv' }))}><Icona nom="baixa" mida={20} />CSV</button>
      </div>
      {r.notes && <Grup titol="Notes" farcit>{r.notes}</Grup>}
      {r.cops.length > 0 && <Grup titol="Cops mesurats">{r.cops.map((c) => <Fila key={c.id} titol={dist(c.metres, perfil.unitat)} detall={`Forat ${c.numeroForat} · ${pals.find((p) => p.id === c.palId)?.nom ?? 'Pal esborrat'} · ±${nombre(Math.round(c.precisio))} m`} />)}</Grup>}
      <Grup>
        <Fila icona="llapis" titol="Corregeix la targeta" onClick={() => ves(`/ronda/${r.id}/joc`)} cap />
        <Fila icona="paperera" perill titol="Esborra la ronda" onClick={async () => { if (await pregunta({ titol: 'Esborrar aquesta ronda?', text: 'Desapareixerà de les estadístiques i no es podrà recuperar.', accepta: 'Esborra', perill: true })) { await bd.rondes.delete(r.id); torrada('Ronda esborrada'); ves('/', true); } }} />
      </Grup>
    </Pantalla>
  );
}
