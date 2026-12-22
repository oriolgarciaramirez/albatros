import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Material, Pal, Perfil, TipusPal } from '../tipus';
import { bd, NOM_TIPUS_PAL } from '../lib/bd';
import { estadisticaPal, MIN_COPS_MITJANA } from '../lib/estadistiques';
import { aMetres, converteix, dist, llegeixNombre, nombre, nouId, plural } from '../lib/format';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaText, FilaTria, Full, Grup, Pantalla, Pas, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';

const MAX = 14;
const CAT = { boles: 'Boles', guants: 'Guants', accessoris: 'Accessoris' } as const;
export function Bossa({ perfil }: { perfil: Perfil }) {
  const pals = useLiveQuery(() => bd.pals.orderBy('ordre').toArray());
  const material = useLiveQuery(() => bd.material.toArray());
  const rondes = useLiveQuery(() => bd.rondes.toArray());
  const [obert, setObert] = useState<Pal | 'nou' | null>(null);
  const [mat, setMat] = useState<Material | 'nou' | null>(null);
  if (!pals || !material || !rondes) return <Pantalla titol="Bossa"><Carregant /></Pantalla>;
  const actius = pals.filter((p) => p.actiu), fora = pals.filter((p) => !p.actiu);
  const fila = (p: Pal) => {
    const e = estadisticaPal(rondes, p.id);
    return <Fila key={p.id} titol={p.nom} detall={[p.marca, p.model, p.loft !== null && `${nombre(p.loft, Number.isInteger(p.loft) ? 0 : 1)}°`].filter(Boolean).join(' · ') || (p.nom.toLowerCase().includes(NOM_TIPUS_PAL[p.tipus].toLowerCase()) ? undefined : NOM_TIPUS_PAL[p.tipus])}
      valor={p.tipus === 'putter' ? undefined : e.mitjana !== null ? <span className="xifra"><b style={{ color: 'var(--text)' }}>{dist(e.mitjana, perfil.unitat)}</b><br /><small>±{dist(e.dispersio!, perfil.unitat)}</small></span> : p.distanciaDeclarada !== null ? <span className="xifra">{dist(p.distanciaDeclarada, perfil.unitat)}<br /><small>declarada</small></span> : e.cops ? <small>{e.cops} de {MIN_COPS_MITJANA} cops</small> : undefined} onClick={() => setObert(p)} cap />;
  };
  return (
    <Pantalla titol="Bossa" accions={<button className="rodo" onClick={() => setObert('nou')} aria-label="Afegeix un pal"><Icona nom="mes" /></button>}>
      {actius.length > MAX && <Avis>Tens {actius.length} pals actius. Les Regles de Golf en permeten {MAX} com a màxim: treu-ne {actius.length - MAX}.</Avis>}
      <Grup titol={`Pals actius: ${actius.length} de ${MAX}`} peu={`La distància és la mitjana dels teus cops mesurats amb GPS, a partir de ${MIN_COPS_MITJANA} cops.`}>
        {actius.length ? actius.map(fila) : <Estat icona="bossa" titol="La bossa és buida"><button className="boto petit" onClick={() => setObert('nou')}>Afegeix un pal</button></Estat>}
      </Grup>
      {fora.length > 0 && <Grup titol="Fora de la bossa">{fora.map(fila)}</Grup>}
      <Grup titol="Boles, guants i accessoris">
        {material.sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nom.localeCompare(b.nom)).map((m) => <Fila key={m.id} titol={m.nom} detall={CAT[m.categoria]} valor={<span className="xifra">{m.quantitat}</span>} onClick={() => setMat(m)} cap />)}
        <Fila icona="mes" titol="Afegeix material" onClick={() => setMat('nou')} />
      </Grup>
      {obert && <EditaPal pal={obert === 'nou' ? null : obert} perfil={perfil} ordre={pals.length ? Math.max(...pals.map((p) => p.ordre)) + 1 : 0} e={obert === 'nou' ? null : estadisticaPal(rondes, obert.id)} actius={actius.length} tanca={() => setObert(null)} />}
      {mat && <EditaMaterial m={mat === 'nou' ? null : mat} tanca={() => setMat(null)} />}
    </Pantalla>
  );
}

