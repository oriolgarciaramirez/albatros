import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Avatar, PecaCara as Peca, Perfil } from '../tipus';
import { BOQUES, CARES, CELLES, NASSOS, ULLS } from '../avatar/peces';
import { avatarDe, BARBES, CABELLS, ULLERES } from '../avatar/tipus';
import { bd, canviaPerfil } from '../lib/bd';
import { tr } from '../lib/i18n';
import { ambGrafica, opcionsFigura, useRetrat } from '../lib/retrats';
import { Carregant, Fila, FilaInterruptor, Grup, Pantalla, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Mostres } from '../ui/Mostres';
import { PecaBarba, PecaBarret, PecaBoca, PecaCabell, PecaCara, PecaCella, PecaNas, PecaUll, PecaUlleres } from '../ui/Peces';

const Golfista3D = lazy(() => import('../ui/Golfista3D'));
const PELLS = ['#fbdcc4', '#e8b592', '#cf9468', '#a86d45', '#7a4a2f', '#4c2e1f'], CABELL = ['#16100d', '#3a2618', '#7a4b22', '#a8481f', '#d9b36a', '#8f8f8f', '#ecebe6'], ULL = ['#5b3d22', '#2b1c12', '#3f6f93', '#3f7a4a', '#7a7f55', '#6c7681'], ROBA = ['#14543a', '#1b2a4a', '#1f6fd6', '#c0392b', '#f07f13', '#f4f4ef', '#16191c'], PANTALONS = ['#e9e3d3', '#f4f4ef', '#5b6268', '#1b2a4a', '#16191c'];
type Part = 'cara' | 'cabell' | 'ulls' | 'celles' | 'nas' | 'boca' | 'barba' | 'cos' | 'roba';
type Mides = 'mida' | 'y' | 'sep' | 'gir';

/** Un regulador de −1 a 1 amb el zero marcat. Es veu a l'instant i es desa quan el dit s'atura. */
function Regula({ titol, valor, onCanvi, menys, mes }: { titol: string; valor: number; onCanvi: (v: number) => void; menys: string; mes: string }) {
  const [v, setV] = useState(valor), id = useRef(0), desa = useRef<(() => void) | null>(null), fn = useRef(onCanvi); fn.current = onCanvi; useEffect(() => { if (!desa.current) setV(valor); }, [valor]);
  // En canviar de part a mig moviment, el que quedava per desar es desa
  useEffect(() => () => { clearTimeout(id.current); desa.current?.(); }, []);
  const mou = (q: number) => { const n = Math.abs(q) < 0.06 ? 0 : q; setV(n); clearTimeout(id.current); desa.current = () => { desa.current = null; fn.current(n); }; id.current = window.setTimeout(() => desa.current?.(), 110); };
  return <label className="regula"><b>{titol}</b><span><small>{menys}</small><input type="range" min="-1" max="1" step="0.05" value={v} onChange={(e) => mou(Number(e.target.value))} aria-valuetext={v === 0 ? tr`Normal` : v < 0 ? menys : mes} /><small>{mes}</small></span></label>;
}
/** Quadrícula de peces per tocar */
const Tria = ({ titol, n, triat, tria, noms, children }: { titol: string; n: number; triat: number; tria: (i: number) => void; noms?: string[]; children: (i: number) => ReactNode }) => <div className="tria-peces" role="radiogroup" aria-label={titol}>{Array.from({ length: n }, (_, i) => <button key={i} type="button" role="radio" aria-checked={triat === i} aria-label={noms ? noms[i] : tr`${titol} ${i + 1}`} onClick={() => tria(i)}>{children(i)}{noms && <small>{noms[i]}</small>}</button>)}</div>;

