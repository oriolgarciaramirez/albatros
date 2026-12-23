import { useMemo, useState, type ReactNode } from 'react';
import type { Cop, Perfil, Posicions, Punt } from '../tipus';
import { tr } from '../lib/i18n';
import { Avis, Fila, Grup, Segment } from './components';
import { Icona } from './Icona';
import { Mesurador } from './Mesurador';
import { Green, PerfilForat, useRelleu, Vista3D } from './Relleu';

type Vista = 'mapa' | 'perfil' | '3d' | 'green';
/** Mapa per mesurar, perfil, vista 3D i green d'un forat. En competició només queda el mapa. */
export function VistesForat({ campId, clau, titol, par, pos, centreCamp, jo, perfil, competicio = false, onObjectiu, extra, cops }: { campId: string; clau: string; titol: string; par: number; pos: Posicions; centreCamp: Punt; jo: (Punt & { precisio: number }) | null; perfil: Perfil; competicio?: boolean; onObjectiu?: (p: Punt | null) => void; extra?: ReactNode; cops?: Cop[] }) {
  const [v, setV] = useState<Vista>('mapa'), [mig, setMig] = useState<Punt | null>(null), [vola, setVola] = useState(false);
  const { relleu, contorns } = useRelleu(competicio ? null : campId);
  const des = jo ?? pos.tee;
  const linia = useMemo(() => [des, mig, pos.centre].filter((p): p is Punt => !!p), [des?.lat, des?.lng, mig, pos.centre]);
  const actual = competicio ? 'mapa' : v;
  const sense = relleu === null ? <Grup><Fila icona="info" titol={tr`Relleu no disponible`} detall={navigator.onLine ? tr`No tenim les alçades d'aquest camp.` : tr`Obre el camp un cop amb connexió i després el tindràs sempre.`} /></Grup> : null;
  return (
    <>
      {!competicio && <Segment bloc etiqueta={tr`Vista del forat`} valor={v} onCanvi={(x) => { setVola(false); setV(x); }} opcions={[{ v: 'mapa', t: tr`Mapa` }, { v: 'perfil', t: tr`Perfil` }, { v: '3d', t: tr`3D` }, { v: 'green', t: tr`Green` }]} />}
      {actual === 'mapa' && !competicio && relleu && pos.tee && pos.centre && <button className="boto suau" style={{ marginBottom: 12 }} onClick={() => { setVola(true); setV('3d'); }}><Icona nom="reprodueix" mida={18} />{tr`Sobrevola el forat`}</button>}
      {competicio && <Avis to="info">{tr`Mode competició: el relleu, el vol i les caigudes del green estan amagats.`}</Avis>}
      <div hidden={actual !== 'mapa'}><Mesurador campId={campId} pos={pos} centreCamp={centreCamp} jo={jo} perfil={perfil} competicio={competicio} onObjectiu={(p) => { setMig(p); onObjectiu?.(p); }} extra={extra} /></div>
      {actual === 'perfil' && (relleu ? linia.length > 1 ? <PerfilForat r={relleu} linia={linia} pos={pos} perfil={perfil} /> : <Grup><Fila icona="info" titol={tr`Falta la posició del green`} detall={tr`Marca'l al mapa i veuràs el perfil.`} /></Grup> : sense)}
      {actual === '3d' && (relleu ? pos.tee && pos.centre ? <Vista3D key={clau} campId={campId} relleu={relleu} contorns={contorns} pos={pos} par={par} perfil={perfil} titol={titol} vola={vola} cops={cops} des={jo ?? undefined} /> : <Grup><Fila icona="info" titol={tr`Falten el tee i el green`} detall={tr`Marca'ls al mapa i podràs sobrevolar el forat.`} /></Grup> : sense)}
      {actual === 'green' && pos.centre && (relleu ? <Green relleu={relleu} contorns={contorns} clau={clau} centre={pos.centre} des={des} /> : sense)}
    </>
  );
}
