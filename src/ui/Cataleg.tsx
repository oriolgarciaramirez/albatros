import { useEffect, useState } from 'react';
import type { Material, TipusPal } from '../tipus';
import { carregaCataleg, cerca, cobertura, type Cataleg, type ModelMaterial, type ModelPal } from '../lib/cataleg';
import { nomTipusPal } from '../lib/bd';
import { data, fins1, plural } from '../lib/format';
import { tr } from '../lib/i18n';
import { Avis, Carregant, Estat, Fila, Full, Grup, Segment } from './components';
import { Icona } from './Icona';

export function useCataleg(): Cataleg | null | 'error' {
  const [c, setC] = useState<Cataleg | null | 'error'>(null);
  useEffect(() => { let mort = false; carregaCataleg().then((x) => { if (!mort) setC(x); }, () => { if (!mort) setC('error'); }); return () => { mort = true; }; }, []);
  return c;
}
const resumLofts = (m: ModelPal): string | null => { if (!m.lofts) return null; const v = Object.values(m.lofts); return v.length === 1 ? `${fins1(v[0]!)}°` : Array.isArray(m.lofts) ? v.map((x) => `${fins1(x)}°`).join(', ') : `${fins1(Math.min(...v))}° - ${fins1(Math.max(...v))}°`; };

/** Cercador amb autocompletat. Sempre deixa escriure un model que no hi sigui. */
export function CercaPal({ tipus, tria, aMa, tanca }: { tipus: TipusPal; tria: (m: ModelPal) => void; aMa: (text: string) => void; tanca: () => void }) {
  const c = useCataleg(), [q, setQ] = useState(''), [tots, setTots] = useState<'tipus' | 'tots'>('tipus');
  const [marca, setMarca] = useState<string | null>(null), de = c && c !== 'error' ? c.pals.filter((m) => tots === 'tots' || m.tipus === tipus) : [], l = cerca(de.filter((m) => !marca || m.marca === marca), q);
  const marques = [...new Set(de.map((m) => m.marca))].sort((a, b) => a.localeCompare(b)).map((m) => ({ m, n: de.filter((x) => x.marca === m).length }));
  return <Cercador titol={tr`Catàleg de pals`} c={c} q={q} setQ={setQ} aMa={aMa} tanca={tanca} hiHa={l.length > 0}
    filtre={<><Segment bloc etiqueta={tr`Tipus de pal`} valor={tots} onCanvi={setTots} opcions={[{ v: 'tipus', t: nomTipusPal(tipus) }, { v: 'tots', t: tr`Tots els pals` }]} />
      {marques.length > 1 && <div className="marques" role="group" aria-label={tr`Marca`}>{marques.map(({ m, n }) => <button key={m} aria-pressed={marca === m} onClick={() => setMarca(marca === m ? null : m)}>{m}<small>{n}</small></button>)}</div>}</>}>
    {l.slice(0, 60).map((m) => <Fila key={m.marca + m.nom + m.tipus} titol={`${m.marca} ${m.nom}`} detall={[tots === 'tots' && nomTipusPal(m.tipus), m.any, resumLofts(m) && tr`loft ${resumLofts(m)}`, m.vares?.length && plural(m.vares.length, tr`vara`, tr`vares`)].filter(Boolean).join(' · ')} onClick={() => tria(m)} cap />)}
  </Cercador>;
}
export function CercaMaterial({ categoria, tria, aMa, tanca }: { categoria: Material['categoria']; tria: (m: ModelMaterial) => void; aMa: (text: string) => void; tanca: () => void }) {
  const c = useCataleg(), [q, setQ] = useState(''), l = c && c !== 'error' ? cerca(c.material.filter((m) => m.categoria === categoria), q) : [];
  return <Cercador titol={tr`Catàleg de material`} c={c} q={q} setQ={setQ} aMa={aMa} tanca={tanca} hiHa={l.length > 0}>{l.map((m) => <Fila key={m.marca + m.nom} titol={`${m.marca} ${m.nom}`} onClick={() => tria(m)} cap />)}</Cercador>;
}
function Cercador({ titol, c, q, setQ, aMa, tanca, hiHa, filtre, children }: { titol: string; c: Cataleg | null | 'error'; q: string; setQ: (s: string) => void; aMa: (t: string) => void; tanca: () => void; hiHa: boolean; filtre?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Full titol={titol} tanca={tanca} alt>
      <label className="cerca"><Icona nom="cerca" mida={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr`Marca o model`} aria-label={tr`Cerca marca o model`} autoCorrect="off" autoCapitalize="off" spellCheck={false} /></label>
      {filtre}
      {c === 'error' ? <Avis>{tr`No s'ha pogut obrir el catàleg. Pots escriure el model a mà.`}</Avis> : !c ? <Carregant /> : hiHa ? <Grup>{children}</Grup> : <Estat icona="cerca" titol={tr`No és al catàleg`} text={tr`Escriu-lo a mà: es desa igual que els altres.`} />}
      {q.trim() && <button className="boto suau" onClick={() => aMa(q.trim())}><Icona nom="llapis" mida={18} />{tr`Escriu «${q.trim()}» a mà`}</button>}
      {c && c !== 'error' && <p className="nota" style={{ margin: '14px 4px 0' }}>{tr`Models comprovats a les pàgines dels fabricants fins al ${data(c.data)}: ${cobertura(c).map((m) => `${m.marca} (${m.n})`).join(', ')}. No hi són tots. Si no surt l'any o el loft, el fabricant no el deia.`}</p>}
    </Full>
  );
}
