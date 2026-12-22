import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import type { Pal, Perfil, Posicions, Punt, Ronda } from '../tipus';
import { bd, nomPal } from '../lib/bd';
import { contornEllipse, dadesPal, layups, obstaclesDavant } from '../lib/cops';
import { dist, nombre } from '../lib/format';
import { distancia } from '../lib/geo';
import { tr } from '../lib/i18n';
import { Carregant, Fila, FilaTria, Grup } from './components';

const MapaForat = lazy(() => import('./MapaForat'));
const CAP: Pal[] = [], RES: Ronda[] = [];

/** Mesura lliure sobre l'ortofoto: un o dos punts, obstacles, layups i, si n'hi ha, la dispersió d'un pal. */
export function Mesurador({ pos, centreCamp, jo, perfil, alt, competicio, onObjectiu, extra, campId }: { campId?: string; pos: Posicions; centreCamp: Punt; jo: (Punt & { precisio: number }) | null; perfil: Perfil; alt?: string; competicio?: boolean; onObjectiu?: (p: Punt | null) => void; extra?: ReactNode }) {
  const [punts, setPunts] = useState<Punt[]>([]);
  const [ambLay, setAmbLay] = useState(false);
  const [palId, setPalId] = useState('');
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray()) ?? CAP;
  const rondes = useLiveQuery(() => bd.rondes.toArray()) ?? RES;
  const canvia = (p: Punt[]) => { setPunts(p); onObjectiu?.(p[0] ?? null); };
  const des = jo ?? pos.tee, green = pos.centre, u = perfil.unitat;
  const d = (a?: Punt | null, b?: Punt | null) => (a && b ? dist(distancia(a, b), u) : '–');
  const candidats = useMemo(() => pals.filter((p) => p.actiu && p.tipus !== 'putter').map((p) => ({ p, e: dadesPal(rondes, p).ellipse })).filter((x) => x.e), [pals, rondes]);
  const triat = candidats.find((x) => x.p.id === palId);
  const cap = punts[0] ?? green;
  const contorn = useMemo(() => (triat?.e && des && cap ? contornEllipse(triat.e, des, cap) : null), [triat, des?.lat, des?.lng, cap?.lat, cap?.lng]);
  const lay = des && green ? layups(des, green) : [];
  const etiquetes = useMemo(() => {
    const o: { punt: Punt; text: string }[] = [], c = [des, ...punts, green].filter((q): q is Punt => !!q);
    if (punts.length) for (let i = 1; i < c.length; i++) o.push({ punt: { lat: (c[i - 1]!.lat + c[i]!.lat) / 2, lng: (c[i - 1]!.lng + c[i]!.lng) / 2 }, text: dist(distancia(c[i - 1]!, c[i]!), u) });
    if (ambLay) for (const l of lay) o.push({ punt: l.punt, text: tr`${dist(l.metres, u)}, en queden ${nombre(Math.round(l.queden))}` });
    return o;
  }, [punts, ambLay, des?.lat, des?.lng, green, u]);
  const obs = des ? obstaclesDavant(des, pos) : [];
  return (
    <>
      <Suspense fallback={<Carregant text={tr`Carregant l'ortofoto…`} />}>
        <MapaForat campId={campId} posicions={pos} centreCamp={centreCamp} jo={jo} mesures={punts} etiquetes={etiquetes} ellipse={contorn} alt={alt}
          onToc={(p) => canvia(punts.length >= 2 ? [punts[0]!, p] : [...punts, p])} onMou={(i, p) => canvia(punts.map((q, k) => (k === i ? p : q)))} />
      </Suspense>
      {extra}
      <div className={`parell ${punts.length > 1 ? 'tres' : ''}`} aria-live="polite" style={{ margin: '12px 0' }}>
        <div className="dada"><span>{jo ? tr`D'on ets al punt` : tr`Del tee al punt`}</span><b className={punts[0] && des ? '' : 'buit'}>{d(des, punts[0])}</b></div>
        {punts.length > 1 && <div className="dada"><span>{tr`Entre els dos punts`}</span><b>{d(punts[0], punts[1])}</b></div>}
        <div className="dada"><span>{tr`Del punt al green`}</span><b className={punts[0] && green ? '' : 'buit'}>{d(punts.at(-1), green)}</b></div>
      </div>
      <div className="botons" style={{ marginBottom: 14 }}>
        <button className="boto petit suau" disabled={!punts.length} onClick={() => canvia([])}>{tr`Esborra els punts`}</button>
        {lay.length > 0 && <button className="boto petit suau" aria-pressed={ambLay} onClick={() => setAmbLay(!ambLay)}>{ambLay ? tr`Amaga els layups` : tr`Mostra els layups`}</button>}
      </div>
      <p className="nota" style={{ margin: '0 4px 16px' }}>{!punts.length ? tr`Toca el mapa per posar un punt i torna-hi per posar-ne un altre. Els pots arrossegar.` : tr`Arrossega els punts per afinar.`} {jo ? tr`La teva posició té una precisió de ±${nombre(Math.round(jo.precisio))} m.` : ''} {tr`Són distàncies en línia recta sobre l'ortofoto, no una mesura làser.`}</p>
      {ambLay && lay.length > 0 && <Grup titol={tr`Layups`} peu={tr`Sobre la línia recta al green. Si el forat gira, posa tu el punt al mapa.`}>{lay.map((l) => <Fila key={l.queden} titol={tr`Per deixar-ne ${dist(l.queden, u)}`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{dist(l.metres, u)}</b>} />)}</Grup>}
      {obs.length > 0 && <Grup titol={tr`Obstacles`} peu={tr`Fins al centre de cada obstacle. Per passar-lo cal més distància.`}>{obs.map((o, i) => <Fila key={i} icona={o.tipus === 'aigua' ? 'gota' : 'bola'} titol={o.tipus === 'aigua' ? tr`Aigua` : tr`Búnquer`} detall={tr`Al green li queden ${dist(o.queden, u)}`} valor={<span className="xifra">{dist(o.metres, u)}</span>} />)}</Grup>}
      {!competicio && candidats.length > 0 && des && <Grup titol={tr`La meva dispersió`} peu={triat?.e ? tr`L'el·lipse recull uns 3 de cada 4 cops, calculada amb ${triat.e.cops} cops mesurats. Apunta al punt 1 o, si no n'hi ha, al green.` : tr`Tria un pal per veure on solen caure els teus cops.`}>
        <FilaTria titol={tr`Pal`} valor={palId} onCanvi={setPalId} opcions={[{ v: '', t: tr`Cap` }, ...candidats.map(({ p }) => ({ v: p.id, t: nomPal(p) }))]} />
      </Grup>}
    </>
  );
}
