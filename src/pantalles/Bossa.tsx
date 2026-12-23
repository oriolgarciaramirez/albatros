import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Material, Pal, Perfil, TipusPal } from '../tipus';
import { bd, nomGrupPals, nomPal, nomTipusPal, TIPUS_PAL, xapaPal } from '../lib/bd';
import { dadesPal, type DadesPal } from '../lib/cops';
import { MIN_COPS_MITJANA } from '../lib/estadistiques';
import { Descartats, Escala, Nuvol } from '../ui/Distancies';
import { aMetres, converteix, dist, llegeixNombre, nombre, nouId, plural } from '../lib/format';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaText, FilaTria, Full, Grup, Pantalla, Pas, useAvisos } from '../ui/components';
import { BossaVista } from '../ui/BossaVista';
import { CercaMaterial, CercaPal, useCataleg } from '../ui/Cataleg';
import { Mostres } from '../ui/Mostres';
import { loftDe, troba, type ModelPal } from '../lib/cataleg';
import { COLORS_PAL } from '../lib/colorsPal';
import { Icona } from '../ui/Icona';
import { tr } from '../lib/i18n';

const MAX = 14;
const cat = (c: Material['categoria']): string => ({ boles: tr`Boles`, guants: tr`Guants`, accessoris: tr`Accessoris` })[c];
const CATS = ['boles', 'guants', 'accessoris'] as const;
export function Bossa({ perfil }: { perfil: Perfil }) {
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray());
  const material = useLiveQuery(() => bd.material.toArray());
  const rondes = useLiveQuery(() => bd.rondes.toArray());
  const [obert, setObert] = useState<{ pal: Pal | null; tipus?: TipusPal } | null>(null);
  const [mat, setMat] = useState<Material | 'nou' | null>(null);
  if (!pals || !material || !rondes) return <Pantalla titol={tr`Bossa`}><Carregant /></Pantalla>;
  const actius = pals.filter((p) => p.actiu), fora = pals.filter((p) => !p.actiu);
  const dades = new Map(pals.map((p) => [p.id, dadesPal(rondes, p)])), metresDe = (p: Pal) => dades.get(p.id)!.tipica ?? p.distanciaDeclarada, maxim = Math.max(1, ...actius.map((p) => metresDe(p) ?? 0));
  /** Dins de cada grup, del més llarg al més curt: primer pel loft o la distància, i si no se saben, per l'ordre de la bossa */
  const grups = TIPUS_PAL.map((t) => ({ t, l: actius.filter((p) => p.tipus === t).sort((a, b) => (a.loft !== null && b.loft !== null ? a.loft - b.loft : (metresDe(b) ?? 0) && (metresDe(a) ?? 0) ? metresDe(b)! - metresDe(a)! : 0) || a.ordre - b.ordre) }));
  const fila = (p: Pal) => {
    const e = dades.get(p.id)!, m = metresDe(p), detall = [[p.marca, p.model].filter(Boolean).join(' '), p.loft !== null && `${nombre(p.loft, Number.isInteger(p.loft) ? 0 : 1)}°`, [p.vara, p.flexibilitat].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    return (
      <button key={p.id} type="button" className="pal" onClick={() => setObert({ pal: p })}>
        <span className={`xapa-pal ${p.tipus}`} aria-hidden="true">{xapaPal(p)}</span>
        <span className="pal-cos"><b>{nomPal(p)}</b>{detall && <small>{detall}</small>}{m !== null && p.tipus !== 'putter' && p.actiu && <i className={e.tipica === null ? 'declarada' : ''} style={{ width: `${(m / maxim) * 100}%` }} />}</span>
        {p.tipus !== 'putter' && <span className="pal-metres">{m !== null ? <><b className="xifra">{dist(m, perfil.unitat)}</b><small>{e.tipica !== null ? `±${dist(e.dispersio!, perfil.unitat)}` : tr`declarada`}</small></> : <small>{e.bons ? tr`${e.bons} de ${MIN_COPS_MITJANA} cops` : tr`sense mesurar`}</small>}</span>}
        <Icona nom="cap" mida={18} />
      </button>);
  };
  return (
    <Pantalla titol={tr`Bossa`} accions={<button className="rodo" onClick={() => setObert({ pal: null })} aria-label={tr`Afegeix un pal`}><Icona nom="mes" /></button>}>
      {actius.length > MAX && <Avis>{tr`Tens ${actius.length} pals actius. Les Regles de Golf en permeten ${MAX} com a màxim: treu-ne ${actius.length - MAX}.`}</Avis>}
      <BossaVista pals={pals} rondes={rondes} perfil={perfil} edita={(p) => setObert({ pal: p })} />
      <div className="pals-cap"><h2>{tr`Els meus pals`}</h2><span className={actius.length > MAX ? 'massa' : ''}>{tr`${actius.length} de ${MAX}`}</span></div>
      {!actius.length && <Grup><Estat icona="bossa" titol={tr`La bossa és buida`}><button className="boto petit" onClick={() => setObert({ pal: null })}>{tr`Afegeix un pal`}</button></Estat></Grup>}
      {actius.length > 0 && grups.map(({ t, l }) => (
        <section key={t} className="grup-pals" aria-label={nomGrupPals(t)}>
          <header><h3>{nomGrupPals(t)}</h3>{l.length > 1 && <span>{l.length}</span>}<button type="button" onClick={() => setObert({ pal: null, tipus: t })} aria-label={tr`Afegeix a ${nomGrupPals(t)}`}><Icona nom="mes" mida={18} /></button></header>
          {l.length > 0 && <div className="carta">{l.map(fila)}</div>}
        </section>))}
      {actius.length > 0 && <p className="nota pals-nota">{tr`La distància és la típica (la mediana) dels teus cops mesurats, a partir de ${MIN_COPS_MITJANA} cops bons.`}</p>}
      {fora.length > 0 && <section className="grup-pals"><header><h3>{tr`Fora de la bossa`}</h3><span>{fora.length}</span></header><div className="carta">{fora.map(fila)}</div></section>}
      {actius.length > 1 && <Escala pals={pals} rondes={rondes} perfil={perfil} />}
      <Grup titol={tr`Boles, guants i accessoris`}>
        {material.sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nom.localeCompare(b.nom)).map((m) => <Fila key={m.id} titol={m.nom} detall={cat(m.categoria)} valor={<span className="xifra">{m.quantitat}</span>} onClick={() => setMat(m)} cap />)}
        <Fila icona="mes" titol={tr`Afegeix material`} onClick={() => setMat('nou')} />
      </Grup>
      {obert && <EditaPal pal={obert.pal} tipus={obert.tipus} perfil={perfil} ordre={pals.length ? Math.max(...pals.map((p) => p.ordre)) + 1 : 0} e={obert.pal && dadesPal(rondes, obert.pal)} actius={actius.length} tanca={() => setObert(null)} />}
      {mat && <EditaMaterial m={mat === 'nou' ? null : mat} tanca={() => setMat(null)} />}
    </Pantalla>
  );
}