function EditaPal({ pal, perfil, ordre, e, actius, tanca }: { pal: Pal | null; perfil: Perfil; ordre: number; e: ReturnType<typeof estadisticaPal> | null; actius: number; tanca: () => void }) {
  const n = (x: number | null, d = 1) => (x === null ? '' : String(Math.round(x * 10 ** d) / 10 ** d).replace('.', ','));
  const [v, setV] = useState({ tipus: pal?.tipus ?? ('ferro' as TipusPal), nom: pal?.nom ?? '', marca: pal?.marca ?? '', model: pal?.model ?? '', loft: n(pal?.loft ?? null), vara: pal?.vara ?? '', flexibilitat: pal?.flexibilitat ?? '', any: n(pal?.any ?? null, 0), dist: pal?.distanciaDeclarada == null ? '' : n(converteix(pal.distanciaDeclarada, perfil.unitat), 0), actiu: pal?.actiu ?? actius < MAX, notes: pal?.notes ?? '' });
  const c = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const { pregunta, torrada } = useAvisos();
  const loft = llegeixNombre(v.loft), any = llegeixNombre(v.any), d = llegeixNombre(v.dist);
  const eLoft = loft !== null && !(loft >= 0 && loft <= 80), eAny = any !== null && !(any >= 1950 && any <= new Date().getFullYear() + 1), eD = d !== null && !(d > 0 && d <= 400);
  const desa = async () => {
    const p: Pal = { id: pal?.id ?? nouId(), ordre: pal?.ordre ?? ordre, tipus: v.tipus, nom: v.nom.trim() || NOM_TIPUS_PAL[v.tipus], marca: v.marca.trim(), model: v.model.trim(), loft, vara: v.vara.trim(), flexibilitat: v.flexibilitat, any, distanciaDeclarada: d === null ? null : aMetres(d, perfil.unitat), actiu: v.actiu, notes: v.notes.trim() };
    await bd.pals.put(p);
    tanca();
    if (p.actiu && !pal?.actiu && actius >= MAX) torrada(`Tens més de ${MAX} pals actius`);
  };
  return (
    <Full titol={pal ? pal.nom : 'Pal nou'} tanca={tanca} alt accio={<button className="rodo" style={{ background: 'var(--accent-fons)', color: 'var(--sobre-accent)' }} disabled={eLoft || eAny || eD} onClick={desa}>Desa</button>}>
      {e && pal && pal.tipus !== 'putter' && (
        <div className="parell" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 20 }}>
          <div className="dada"><span>Mitjana</span><b className={e.mitjana === null ? 'buit' : ''}>{e.mitjana === null ? '–' : dist(e.mitjana, perfil.unitat)}</b></div>
          <div className="dada"><span>Dispersió</span><b className={e.dispersio === null ? 'buit' : ''}>{e.dispersio === null ? '–' : `±${dist(e.dispersio, perfil.unitat)}`}</b></div>
          <div className="dada"><span>Cops</span><b>{e.cops}</b></div>
        </div>
      )}
      {e && e.cops > 0 && e.mitjana === null && <p className="nota" style={{ margin: '-10px 4px 16px' }}>Falten {plural(MIN_COPS_MITJANA - e.cops, 'cop', 'cops')} per mostrar la mitjana.</p>}
      <Grup>
        <FilaTria titol="Tipus" valor={v.tipus} onCanvi={c('tipus')} opcions={Object.entries(NOM_TIPUS_PAL).map(([k, t]) => ({ v: k, t }))} />
        <FilaText titol="Nom" valor={v.nom} onCanvi={c('nom')} lloc={NOM_TIPUS_PAL[v.tipus]} />
        <FilaText titol="Marca" valor={v.marca} onCanvi={c('marca')} lloc="Opcional" />
        <FilaText titol="Model" valor={v.model} onCanvi={c('model')} lloc="Opcional" />
        <FilaText titol="Any" valor={v.any} onCanvi={c('any')} mode="numeric" lloc="Opcional" error={eAny ? "Escriu un any vàlid, per exemple 2023." : null} />
      </Grup>
      <Grup>
        <FilaText titol="Loft en graus" valor={v.loft} onCanvi={c('loft')} mode="decimal" lloc="Opcional" error={eLoft ? 'Escriu un angle de 0 a 80.' : null} />
        <FilaText titol="Vara" valor={v.vara} onCanvi={c('vara')} lloc="Acer, grafit…" />
        <FilaTria titol="Flexibilitat" valor={v.flexibilitat} onCanvi={c('flexibilitat')} opcions={[['', 'Sense indicar'], ['L', 'L (dona)'], ['A', 'A (sènior)'], ['R', 'R (regular)'], ['S', 'S (rígida)'], ['X', 'X (extrarígida)']].map(([a, b]) => ({ v: a!, t: b! }))} />
        <FilaText titol={`Distància declarada (${perfil.unitat})`} valor={v.dist} onCanvi={c('dist')} mode="numeric" lloc="Opcional" error={eD ? 'Escriu una distància vàlida.' : null} />
      </Grup>
      <Grup><FilaInterruptor titol="A la bossa" valor={v.actiu} onCanvi={(x) => setV({ ...v, actiu: x })} /></Grup>
      <Grup titol="Notes" farcit><textarea aria-label="Notes" value={v.notes} onChange={(x) => c('notes')(x.target.value)} style={{ width: '100%', minHeight: 80, border: 0, background: 'none', fontSize: 'max(16px,1rem)', outline: 'none' }} placeholder="Opcional" /></Grup>
      {pal && <button className="boto perill" onClick={async () => { if (await pregunta({ titol: `Esborrar ${pal.nom}?`, text: "Els cops mesurats es conserven a les rondes, però sense pal. Si només no el portes, treu-lo de la bossa.", accepta: 'Esborra', perill: true })) { await bd.pals.delete(pal.id); tanca(); } }}>Esborra el pal</button>}
    </Full>
  );
}
function EditaMaterial({ m, tanca }: { m: Material | null; tanca: () => void }) {
  const [cat, setCat] = useState<Material['categoria']>(m?.categoria ?? 'boles');
  const [nom, setNom] = useState(m?.nom ?? '');
  const [q, setQ] = useState(m?.quantitat ?? 1);
  return (
    <Full titol={m ? 'Edita el material' : 'Material nou'} tanca={tanca}>
      <Grup><FilaTria titol="Categoria" valor={cat} onCanvi={(v) => setCat(v as Material['categoria'])} opcions={Object.entries(CAT).map(([v, t]) => ({ v, t }))} /><FilaText titol="Nom" valor={nom} onCanvi={setNom} lloc="Marca i model" />
        <div className="fila"><span className="fila-cos"><b>Quantitat</b></span><Pas etiqueta="quantitat" valor={q} min={0} max={999} onCanvi={setQ} /></div></Grup>
      <div className="apila">
        <button className="boto" disabled={!nom.trim()} onClick={async () => { await bd.material.put({ id: m?.id ?? nouId(), categoria: cat, nom: nom.trim(), quantitat: q }); tanca(); }}>Desa</button>
        {m && <button className="boto perill" onClick={async () => { await bd.material.delete(m.id); tanca(); }}>Esborra</button>}
      </div>
    </Full>
  );
}
