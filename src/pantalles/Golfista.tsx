import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useState } from 'react';
import type { Avatar, Perfil } from '../tipus';
import type { Gest } from '../avatar/figura';
import type { TipusCop } from '../avatar/swing';
import { avatarDe, AVATAR_INICIAL, BARBES, CABELLS } from '../avatar/tipus';
import { bd, canviaPerfil } from '../lib/bd';
import { tr } from '../lib/i18n';
import { ambGrafica, justet, opcionsFigura, useRetrat } from '../lib/retrats';
import { Carregant, Fila, FilaInterruptor, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Mostres } from '../ui/Mostres';

const Golfista3D = lazy(() => import('../ui/Golfista3D'));
const PELLS = ['#f6d3bd', '#eebf9f', '#e0ab88', '#c98f6a', '#a86f4b', '#8d5a3a', '#6b412a', '#4a2c1c'], CABELL = ['#16100d', '#3a2618', '#5b3a22', '#7a4b22', '#b07a3c', '#d9b36a', '#8c3b1f', '#8f8f8f', '#e8e6e1'], ULLS = ['#5b3d22', '#3a2618', '#7a6a2e', '#4d6b3c', '#3f6f93', '#5f6b73'];
type Part = 'cara' | 'cabell' | 'roba' | 'cos' | 'swing';
const COPS: { v: TipusCop; t: () => string }[] = [{ v: 'driver', t: () => tr`Driver` }, { v: 'fusta', t: () => tr`Fusta` }, { v: 'hibrid', t: () => tr`Híbrid` }, { v: 'ferroLlarg', t: () => tr`Ferro llarg` }, { v: 'ferroMitja', t: () => tr`Ferro mitjà` }, { v: 'ferroCurt', t: () => tr`Ferro curt` }, { v: 'wedge', t: () => tr`Wedge` }, { v: 'pitch', t: () => tr`Pitch` }, { v: 'chip', t: () => tr`Chip` }, { v: 'lob', t: () => tr`Lob` }, { v: 'bunquer', t: () => tr`Búnquer` }, { v: 'putt', t: () => tr`Putt` }];

