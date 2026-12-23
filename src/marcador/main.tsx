import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaGL, Marker } from 'maplibre-gl';
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Camp, Punt } from '../tipus';
import dades from '../lib/camps-dades';
import { nombre } from '../lib/format';
import { distancia } from '../lib/geo';
import { carregaIdioma, idiomaDesat, td, tr } from '../lib/i18n';
import { Icona } from '../ui/Icona';
import { carregaGL, estil, localMapa } from '../ui/mapes';
import { aplica, aText, escriuDesat, estatForat, fisics, llegeixDesat, marca, metresTargeta, posicionsDe, recompte, seguent, tocat, valida, type Clau, type Marques, type Problema } from './nucli';
import '../estils.css';
import './marcador.css';

const DESAT = 'marcador-camps', TECLA: Record<string, Clau> = { t: 'tee', g: 'centre', e: 'entrada', f: 'fons' };
const nomClau = (k: Clau): string => ({ tee: tr`Tee`, centre: tr`Centre del green`, entrada: tr`Entrada del green`, fons: tr`Fons del green` })[k];
const camps = [...dades].filter((c) => c.estat !== 'tancat').sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
const llegeix = (): Marques => { try { return llegeixDesat(localStorage.getItem(DESAT)); } catch { return {}; } };
const total = (c: Camp, m: Marques) => c.recorreguts.map((r) => recompte(r, m)).reduce((a, b) => ({ fets: a.fets + b.fets, total: a.total + b.total }), { fets: 0, total: 0 });
const baixa = (nom: string, text: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const textProblema = (p: Problema): string => { const m = (x?: number) => `${nombre(Math.round(x ?? 0))} m`; return { falta_tee: tr`falta el tee`, falta_green: tr`falta el green`, lluny_camp: tr`és a ${m(p.metres)} del camp`, massa_llarg: tr`${m(p.metres)} en línia recta i la targeta en diu ${m(p.targeta)}`, massa_curt: tr`només ${m(p.metres)} en línia recta, i la targeta en diu ${m(p.targeta)}`, green_gran: tr`el green faria ${m(p.metres)}`, girats: tr`entrada i fons són al revés` }[p.text]; };

function Marcador() {
  const [m, setM] = useState(llegeix), [campId, setCampId] = useState<string | null>(() => location.hash.slice(1) || null), [recId, setRecId] = useState(''), [numero, setNumero] = useState(1), [clau, setClau] = useState<Clau>('tee'), [q, setQ] = useState(''), [pendents, setPendents] = useState(true), [desat, setDesat] = useState<string | null>(null), [avis, setAvis] = useState(''), [zoom, setZoom] = useState(16), [cursor, setCursor] = useState<Punt | null>(null);
  const camp = camps.find((c) => c.id === campId) ?? null, rec = camp?.recorreguts.find((r) => r.id === recId) ?? camp?.recorreguts[0] ?? null, pos = rec ? posicionsDe(rec, m, numero) : null, passos = useRef<{ m: Marques; numero: number; clau: Clau }[]>([]);
  const caixa = useRef<HTMLDivElement>(null), mapa = useRef<{ map: MapaGL; gl: Awaited<ReturnType<typeof carregaGL>> } | null>(null), [llest, setLlest] = useState(false), ara = useRef({ m, rec, numero, clau }); ara.current = { m, rec, numero, clau };

  // Cada canvi es desa a l'instant en aquest navegador
  const desa = useCallback((n: Marques) => { setM(n); try { localStorage.setItem(DESAT, escriuDesat(n)); setDesat(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })); setAvis(''); } catch { setAvis(tr`No s'ha pogut desar en aquest navegador. Baixa una còpia del progrés.`); } }, []);
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === DESAT) setM(llegeix()); }; addEventListener('storage', f); return () => removeEventListener('storage', f); }, []);
  const canvia = useCallback((k: Clau, p: Punt | null, avanca: boolean) => {
    const a = ara.current; if (!a.rec) return; passos.current = [...passos.current.slice(-199), { m: a.m, numero: a.numero, clau: a.clau }]; const n = marca(a.m, a.rec.id, a.numero, k, p); desa(n);
    if (avanca && (k === 'tee' || k === 'centre')) { const s = seguent(a.rec, n, a.numero); if (s) { setNumero(s.numero); setClau(s.clau); } }
  }, [desa]);
  const desfes = useCallback(() => { const p = passos.current.pop(); if (p) { desa(p.m); setNumero(p.numero); setClau(p.clau); } }, [desa]);
  const vesForat = useCallback((n: number) => { const r = ara.current.rec; if (!r) return; const l = fisics(r).length, x = ((n - 1 + l) % l) + 1; setNumero(x); const p = posicionsDe(r, ara.current.m, x); setClau(!p.tee ? 'tee' : 'centre'); enquadra([p.tee, p.centre]); }, []);
  const enquadra = (l: (Punt | null | undefined)[]) => { const g = mapa.current, b = l.filter((x): x is Punt => !!x); if (!g || !b.length) return; const c = new g.gl.LngLatBounds(); b.forEach((x) => c.extend([x.lng, x.lat])); g.map.fitBounds(c, { padding: 110, maxZoom: 18.5, duration: 350 }); };

  useEffect(() => {
    let mort = false; void carregaGL().then((gl) => {
      if (mort || !caixa.current) return; const map = new gl.Map({ container: caixa.current, style: estil('satellit'), center: [1.8, 41.7], zoom: 7.6, maxZoom: 21, doubleClickZoom: false, locale: localMapa(), attributionControl: { compact: false } });
      map.addControl(new gl.NavigationControl({ visualizePitch: false }), 'top-right'); map.addControl(new gl.ScaleControl({ maxWidth: 160 }), 'bottom-right'); map.dragRotate.disable();
      map.on('click', (e) => canvia(ara.current.clau, { lat: e.lngLat.lat, lng: e.lngLat.lng }, true)); map.on('mousemove', (e) => setCursor({ lat: e.lngLat.lat, lng: e.lngLat.lng })); map.on('zoom', () => setZoom(map.getZoom()));
      map.on('load', () => { map.addSource('linies', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); map.addLayer({ id: 'linies', type: 'line', source: 'linies', paint: { 'line-color': ['case', ['get', 'ara'], '#ffe600', '#ffffff'], 'line-width': ['case', ['get', 'ara'], 3, 1.6], 'line-opacity': ['case', ['get', 'ara'], 1, 0.7] } }); mapa.current = { map, gl }; caixa.current?.setAttribute('data-llest', 'si'); setLlest(true); });
    }); return () => { mort = true; mapa.current?.map.remove(); mapa.current = null; };
  }, []);
  // Camp nou: es comença pel primer forat que falta
  useEffect(() => {
    if (!camp || !llest) return; history.replaceState(null, '', `#${camp.id}`); passos.current = []; const s = rec && seguent(rec, ara.current.m, 1); setNumero(s?.numero ?? 1); setClau(s?.clau ?? 'tee');
    const p = rec ? fisics(rec).flatMap((f) => { const x = posicionsDe(rec, ara.current.m, f.numero); return [x.tee, x.centre]; }).filter(Boolean) : []; if (p.length) enquadra(p); else mapa.current!.map.jumpTo({ center: [camp.lng, camp.lat], zoom: 16 });
  }, [camp?.id, rec?.id, llest]);
  useEffect(() => {
    const g = mapa.current; if (!g || !rec || !llest) return; const ks: Marker[] = [], linies: object[] = [];
    for (const f of fisics(rec)) {
      const p = posicionsDe(rec, m, f.numero), meu = f.numero === numero; if (p.tee && p.centre) linies.push({ type: 'Feature', properties: { ara: meu }, geometry: { type: 'LineString', coordinates: [[p.tee.lng, p.tee.lat], [p.centre.lng, p.centre.lat]] } });
      for (const k of ['entrada', 'fons', 'tee', 'centre'] as Clau[]) { const x = p[k]; if (!x || (!meu && k !== 'tee' && k !== 'centre')) continue; const el = document.createElement('div'); el.className = `mc-marca ${k} ${meu ? '' : 'altre'}`; el.textContent = k === 'tee' || !meu ? String(f.numero) : ''; el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${tr`Forat ${f.numero}`}: ${nomClau(k)}`);
        el.addEventListener('click', (e) => { e.stopPropagation(); if (!meu) { setNumero(f.numero); } setClau(k); }); const mk = new g.gl.Marker({ element: el, draggable: meu }).setLngLat([x.lng, x.lat]).addTo(g.map); mk.on('dragend', () => { const z = mk.getLngLat(); canvia(k, { lat: z.lat, lng: z.lng }, false); }); ks.push(mk); }
    }
    (g.map.getSource('linies') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: linies as never }); return () => ks.forEach((k) => k.remove());
  }, [m, rec, numero, llest, canvia]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,select,textarea')) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); desfes(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const k = TECLA[e.key.toLowerCase()]; if (k) setClau(k); else if (e.key === 'n' || e.key === 'N') vesForat(ara.current.numero + 1); else if (e.key === 'p' || e.key === 'P') vesForat(ara.current.numero - 1); else if (e.key === 'Delete' || e.key === 'Backspace') canvia(ara.current.clau, null, false); else return; e.preventDefault(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [canvia, desfes, vesForat]);

  const net = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), llista = useMemo(() => camps.map((c) => ({ c, t: total(c, m) })).filter(({ c, t }) => net(`${c.nom} ${c.municipi}`).includes(net(q.trim())) && (!pendents || c.id === campId || (t.total > 0 && t.fets < t.total))), [q, pendents, m, campId]);
  const problemes = camp && rec ? valida(camp, rec, m) : [], greus = problemes.filter((p) => p.greu), dub = problemes.filter((p) => !p.greu && !p.text.startsWith('falta')), tocats = camps.filter((c) => tocat(c, m)), f = rec?.forats.find((x) => x.numero === numero), t = f && metresTargeta(f), recta = pos?.tee && pos.centre ? distancia(pos.tee, pos.centre) : null;
  const problemesDe = (c: Camp) => c.recorreguts.flatMap((r) => valida(c, r, m)).some((p) => p.greu);
  const exporta = async (l: Camp[]) => {
    const mals = l.filter(problemesDe); if (mals.length) { setAvis(tr`Hi ha punts mal posats a ${mals.map((c) => c.nom).join(', ')}. Corregeix el que surt en vermell abans d'exportar.`); return; }
    const w = window as unknown as { showDirectoryPicker?: (o: object) => Promise<{ getFileHandle: (n: string, o: object) => Promise<{ createWritable: () => Promise<{ write: (t: string) => Promise<void>; close: () => Promise<void> }> }> }> };
    if (l.length > 1 && w.showDirectoryPicker) { try { const d = await w.showDirectoryPicker({ mode: 'readwrite' }); for (const c of l) { const h = await (await d.getFileHandle(`${c.id}.json`, { create: true })).createWritable(); await h.write(aText(aplica(c, m))); await h.close(); } setAvis(tr`${l.length} fitxers desats a la carpeta.`); } catch (e) { if ((e as Error).name !== 'AbortError') setAvis(tr`No s'ha pogut escriure a la carpeta.`); } return; }
    for (const c of l) { baixa(`${c.id}.json`, aText(aplica(c, m))); await new Promise((ok) => setTimeout(ok, 350)); }
  };
  const obre = async (x: File | undefined) => { if (!x) return; try { const n = llegeixDesat(await x.text()); if (!Object.keys(m).length || confirm(tr`Això substitueix el progrés d'aquest navegador. Continuar?`)) desa(n); } catch { setAvis(tr`Aquest fitxer no és un progrés del marcador.`); } };
  const tot = camps.reduce((a, c) => { const y = total(c, m); return { fets: a.fets + y.fets, total: a.total + y.total }; }, { fets: 0, total: 0 });
  return (
    <>
      <div className="mc-petit"><h1>{tr`Marcador de camps`}</h1><p>{tr`Aquesta eina necessita una pantalla d'ordinador.`}</p></div>
      <div className="mc">
        <aside aria-label={tr`Camps`}>
          <h1>{tr`Marcador de camps`}</h1>
          <input type="search" aria-label={tr`Cerca un camp`} placeholder={tr`Nom o municipi`} value={q} onChange={(e) => setQ(e.target.value)} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 40 }}><input type="checkbox" checked={pendents} onChange={(e) => setPendents(e.target.checked)} />{tr`Només els que tenen forats pendents`}</label>
          <small style={{ color: 'var(--text2)' }}>{tr`En total, ${nombre(tot.fets)} de ${nombre(tot.total)} forats situats.`}</small>
          <ul className="mc-llista">{llista.map(({ c, t: x }) => <li key={c.id}><button aria-current={c.id === campId} onClick={() => { setCampId(c.id); setRecId(''); }}><span className={tocat(c, m) ? 'mc-tocat' : ''}>{c.nom}<small>{c.municipi}</small></span><b>{x.total ? `${x.fets}/${x.total}` : '–'}</b></button></li>)}</ul>
          {!llista.length && <p style={{ color: 'var(--text2)' }}>{tr`Cap camp amb aquesta cerca.`}</p>}
        </aside>
        <main>
          <div className="mc-mapa" ref={caixa} />
          {rec && <div className="mc-mode" role="status">{tr`Forat ${numero}. Prem al mapa per marcar: ${nomClau(clau)}`}</div>}
          <div className="mc-coord">{cursor ? `${cursor.lat.toFixed(6)}, ${cursor.lng.toFixed(6)}` : '–'} · {tr`zoom ${nombre(zoom, 1)}`}</div>
        </main>
        <aside aria-label={tr`Forats`}>
          {!camp ? <p>{tr`Tria un camp de la llista. El progrés es desa sol i pots continuar un altre dia.`}</p> : <>
            <h2>{camp.nom}</h2><p style={{ margin: '0 0 10px', color: 'var(--text2)' }}>{camp.municipi}</p>
            {!rec ? <p>{tr`Aquest camp no té targeta publicada: no hi ha forats per situar.`}</p> : <>
              {camp.recorreguts.length > 1 && <select aria-label={tr`Recorregut`} value={rec.id} onChange={(e) => setRecId(e.target.value)}>{camp.recorreguts.map((r) => { const x = recompte(r, m); return <option key={r.id} value={r.id}>{td(r.nom)} ({x.fets}/{x.total})</option>; })}</select>}
              <div className="mc-forats" role="group" aria-label={tr`Forats`}>{fisics(rec).map((x) => { const e = estatForat(posicionsDe(rec, m, x.numero)); return <button key={x.numero} className={e} aria-current={x.numero === numero} title={{ complet: tr`Complet`, a_mitges: tr`A mitges`, pendent: tr`Pendent` }[e]} onClick={() => vesForat(x.numero)}>{x.numero}{e === 'complet' ? ' ✓' : ''}</button>; })}</div>
              {rec.dobleVolta && <p style={{ fontSize: '.88rem', color: 'var(--text2)' }}>{tr`Camp de 9 forats a doble volta: el que marquis val per a les dues.`}</p>}
              <p style={{ margin: '4px 0 10px' }}><b>{tr`Forat ${numero}, par ${f?.par ?? '–'}`}</b><br />{t ? tr`Targeta: de ${t[0]} a ${t[1]} m` : tr`Sense metres a la targeta`}{recta !== null && <> · {tr`marcat: ${nombre(Math.round(recta))} m en línia recta`}</>}</p>
              {(['tee', 'centre', 'entrada', 'fons'] as Clau[]).map((k) => <div key={k} className={`mc-punt ${clau === k ? 'triat' : ''}`}><button aria-pressed={clau === k} onClick={() => setClau(k)}><kbd>{Object.keys(TECLA).find((x) => TECLA[x] === k)!.toUpperCase()}</kbd> {nomClau(k)}{k === 'entrada' || k === 'fons' ? ` (${tr`opcional`})` : ''}<small>{pos?.[k] ? `${pos[k].lat.toFixed(6)}, ${pos[k].lng.toFixed(6)}` : tr`Sense marcar`}</small></button>{pos?.[k] && <button className="rodo" aria-label={tr`Esborra ${nomClau(k)}`} onClick={() => { setClau(k); canvia(k, null, false); }}><Icona nom="paperera" mida={18} /></button>}</div>)}
              <p style={{ fontSize: '.86rem', color: 'var(--text2)' }}><kbd>N</kbd> {tr`següent`} · <kbd>P</kbd> {tr`anterior`} · <kbd>{tr`Supr`}</kbd> {tr`esborra`} · <kbd>Ctrl Z</kbd> {tr`desfés`}. {tr`Arrossega un punt per moure'l.`}</p>
              {(greus.length > 0 || dub.length > 0) && <ul className="mc-problemes">{[...greus, ...dub].map((p) => <li key={`${p.forat}${p.text}`} className={p.greu ? 'greu' : ''}><button onClick={() => vesForat(p.forat)}>{tr`Forat ${p.forat}`}: {textProblema(p)}</button></li>)}</ul>}
              {!problemes.length && <p role="status" style={{ color: 'var(--accent)', fontWeight: 600 }}>{tr`Tots els forats tenen tee i green.`}</p>}
            </>}
            <div className="apila"><button className="boto" disabled={!tocat(camp, m)} onClick={() => void exporta([camp])}>{tr`Exporta ${camp.id}.json`}</button></div>
          </>}
          <div className="apila">
            <button className="boto suau" disabled={!tocats.length} onClick={() => void exporta(tocats)}>{tr`Exporta tots els modificats (${tocats.length})`}</button>
            <button className="boto suau" onClick={() => baixa('progres-marcador.json', escriuDesat(m))}>{tr`Baixa una còpia del progrés`}</button>
            <label className="boto suau" style={{ cursor: 'pointer' }}>{tr`Recupera una còpia`}<input type="file" accept=".json,application/json" className="nomes-lector" onChange={(e) => { void obre(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
          <p role="status" style={{ fontSize: '.88rem', color: avis ? 'var(--sobre)' : 'var(--text2)' }}>{avis || (desat ? tr`Desat sol a les ${desat}` : Object.keys(m).length ? tr`Progrés recuperat d'aquest navegador` : tr`Encara no has marcat res`)}</p>
        </aside>
      </div>
    </>
  );
}
await carregaIdioma(idiomaDesat(), false).catch(() => {});
const fosc = matchMedia('(prefers-color-scheme: dark)').matches; document.documentElement.dataset.tema = fosc ? 'fosc' : 'clar';
createRoot(document.getElementById('arrel')!).render(<StrictMode><Marcador /></StrictMode>);
