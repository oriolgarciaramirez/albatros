import { tr } from '../lib/i18n';

const BASE = ['#16191c', '#5b6268', '#c4c9cd', '#f4f4ef', '#7a4b2a', '#d8b98a', '#14382a', '#1d8049', '#1f6fd6', '#1b2a4a', '#6b3fa0', '#c2246f', '#c0392b', '#f07f13', '#f5c400'];
/** Mostres de color, i el selector del telèfon per a qualsevol altre. */
export function Mostres({ titol, valor, onCanvi, colors = BASE, lliure = true }: { titol: string; valor: string; onCanvi: (c: string) => void; colors?: readonly string[]; /** Deixa triar qualsevol altre color */ lliure?: boolean }) {
  const propi = !colors.includes(valor.toLowerCase());
  return (
    <div className="mostres" role="radiogroup" aria-label={titol}><b>{titol}</b><div>
      {colors.map((c, i) => <button key={c} type="button" role="radio" aria-checked={valor.toLowerCase() === c} aria-label={tr`Color ${i + 1}`} style={{ background: c }} onClick={() => onCanvi(c)} />)}
      {lliure && <label className={propi ? 'triat' : ''} style={propi ? { background: valor } : undefined}><input type="color" value={valor} onChange={(e) => onCanvi(e.target.value)} aria-label={tr`Un altre color`} />{!propi && '+'}</label>}
    </div></div>
  );
}