/** El golfista de l'usuari: cada tret és una peça que es tria i es col·loca, en viu, i es desa sol. */
export default function Golfista({ perfil }: { perfil: Perfil }) {
  const pals = useLiveQuery(() => bd.pals.toArray()), poster = useRetrat('inici', perfil), a = avatarDe(perfil);
  // Cada canvi parteix del que hi ha desat, no del que es veu: si se'n fan dos seguits, no se'n perd cap
  const [part, setPart] = useState<Part>('cara'), [swing, setSwing] = useState(0), [llest, setLlest] = useState(false), [falla, setFalla] = useState(false), [plana, setPlana] = useState(() => !ambGrafica()), tira = useRef<HTMLDivElement>(null);
  const { pregunta } = useAvisos(), viu = !plana && !falla, posa = (c: Partial<Avatar> | ((x: Avatar) => Partial<Avatar>)) => void bd.transaction('rw', bd.perfil, async () => { const x = avatarDe((await bd.perfil.get('jo')) ?? perfil); await canviaPerfil({ avatar: { ...x, ...(typeof c === 'function' ? c(x) : c) } }); }), color = (k: keyof Avatar['colors']) => (c: string) => posa((x) => ({ colors: { ...x.colors, [k]: c, ...(k === 'polo' ? { coll: c } : {}) } }));
  const peca = (k: 'ull' | 'cella' | 'nas' | 'boca', c: Partial<Peca>) => posa((x) => ({ [k]: { ...x[k], ...c } }) as Partial<Avatar>);
  const REGLES: Record<Mides, [string, string, string]> = { mida: [tr`Mida`, tr`Petit`, tr`Gran`], y: [tr`Alçada`, tr`Baix`, tr`Alt`], sep: [tr`Separació`, tr`Junts`, tr`Separats`], gir: [tr`Inclinació`, tr`Caiguts`, tr`Aixecats`] };
  const regles = (k: 'ull' | 'cella' | 'nas' | 'boca', l: Mides[]) => <div className="regles">{l.map((m) => <Regula key={k + m} titol={REGLES[m][0]} menys={REGLES[m][1]} mes={REGLES[m][2]} valor={a[k][m]} onCanvi={(v) => peca(k, { [m]: v })} />)}</div>;
  const NC: Record<Avatar['cabell'], string> = { cap: tr`Sense`, rapat: tr`Rapat`, curt: tr`Curt`, pentinat: tr`Pentinat`, serrell: tr`Serrell`, ondulat: tr`Ondulat`, arrissat: tr`Arrissat`, mitja: tr`Mitja melena`, llarg: tr`Llarg`, cua: tr`Cua`, monyo: tr`Monyo` }, NB: Record<Avatar['barba'], string> = { cap: tr`Sense`, ombra: tr`De dos dies`, curta: tr`Curta`, plena: tr`Plena`, bigoti: tr`Bigoti`, perilla: tr`Perilla` }, NU: Record<Avatar['ulleres'], string> = { cap: tr`Sense`, rodones: tr`Rodones`, vista: tr`Rectes`, fines: tr`Fines`, sol: tr`De sol` }, BR: Avatar['barret'][] = ['cap', 'gorra', 'visera'];
  const PARTS: [Part, string, ReactNode][] = [['cara', tr`Cara`, <PecaCara key="i" f={a.cara} pell={a.pell} />], ['cabell', tr`Cabell`, <PecaCabell key="i" v={a.cabell} color={a.colorCabell} pell={a.pell} />], ['ulls', tr`Ulls`, <PecaUll key="i" f={a.ull.f} color={a.ulls} />], ['celles', tr`Celles`, <PecaCella key="i" f={a.cella.f} />], ['nas', tr`Nas`, <PecaNas key="i" f={a.nas.f} />], ['boca', tr`Boca`, <PecaBoca key="i" f={a.boca.f} />], ['barba', tr`Barba`, <PecaBarba key="i" v={a.barba === 'cap' ? 'plena' : a.barba} color={a.colorCabell} pell={a.pell} />], ['cos', tr`Cos`, <Icona key="i" nom="persona" mida={26} />], ['roba', tr`Roba`, <PecaBarret key="i" v={a.barret === 'cap' ? 'gorra' : a.barret} color={a.colors.barret} />]];
  const tria = (p: Part, e: HTMLElement) => { setPart(p); const t = tira.current; if (t) t.scrollTo({ left: e.offsetLeft - t.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' }); };
  return (
    <Pantalla titol={tr`El meu golfista`} enrereA="/">
      <div className="escenari">
        {(!viu || !llest) && (poster ? <img src={poster} alt={tr`El teu golfista`} /> : <Carregant text={tr`Vestint el golfista…`} />)}
        {viu && pals && <div className="escenari-3d" style={{ opacity: llest ? 1 : 0 }}><Suspense fallback={null}><Golfista3D opcions={opcionsFigura(perfil, pals)} pla={part === 'cos' || part === 'roba' ? 'cos' : 'bust'} swing={swing} llest={() => setLlest(true)} error={() => { setFalla(true); setLlest(false); }} /></Suspense></div>}
        <div className="escenari-peu">{viu ? <button className="rodo ample" disabled={!llest} onClick={() => { setPart('roba'); scrollTo({ top: 0, behavior: 'smooth' }); setSwing(swing + 1); }}><Icona nom="reprodueix" mida={16} />{tr`Swing`}</button> : <button className="rodo ample" onClick={() => { setFalla(false); setPlana(false); }}><Icona nom="cub" mida={16} />{tr`Veure'l en 3D`}</button>}</div>
      </div>
      {falla && <p className="nota">{tr`Aquest telèfon no el pot moure en 3D ara mateix. Els canvis es veuen igualment a la imatge.`}</p>}
      <div className="parts" role="radiogroup" aria-label={tr`Què vols canviar`} ref={tira}>{PARTS.map(([p, t, i]) => <button key={p} type="button" role="radio" aria-checked={part === p} onClick={(e) => tria(p, e.currentTarget)}>{i}<small>{t}</small></button>)}</div>
      <Grup farcit>
        {part === 'cara' && <><div className="tria-avatar"><b>{tr`Figura`}</b><div className="opcions" role="radiogroup" aria-label={tr`Figura`}>{(['h', 'd'] as const).map((s) => <button key={s} type="button" role="radio" aria-checked={a.sexe === s} onClick={() => posa({ sexe: s })}>{s === 'h' ? tr`Home` : tr`Dona`}</button>)}</div></div><Tria titol={tr`Forma de la cara`} n={CARES.length} triat={a.cara} tria={(cara) => posa({ cara })}>{(i) => <PecaCara f={i} pell={a.pell} />}</Tria><Mostres titol={tr`To de pell`} valor={a.pell} onCanvi={(pell) => posa({ pell })} colors={PELLS} lliure={false} /></>}
        {part === 'cabell' && <><Tria titol={tr`Cabell`} n={CABELLS.length} noms={CABELLS.map((c) => NC[c])} triat={CABELLS.indexOf(a.cabell)} tria={(i) => posa({ cabell: CABELLS[i]! })}>{(i) => <PecaCabell v={CABELLS[i]!} color={a.colorCabell} pell={a.pell} />}</Tria><Mostres titol={tr`Color del cabell`} valor={a.colorCabell} onCanvi={(colorCabell) => posa({ colorCabell })} colors={CABELL} lliure={false} />{['curt', 'pentinat', 'serrell', 'ondulat', 'mitja', 'llarg'].includes(a.cabell) && <FilaInterruptor titol={tr`Ratlla a l'altra banda`} valor={a.girat} onCanvi={(girat) => posa({ girat })} />}</>}
        {part === 'ulls' && <><Tria titol={tr`Ulls`} n={ULLS.length} triat={a.ull.f} tria={(f) => peca('ull', { f })}>{(i) => <PecaUll f={i} color={a.ulls} />}</Tria><Mostres titol={tr`Color dels ulls`} valor={a.ulls} onCanvi={(ulls) => posa({ ulls })} colors={ULL} lliure={false} />{regles('ull', ['mida', 'y', 'sep', 'gir'])}<b className="sub-peces">{tr`Ulleres`}</b><Tria titol={tr`Ulleres`} n={ULLERES.length} noms={ULLERES.map((u) => NU[u])} triat={ULLERES.indexOf(a.ulleres)} tria={(i) => posa({ ulleres: ULLERES[i]! })}>{(i) => <PecaUlleres v={ULLERES[i]!} />}</Tria></>}
        {part === 'celles' && <><Tria titol={tr`Celles`} n={CELLES.length} triat={a.cella.f} tria={(f) => peca('cella', { f })}>{(i) => <PecaCella f={i} />}</Tria>{regles('cella', ['mida', 'y', 'sep', 'gir'])}</>}
        {part === 'nas' && <><Tria titol={tr`Nas`} n={NASSOS.length} triat={a.nas.f} tria={(f) => peca('nas', { f })}>{(i) => <PecaNas f={i} />}</Tria>{regles('nas', ['mida', 'y'])}</>}
        {part === 'boca' && <><Tria titol={tr`Boca`} n={BOQUES.length} triat={a.boca.f} tria={(f) => peca('boca', { f })}>{(i) => <PecaBoca f={i} />}</Tria>{regles('boca', ['mida', 'y', 'gir'])}</>}
        {part === 'barba' && <><Tria titol={tr`Barba`} n={BARBES.length} noms={BARBES.map((b) => NB[b])} triat={BARBES.indexOf(a.barba)} tria={(i) => posa({ barba: BARBES[i]! })}>{(i) => <PecaBarba v={BARBES[i]!} color={a.colorCabell} pell={a.pell} />}</Tria>{a.barba !== 'cap' && a.barba !== 'ombra' && <div className="regles"><Regula titol={tr`Volum`} menys={tr`Menys`} mes={tr`Més`} valor={a.barbaMida} onCanvi={(barbaMida) => posa({ barbaMida })} /></div>}</>}
        {part === 'cos' && <><div className="regles"><Regula titol={tr`Estatura`} menys={tr`Baix`} mes={tr`Alt`} valor={a.alt} onCanvi={(alt) => posa({ alt })} /><Regula titol={tr`Complexió`} menys={tr`Prim`} mes={tr`Robust`} valor={a.pes} onCanvi={(pes) => posa({ pes })} /></div><FilaInterruptor titol={tr`Jugo amb l'esquerra`} detall={tr`També es fa servir per analitzar el swing`} valor={!!perfil.esquerra} onCanvi={(esquerra) => void canviaPerfil({ esquerra })} /></>}
        {part === 'roba' && <><Mostres titol={tr`Polo`} valor={a.colors.polo} onCanvi={color('polo')} colors={ROBA} lliure={false} /><Mostres titol={tr`Pantalons`} valor={a.colors.pantalo} onCanvi={color('pantalo')} colors={PANTALONS} lliure={false} /><b className="sub-peces">{tr`Al cap`}</b><Tria titol={tr`Al cap`} n={3} noms={[tr`Res`, tr`Gorra`, tr`Visera`]} triat={BR.indexOf(a.barret)} tria={(i) => posa({ barret: BR[i]! })}>{(i) => <PecaBarret v={BR[i]!} color={a.colors.barret} />}</Tria>{a.barret !== 'cap' && <Mostres titol={tr`Color de la gorra`} valor={a.colors.barret} onCanvi={color('barret')} colors={ROBA} lliure={false} />}<FilaInterruptor titol={tr`Guant`} valor={a.guant} onCanvi={(guant) => posa({ guant })} /></>}
      </Grup>
      <Grup peu={tr`La bossa i els pals són els de la teva bossa, amb els seus colors.`}><Fila icona="bossa" titol={tr`La meva bossa`} a="/bossa" /><Fila icona="torna" titol={tr`Torna al golfista de sortida`} onClick={async () => { if (await pregunta({ titol: tr`Tornar al golfista de sortida?`, text: tr`Perdràs els canvis que hi has fet.`, accepta: tr`Torna-hi`, perill: true })) void canviaPerfil({ avatar: avatarDe({ genere: a.sexe === 'd' ? 'dona' : 'home' }) }); }} /></Grup>
    </Pantalla>
  );
}