function EditaPal({ pal, tipus, perfil, ordre, e, actius, tanca }: { pal: Pal | null; tipus?: TipusPal; perfil: Perfil; ordre: number; e: DadesPal | null; actius: number; tanca: () => void }) {
  const n = (x: number | null, d = 1) => (x === null ? '' : String(Math.round(x * 10 ** d) / 10 ** d).replace('.', ','));
  const [v, setV] = useState({ tipus: pal?.tipus ?? tipus ?? ('ferro' as TipusPal), nom: pal?.nom ?? '', marca: pal?.marca ?? '', model: pal?.model ?? '', loft: n(pal?.loft ?? null), vara: pal?.vara ?? '', flexibilitat: pal?.flexibilitat ?? '', any: n(pal?.any ?? null, 0), dist: pal?.distanciaDeclarada == null ? '' : n(converteix(pal.distanciaDeclarada, perfil.unitat), 0), actiu: pal?.actiu ?? actius < MAX, notes: pal?.notes ?? '', colors: pal?.colors ?? {} });
  const [cercant, setCercant] = useState(false), [pinta, setPinta] = useState(false), cat0 = useCataleg(), cat1 = cat0 === 'error' ? null : cat0, model = troba(cat1, v);
  // Omple només el que el catàleg sap. El que ja hi havia escrit i no surt al catàleg es queda
  const omple = (m: ModelPal) => { const l = loftDe(m, v.nom || nomTipusPal(v.tipus)); setV({ ...v, tipus: m.tipus, marca: m.marca, model: m.nom, any: m.any ? String(m.any) : v.marca === m.marca && v.model === m.nom ? v.any : '', loft: l === null ? v.loft : n(l) }); setCercant(false); };
  const lofts = Array.isArray(model?.lofts) ? model.lofts : [], propi = model ? loftDe(model, v.nom) : null;
  const c = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const { pregunta, torrada } = useAvisos();
  const loft = llegeixNombre(v.loft), any = llegeixNombre(v.any), d = llegeixNombre(v.dist);
  const eLoft = loft !== null && !(loft >= 0 && loft <= 80), eAny = any !== null && !(any >= 1950 && any <= new Date().getFullYear() + 1), eD = d !== null && !(d > 0 && d <= 400);
  const desa = async () => {
    const p: Pal = { id: pal?.id ?? nouId(), ordre: pal?.ordre ?? ordre, tipus: v.tipus, nom: v.nom.trim() || nomTipusPal(v.tipus), marca: v.marca.trim(), model: v.model.trim(), loft, vara: v.vara.trim(), flexibilitat: v.flexibilitat, any, distanciaDeclarada: d === null ? null : aMetres(d, perfil.unitat), actiu: v.actiu, notes: v.notes.trim(), ...(Object.keys(v.colors).length ? { colors: v.colors } : {}) };
    await bd.pals.put(p);
    tanca();
    if (p.actiu && !pal?.actiu && actius >= MAX) torrada(tr`Tens més de ${MAX} pals actius`);
  };
  return (
    <Full titol={pal ? nomPal(pal) : tr`Pal nou`} tanca={tanca} alt accio={<button className="rodo" style={{ background: 'var(--accent-fons)', color: 'var(--sobre-accent)' }} disabled={eLoft || eAny || eD} onClick={desa}>{tr`Desa`}</button>}>
      {e && pal && pal.tipus !== 'putter' && (
        <div className="parell tres" style={{ marginBottom: 20 }}>
          <div className="dada"><span>{tr`Típica`}</span><b className={e.tipica === null ? 'buit' : ''}>{e.tipica === null ? '–' : dist(e.tipica, perfil.unitat)}</b><small>{plural(e.bons, tr`cop`, tr`cops`)}</small></div>
          <div className="dada"><span>{tr`Màxima`}</span><b className={e.max === null ? 'buit' : ''}>{e.max === null ? '–' : dist(e.max, perfil.unitat)}</b></div>
          <div className="dada"><span>{tr`Dispersió`}</span><b className={e.dispersio === null ? 'buit' : ''}>{e.dispersio === null ? '–' : `±${dist(e.dispersio, perfil.unitat)}`}</b></div>
        </div>
      )}
      {e && e.bons > 0 && e.tipica === null && <p className="nota" style={{ margin: '-10px 4px 16px' }}>{tr`Falten ${plural(MIN_COPS_MITJANA - e.bons, tr`cop`, tr`cops`)} per mostrar la distància típica.`}</p>}
      {e && pal && pal.tipus !== 'putter' && <><Nuvol d={e} perfil={perfil} /><Descartats d={e} perfil={perfil} /></>}
      <Grup>
        <FilaTria titol={tr`Tipus`} valor={v.tipus} onCanvi={c('tipus')} opcions={TIPUS_PAL.map((v) => ({ v, t: nomTipusPal(v) }))} />
        <FilaText titol={tr`Nom`} valor={v.nom} onCanvi={c('nom')} lloc={nomTipusPal(v.tipus)} />
        <Fila icona="cerca" titol={tr`Busca'l al catàleg`} detall={tr`Marca, model i especificacions del fabricant`} onClick={() => setCercant(true)} cap />
        <FilaText titol={tr`Marca`} valor={v.marca} onCanvi={c('marca')} lloc={tr`Opcional`} llista={cat1?.marques.pals} />
        <FilaText titol={tr`Model`} valor={v.model} onCanvi={c('model')} lloc={tr`Opcional`} />
        <FilaText titol={tr`Any`} valor={v.any} onCanvi={c('any')} mode="numeric" lloc={tr`Opcional`} error={eAny ? tr`Escriu un any vàlid, per exemple 2023.` : null} />
      </Grup>
      <Grup>
        <FilaText titol={tr`Loft en graus`} valor={v.loft} onCanvi={c('loft')} mode="decimal" lloc={tr`Opcional`} error={eLoft ? tr`Escriu un angle de 0 a 80.` : null} />
        {lofts.length > 1 && <div className="fila"><div className="opcions" role="group" aria-label={tr`Lofts que es venen`}>{lofts.map((x) => <button key={x} type="button" aria-pressed={loft === x} onClick={() => setV({ ...v, loft: n(x) })}>{nombre(x, Number.isInteger(x) ? 0 : 1)}°</button>)}</div></div>}
        {propi !== null && loft !== null && Math.abs(propi - loft) > 0.05 && <p className="nota" style={{ margin: 0, padding: '8px 16px' }}>{tr`El de sèrie fa ${nombre(propi, 1)}°. Es desa el teu.`}</p>}
        <FilaText titol={tr`Vara`} valor={v.vara} onCanvi={c('vara')} lloc={tr`Acer, grafit…`} llista={model?.vares} />
        <FilaTria titol={tr`Flexibilitat`} valor={v.flexibilitat} onCanvi={c('flexibilitat')} opcions={[['', tr`Sense indicar`], ['L', tr`L (dona)`], ['A', tr`A (sènior)`], ['R', tr`R (regular)`], ['S', tr`S (rígida)`], ['X', tr`X (extrarígida)`]].map(([a, b]) => ({ v: a!, t: b! }))} />
        <FilaText titol={tr`Distància declarada (${perfil.unitat})`} valor={v.dist} onCanvi={c('dist')} mode="numeric" lloc={tr`Opcional`} error={eD ? tr`Escriu una distància vàlida.` : null} />
      </Grup>
      <Grup><Fila icona="gota" titol={tr`Colors del dibuix`} detall={tr`Cap, vara i grip`} onClick={() => setPinta(true)} cap /></Grup>
      {pinta && <Full titol={tr`Colors del dibuix`} tanca={() => setPinta(false)}><Grup farcit>{(['cap', 'vara', 'grip'] as const).map((k) => <Mostres key={k} titol={{ cap: tr`Cap del pal`, vara: tr`Vara`, grip: tr`Grip` }[k]} valor={v.colors[k] ?? COLORS_PAL[v.tipus][k]} onCanvi={(x) => setV({ ...v, colors: { ...v.colors, [k]: x } })} />)}</Grup></Full>}
      <Grup><FilaInterruptor titol={tr`A la bossa`} valor={v.actiu} onCanvi={(x) => setV({ ...v, actiu: x })} /></Grup>
      <Grup titol={tr`Notes`} farcit><textarea aria-label={tr`Notes`} value={v.notes} onChange={(x) => c('notes')(x.target.value)} style={{ width: '100%', minHeight: 80, border: 0, background: 'none', fontSize: 'max(16px,1rem)', outline: 'none' }} placeholder={tr`Opcional`} /></Grup>
      {pal && <button className="boto perill" onClick={async () => { if (await pregunta({ titol: tr`Esborrar ${pal.nom}?`, text: tr`Els cops mesurats es conserven a les rondes, però sense pal. Si només no el portes, treu-lo de la bossa.`, accepta: tr`Esborra`, perill: true })) { await bd.pals.delete(pal.id); tanca(); } }}>{tr`Esborra el pal`}</button>}
      {cercant && <CercaPal tipus={v.tipus} tria={omple} aMa={(t) => { setV({ ...v, model: t }); setCercant(false); }} tanca={() => setCercant(false)} />}
    </Full>
  );
}
function EditaMaterial({ m, tanca }: { m: Material | null; tanca: () => void }) {
  const [triada, setCat] = useState<Material['categoria']>(m?.categoria ?? 'boles');
  const [nom, setNom] = useState(m?.nom ?? '');
  const [q, setQ] = useState(m?.quantitat ?? 1), [cercant, setCercant] = useState(false);
  return (
    <Full titol={m ? tr`Edita el material` : tr`Material nou`} tanca={tanca}>
      <Grup><FilaTria titol={tr`Categoria`} valor={triada} onCanvi={(v) => setCat(v as Material['categoria'])} opcions={CATS.map((v) => ({ v, t: cat(v) }))} /><Fila icona="cerca" titol={tr`Busca'l al catàleg`} onClick={() => setCercant(true)} cap /><FilaText titol={tr`Nom`} valor={nom} onCanvi={setNom} lloc={tr`Marca i model`} />
        <div className="fila"><span className="fila-cos"><b>{tr`Quantitat`}</b></span><Pas etiqueta={tr`quantitat`} valor={q} min={0} max={999} onCanvi={setQ} /></div></Grup>
      <div className="apila">
        <button className="boto" disabled={!nom.trim()} onClick={async () => { await bd.material.put({ id: m?.id ?? nouId(), categoria: triada, nom: nom.trim(), quantitat: q }); tanca(); }}>{tr`Desa`}</button>
        {m && <button className="boto perill" onClick={async () => { await bd.material.delete(m.id); tanca(); }}>{tr`Esborra`}</button>}
      </div>
      {cercant && <CercaMaterial categoria={triada} tria={(x) => { setNom(`${x.marca} ${x.nom}`); setCercant(false); }} aMa={(t) => { setNom(t); setCercant(false); }} tanca={() => setCercant(false)} />}
    </Full>
  );
}