/** El golfista de l'usuari: es personalitza en viu i es desa sol. */
export default function Golfista({ perfil }: { perfil: Perfil }) {
  const pals = useLiveQuery(() => bd.pals.toArray()), poster = useRetrat('inici', perfil), a = avatarDe(perfil);
  const [part, setPart] = useState<Part>('cara'), [gest, setGest] = useState<{ g: Gest; n: number; cop: TipusCop }>({ g: 'repos', n: 0, cop: 'driver' }), [llest, setLlest] = useState(false), [falla, setFalla] = useState(false), [plana, setPlana] = useState(() => perfil.bossa?.vista === '2d' || (!perfil.bossa?.vista && (justet() || !ambGrafica())));
  const { pregunta } = useAvisos();
  const posa = (c: Partial<Avatar>) => void canviaPerfil({ avatar: { ...a, ...c } }), color = (k: keyof Avatar['colors']) => (c: string) => posa({ colors: { ...a.colors, [k]: c, ...(k === 'polo' && a.colors.coll === a.colors.polo ? { coll: c } : {}) } });
  const fes = (g: Gest, cop = gest.cop) => { scrollTo({ top: 0, behavior: 'smooth' }); setGest({ g, n: gest.n + 1, cop }); }, viu = !plana && !falla;
  const T = <V extends string>(etiqueta: string, valor: V, k: keyof Avatar, op: { v: V; t: string }[]) => <div className="tria-avatar"><b>{etiqueta}</b><div className="opcions" role="radiogroup" aria-label={etiqueta}>{op.map((o) => <button key={o.v} type="button" role="radio" aria-checked={valor === o.v} onClick={() => posa({ [k]: o.v } as Partial<Avatar>)}>{o.t}</button>)}</div></div>;
  return (
    <Pantalla titol={tr`El meu golfista`} enrereA="/">
      <div className="escenari">
        {(!viu || !llest) && (poster ? <img src={poster} alt={tr`El teu golfista`} /> : <Carregant text={tr`Vestint el golfista…`} />)}
        {viu && pals && <div className="escenari-3d" style={{ opacity: llest ? 1 : 0 }}><Suspense fallback={null}><Golfista3D opcions={opcionsFigura(perfil, pals)} pla={part === 'cara' || part === 'cabell' ? 'bust' : part === 'swing' ? 'swing' : 'cos'} gest={gest} llest={() => setLlest(true)} error={() => { setFalla(true); setLlest(false); }} /></Suspense></div>}
        <div className="escenari-peu">{viu ? <><button className="rodo ample" disabled={!llest} onClick={() => { setPart('swing'); fes('swing'); }}><Icona nom="reprodueix" mida={16} />{tr`Swing`}</button><button className="rodo ample" disabled={!llest} onClick={() => { setPart('roba'); fes('celebra'); }}><Icona nom="trofeu" mida={16} />{tr`Birdie!`}</button></> : <button className="rodo ample" onClick={() => { setFalla(false); setPlana(false); }}><Icona nom="cub" mida={16} />{tr`Veure'l en 3D`}</button>}</div>
      </div>
      {falla && <p className="nota">{tr`Aquest telèfon no el pot moure en 3D ara mateix. Els canvis es veuen igualment a la imatge.`}</p>}
      <Segment bloc etiqueta={tr`Què vols canviar`} valor={part} onCanvi={setPart} opcions={[{ v: 'cara', t: tr`Cara` }, { v: 'cabell', t: tr`Cabell` }, { v: 'roba', t: tr`Roba` }, { v: 'cos', t: tr`Cos` }, { v: 'swing', t: tr`Swing` }]} />
      {part === 'swing' && <Grup farcit peu={tr`Un model general del moviment, no una anàlisi del teu. Per al teu, grava't al Coach.`}><div className="tria-avatar"><b>{tr`Tipus de cop`}</b><div className="opcions" role="radiogroup" aria-label={tr`Tipus de cop`}>{COPS.map((c) => <button key={c.v} type="button" role="radio" aria-checked={gest.cop === c.v} disabled={viu && !llest} onClick={() => fes('swing', c.v)}>{c.t()}</button>)}</div></div></Grup>}
      {part === 'cara' && <Grup farcit><Mostres titol={tr`To de pell`} valor={a.pell} onCanvi={(pell) => posa({ pell })} colors={PELLS} /><Mostres titol={tr`Color dels ulls`} valor={a.ulls} onCanvi={(ulls) => posa({ ulls })} colors={ULLS} />{T(tr`Ulleres`, a.ulleres, 'ulleres', [{ v: 'cap', t: tr`Sense` }, { v: 'vista', t: tr`De vista` }, { v: 'sol', t: tr`De sol` }])}</Grup>}
      {part === 'cabell' && <Grup farcit>{T(tr`Cabell`, a.cabell, 'cabell', CABELLS.map((v) => ({ v, t: { cap: tr`Sense`, rapat: tr`Rapat`, curt: tr`Curt`, pentinat: tr`Pentinat`, ondulat: tr`Ondulat`, mitja: tr`Mitja melena`, arrissat: tr`Amb volum`, llarg: tr`Llarg`, cua: tr`Cua` }[v] })))}<Mostres titol={tr`Color del cabell`} valor={a.colorCabell} onCanvi={(colorCabell) => posa({ colorCabell })} colors={CABELL} />{T(tr`Barba`, a.barba, 'barba', BARBES.map((v) => ({ v, t: { cap: tr`Sense`, ombra: tr`De dos dies`, curta: tr`Curta`, plena: tr`Plena`, bigoti: tr`Bigoti`, perilla: tr`Perilla` }[v] })))}{T(tr`Al cap`, a.barret, 'barret', [{ v: 'cap', t: tr`Res` }, { v: 'gorra', t: tr`Gorra` }, { v: 'visera', t: tr`Visera` }])}{a.barret !== 'cap' && <Mostres titol={a.barret === 'gorra' ? tr`Color de la gorra` : tr`Color de la visera`} valor={a.colors.barret} onCanvi={color('barret')} />}</Grup>}
      {part === 'roba' && <Grup farcit><Mostres titol={tr`Polo`} valor={a.colors.polo} onCanvi={color('polo')} /><Mostres titol={tr`Coll`} valor={a.colors.coll} onCanvi={color('coll')} /><Mostres titol={tr`Pantalons`} valor={a.colors.pantalo} onCanvi={color('pantalo')} /><Mostres titol={tr`Sola de les sabates`} valor={a.colors.sola} onCanvi={color('sola')} /><Mostres titol={tr`Sabates`} valor={a.colors.sabata} onCanvi={color('sabata')} />{a.guant && <Mostres titol={tr`Guant`} valor={a.colors.guant} onCanvi={color('guant')} />}</Grup>}
      {part === 'cos' && <Grup farcit>{T(tr`Figura`, a.sexe, 'sexe', [{ v: 'h', t: tr`Home` }, { v: 'd', t: tr`Dona` }])}
        <label className="regla"><b>{tr`Complexió`}</b><input type="range" min={-1} max={1} step={0.1} value={a.pes} onChange={(e) => posa({ pes: Number(e.target.value) })} /><span><small>{tr`Prim`}</small><small>{tr`Robust`}</small></span></label>
        <label className="regla"><b>{tr`Musculatura`}</b><input type="range" min={0} max={1} step={0.1} value={a.muscul} onChange={(e) => posa({ muscul: Number(e.target.value) })} /><span><small>{tr`Poca`}</small><small>{tr`Molta`}</small></span></label></Grup>}
      {part === 'cos' && <Grup><FilaInterruptor titol={tr`Guant`} valor={a.guant} onCanvi={(guant) => posa({ guant })} /><FilaInterruptor titol={tr`Jugo amb l'esquerra`} detall={tr`També es fa servir per analitzar el swing`} valor={!!perfil.esquerra} onCanvi={(esquerra) => void canviaPerfil({ esquerra })} /></Grup>}
      <Grup peu={tr`La bossa i els pals són els de la teva bossa, amb els seus colors.`}><Fila icona="bossa" titol={tr`La meva bossa`} a="/bossa" /><Fila icona="torna" titol={tr`Torna al golfista de sortida`} onClick={async () => { if (await pregunta({ titol: tr`Tornar al golfista de sortida?`, text: tr`Perdràs els canvis que hi has fet.`, accepta: tr`Torna-hi`, perill: true })) void canviaPerfil({ avatar: { ...AVATAR_INICIAL, sexe: a.sexe, cabell: a.sexe === 'd' ? 'cua' : AVATAR_INICIAL.cabell } }); }} /></Grup>
    </Pantalla>
  );
}
