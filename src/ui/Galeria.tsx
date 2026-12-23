import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import type { Camp } from '../tipus';
import { bd } from '../lib/bd';
import { nouId } from '../lib/format';
import { fotosClub, redueixFoto, urlFoto } from '../lib/fotos';
import { td, tr } from '../lib/i18n';
import { Full, useAvisos } from './components';
import { Icona } from './Icona';
import { Ortofoto } from './Ortofoto';

type Vista = { src: string; peu: string; credit?: { autor: string; llicencia: string; urlLlicencia: string; font: string }; propia?: string };
/** Les fotos del club primer, després les de l'usuari i al final el camp vist des de l'aire. Es passen amb el dit. */
export function Galeria({ camp }: { camp: Camp }) {
  const propies = useLiveQuery(() => bd.fotosCamp.where('campId').equals(camp.id).toArray(), [camp.id]), tira = useRef<HTMLDivElement>(null), fitxer = useRef<HTMLInputElement>(null);
  const [n, setN] = useState(0), [gran, setGran] = useState<Vista | null>(null), [desant, setDesant] = useState(false), { pregunta, torrada } = useAvisos();
  const l: Vista[] = [...fotosClub(camp.id).map((f) => ({ src: urlFoto(f), peu: td(f.peu), credit: f })), ...[...(propies ?? [])].sort((a, b) => b.quan.localeCompare(a.quan)).map((f) => ({ src: f.dades, peu: tr`Foto teva`, propia: f.id }))];
  const total = l.length + 1, ves = (i: number) => { const t = tira.current; if (t) t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' }); };
  const afegeix = async (fs: FileList | null) => {
    if (!fs?.length) return; setDesant(true);
    try { for (const f of [...fs].slice(0, 12)) await bd.fotosCamp.add({ id: nouId(), campId: camp.id, dades: await redueixFoto(f), quan: new Date().toISOString() }); setTimeout(() => ves(fotosClub(camp.id).length), 120); }
    catch (e) { torrada((e as Error).name === 'QuotaExceededError' ? tr`No queda espai al telèfon.` : tr`Aquesta foto no es pot llegir. Prova'n una altra.`); }
    setDesant(false); if (fitxer.current) fitxer.current.value = '';
  };
  const esborra = async (id: string) => { if (await pregunta({ titol: tr`Esborrar aquesta foto?`, accepta: tr`Esborra`, perill: true })) { await bd.fotosCamp.delete(id); setGran(null); } };
  return (
    <section className="galeria" aria-label={tr`Fotos de ${camp.nom}`}>
      <div className="galeria-tira" ref={tira} tabIndex={0} onScroll={(e) => setN(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {l.map((f, i) => <figure key={f.propia ?? f.src}><button type="button" onClick={() => setGran(f)} aria-label={tr`Amplia la foto: ${f.peu}`}><img src={f.src} alt={f.peu} loading={i ? 'lazy' : 'eager'} decoding="async" /></button><figcaption><b>{f.peu}</b>{f.credit && <small>{f.credit.autor} · {f.credit.llicencia}</small>}</figcaption></figure>)}
        <div className="galeria-aire"><Ortofoto camp={camp} /></div>
      </div>
      {total > 1 && <div className="galeria-punts" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i === n ? 'ara' : ''} />)}</div>}
      <button type="button" className="rodo galeria-mes" disabled={desant} onClick={() => fitxer.current?.click()} aria-label={tr`Afegeix una foto teva`}><Icona nom="camera" mida={20} /></button>
      <input ref={fitxer} type="file" accept="image/*" multiple hidden onChange={(e) => void afegeix(e.target.files)} />
      {!fotosClub(camp.id).length && !propies?.length && <p className="nota">{tr`Encara no hi ha cap foto lliure d'aquest club. Prem la càmera per posar-n'hi de teves: es queden en aquest telèfon.`}</p>}
      {gran && <Full titol={gran.peu} tanca={() => setGran(null)} alt accio={gran.propia ? <button className="rodo" onClick={() => void esborra(gran.propia!)} aria-label={tr`Esborra la foto`}><Icona nom="paperera" mida={20} /></button> : undefined}>
        <img className="galeria-gran" src={gran.src} alt={gran.peu} />
        {gran.credit && <p className="nota">{tr`Foto`}: <a href={gran.credit.font} target="_blank" rel="noreferrer">{gran.credit.autor}</a>, <a href={gran.credit.urlLlicencia} target="_blank" rel="noreferrer">{gran.credit.llicencia}</a>. {tr`Reduïda de mida.`}</p>}
      </Full>}
    </section>
  );
}
