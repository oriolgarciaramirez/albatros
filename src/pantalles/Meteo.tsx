import { useEffect, useState } from 'react';
import type { Camp, Perfil, Recorregut } from '../tipus';
import { rumb, ventRelatiu } from '../lib/geo';
import { avuiISO, data, dataHora, fins1, nombre, nomDia } from '../lib/format';
import { codiTemps, obtePrevisio, puntCardinal, resumJoc, type Previsio } from '../lib/meteo';
import { Avis, Fila, FilaTria, Grup, Segment } from '../ui/components';
import { Icona } from '../ui/Icona';
import { tr } from '../lib/i18n';

export const Fletxa = ({ graus, mida = 18 }: { graus: number; mida?: number }) => (
  <svg className="fletxa" width={mida} height={mida} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${graus + 180}deg)` }} aria-hidden="true"><path d="M12 20V4M6 10l6-6 6 6" /></svg>
);

export function MeteoCamp({ camp, recorregut, perfil }: { camp: Camp; recorregut: Recorregut | undefined; perfil: Perfil }) {
  const [e, setE] = useState<{ previsio: Previsio; deCau: boolean } | 'error' | null>(null);
  const [n, setN] = useState(0);
  const [dia, setDia] = useState(0);
  const [hora, setHora] = useState<string>('');
  const [durada, setDurada] = useState<'4' | '5'>('4');
  useEffect(() => { let mort = false; setE(null); obtePrevisio(camp, n > 0).then((x) => !mort && setE(x), () => !mort && setE('error')); return () => { mort = true; }; }, [camp.id, n]);
  if (e === null) return <Grup titol={tr`Temps per jugar`}><Fila icona="rellotge" titol={tr`Consultant el temps…`} /></Grup>;
  if (e === 'error') return <Grup titol={tr`Temps per jugar`}><Fila icona="nuvol" titol={tr`Sense previsió`} detall={tr`No hi ha connexió ni cap previsió desada d'aquest camp.`} valor={tr`Reintenta`} onClick={() => setN(n + 1)} /></Grup>;
  const p = e.previsio;
  const dies = p.dies.filter((d) => d.data >= avuiISO());
  if (!dies.length) return <Grup titol={tr`Temps per jugar`}><Fila icona="nuvol" titol={tr`La previsió desada ja ha caducat`} valor={tr`Reintenta`} onClick={() => setN(n + 1)} /></Grup>;
  const d = dies[Math.min(dia, dies.length - 1)]!;
  const ara = new Date();
  const hSortida = Number(d.sortida.slice(11, 13)), hPosta = Number(d.posta.slice(11, 13));
  const min = d.data === avuiISO() ? Math.max(hSortida, ara.getHours()) : hSortida;
  const hores = Array.from({ length: Math.max(0, hPosta - min + 1) }, (_, i) => String(min + i).padStart(2, '0'));
  const h = hores.includes(hora) ? hora : hores.includes('10') ? '10' : hores[0];
  const r = h ? resumJoc(p, `${d.data}T${h}:00`, Number(durada)) : null;
  const fs = r && recorregut && !perfil.competicio ? recorregut.forats.filter((f) => f.posicions?.tee && f.posicions.centre).map((f, _, l) => {
    // Cada forat amb l'hora aproximada a què s'hi arriba
    const k = r.hores[Math.min(r.hores.length - 1, Math.floor(((f.numero - 1) / Math.max(l.length, recorregut.forats.length)) * r.hores.length))]!;
    return { n: f.numero, v: k, rel: ventRelatiu(k.direccio, rumb(f.posicions!.tee!, f.posicions!.centre!)) };
  }) : [];
  return (
    <Grup titol={tr`Temps per jugar`} peu={<>{e.deCau ? <b>{tr`Sense connexió. Previsió desada el ${dataHora(p.obtinguda)}.`}</b> : tr`Actualitzat el ${dataHora(p.obtinguda)}.`} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, CC BY 4.0.</>}>
      <FilaTria titol={tr`Dia`} valor={String(Math.min(dia, dies.length - 1))} onCanvi={(v) => setDia(Number(v))} opcions={dies.map((x, i) => ({ v: String(i), t: `${i === 0 && x.data === avuiISO() ? tr`Avui` : nomDia(x.data)[0]!.toUpperCase() + nomDia(x.data).slice(1)}, ${data(x.data)}` }))} />
      {hores.length > 0 && <FilaTria titol={tr`Sortida`} valor={h!} onCanvi={setHora} opcions={hores.map((x) => ({ v: x, t: `${x}:00` }))} />}
      <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Durada de la ronda`} opcions={[{ v: '4', t: tr`4 hores` }, { v: '5', t: tr`5 hores` }]} valor={durada} onCanvi={setDurada} /></span></div>
      {r ? (
        <div style={{ padding: '4px 16px 14px' }}>
          {r.avisos.map((a) => <Avis key={a}>{a}</Avis>)}
          <p style={{ fontWeight: 600 }}>{tr`De ${nombre(r.tempMin)}° a ${nombre(r.tempMax)}°.`} {tr`Vent ${puntCardinal(r.direccio)} de ${nombre(r.ventMitja)} km/h, ratxes de ${nombre(r.ratxaMax)}.`}</p>
          <p className="nota">{r.pluja >= 0.1 ? tr`Pluja prevista: ${fins1(r.pluja)} mm.` : tr`Sense pluja prevista.`} {r.probMax !== null && tr`Probabilitat màxima del ${r.probMax} %.`} {tr`Sol de ${d.sortida.slice(11, 16)} a ${d.posta.slice(11, 16)}.`}</p>
          <div className="hores">
            {r.hores.map((x) => (
              <div className="hora-m" key={x.hora}>
                <span>{x.hora.slice(11, 16)}</span>
                <span role="img" aria-label={codiTemps(x.codi).text}><Icona nom={codiTemps(x.codi).icona} mida={26} /></span>
                <b>{nombre(x.temp)}°</b>
                <small>{x.probPluja ?? '–'} %<br />{fins1(x.pluja)} mm</small>
                <small><Fletxa graus={x.direccio} /><br />{nombre(x.vent)}<br />{tr`rx. ${nombre(x.ratxa)}`}</small>
              </div>
            ))}
          </div>
        </div>
      ) : <div className="fila">{hores.length ? tr`La previsió no arriba fins al final de la ronda. Tria una hora més d'hora.` : tr`Avui ja no queda llum per sortir. Tria un altre dia.`}</div>}
      {fs.length > 0 && (
        <details>
          <summary className="fila"><span className="fila-icona"><Icona nom="vent" /></span><span className="fila-cos"><b>{tr`Vent forat a forat`}</b><small>{tr`Segons l'orientació de tee a green`}</small></span><span className="cap"><Icona nom="cap" mida={16} /></span></summary>
          <table className="tauleta"><thead><tr><th>{tr`Forat`}</th><th>{tr`Vent`}</th><th>{tr`km/h`}</th></tr></thead><tbody>
            {fs.map((f) => <tr key={f.n}><td>{f.n}</td><td>{f.rel.tipus === 'lateral' ? (f.rel.costat === 'dreta' ? tr`Lateral, per la dreta` : tr`Lateral, per l'esquerra`) : f.rel.tipus === 'a favor' ? tr`A favor` : tr`En contra`}</td><td>{nombre(f.v.vent)}</td></tr>)}
          </tbody></table>
        </details>
      )}
    </Grup>
  );
}
