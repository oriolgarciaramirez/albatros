import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useState } from 'react';
import type { Avatar, Perfil } from '../tipus';
import type { Gest } from '../avatar/figura';
import { avatarDe, AVATAR_INICIAL } from '../avatar/tipus';
import { bd, canviaPerfil } from '../lib/bd';
import { tr } from '../lib/i18n';
import { ambGrafica, opcionsFigura, useRetrat } from '../lib/retrats';
import { Carregant, Fila, FilaInterruptor, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { Mostres } from '../ui/Mostres';

const Golfista3D = lazy(() => import('../ui/Golfista3D'));
const PELLS = ['#f6d3bd', '#e0ab88', '#c98f6a', '#8d5a3a', '#4a2c1c'], CABELL = ['#16100d', '#3a2618', '#7a4b22', '#d9b36a', '#8f8f8f'], ROBA = ['#14543a', '#1b2a4a', '#1f6fd6', '#c0392b', '#f4f4ef', '#16191c'], PANTALONS = ['#e9e3d3', '#f4f4ef', '#5b6268', '#1b2a4a', '#16191c'];
type Part = 'cara' | 'roba';

/** El golfista de l'usuari: es personalitza en viu i es desa sol. */
export default function Golfista({ perfil }: { perfil: Perfil }) {
  const pals = useLiveQuery(() => bd.pals.toArray()), poster = useRetrat('inici', perfil), a = avatarDe(perfil);
  const [part, setPart] = useState<Part>('cara'), [gest, setGest] = useState<{ g: Gest; n: number }>({ g: 'repos', n: 0 }), [llest, setLlest] = useState(false), [falla, setFalla] = useState(false), [plana, setPlana] = useState(() => !ambGrafica());
  const { pregunta } = useAvisos();
  const posa = (c: Partial<Avatar>) => void canviaPerfil({ avatar: { ...a, ...c } }), color = (k: keyof Avatar['colors']) => (c: string) => posa({ colors: { ...a.colors, [k]: c, ...(k === 'polo' ? { coll: c } : {}) } });
  const fes = (g: Gest) => { scrollTo({ top: 0, behavior: 'smooth' }); setGest({ g, n: gest.n + 1 }); }, viu = !plana && !falla;
  const T = <V extends string>(etiqueta: string, valor: V, k: keyof Avatar, op: { v: V; t: string }[]) => <div className="tria-avatar"><b>{etiqueta}</b><div className="opcions" role="radiogroup" aria-label={etiqueta}>{op.map((o) => <button key={o.v} type="button" role="radio" aria-checked={valor === o.v} onClick={() => posa({ [k]: o.v } as Partial<Avatar>)}>{o.t}</button>)}</div></div>;
  return (
    <Pantalla titol={tr`El meu golfista`} enrereA="/">
      <div className="escenari">
        {(!viu || !llest) && (poster ? <img src={poster} alt={tr`El teu golfista`} /> : <Carregant text={tr`Vestint el golfista…`} />)}
        {viu && pals && <div className="escenari-3d" style={{ opacity: llest ? 1 : 0 }}><Suspense fallback={null}><Golfista3D opcions={opcionsFigura(perfil, pals)} pla={part === 'cara' ? 'bust' : 'cos'} gest={gest} llest={() => setLlest(true)} error={() => { setFalla(true); setLlest(false); }} /></Suspense></div>}
        <div className="escenari-peu">{viu ? <button className="rodo ample" disabled={!llest} onClick={() => { setPart('roba'); fes('celebra'); }}><Icona nom="trofeu" mida={16} />{tr`Birdie!`}</button> : <button className="rodo ample" onClick={() => { setFalla(false); setPlana(false); }}><Icona nom="cub" mida={16} />{tr`Veure'l en 3D`}</button>}</div>
      </div>
      {falla && <p className="nota">{tr`Aquest telèfon no el pot moure en 3D ara mateix. Els canvis es veuen igualment a la imatge.`}</p>}
      <Segment bloc etiqueta={tr`Què vols canviar`} valor={part} onCanvi={setPart} opcions={[{ v: 'cara', t: tr`Cara` }, { v: 'roba', t: tr`Roba` }]} />
      {part === 'cara' && <Grup farcit>{T(tr`Figura`, a.sexe, 'sexe', [{ v: 'h', t: tr`Home` }, { v: 'd', t: tr`Dona` }])}<Mostres titol={tr`To de pell`} valor={a.pell} onCanvi={(pell) => posa({ pell })} colors={PELLS} lliure={false} />
        {T(tr`Cabell`, a.cabell, 'cabell', [{ v: 'rapat', t: tr`Rapat` }, { v: 'curt', t: tr`Curt` }, { v: 'pentinat', t: tr`Pentinat` }, { v: 'mitja', t: tr`Mitja melena` }, { v: 'cua', t: tr`Cua` }])}<Mostres titol={tr`Color del cabell`} valor={a.colorCabell} onCanvi={(colorCabell) => posa({ colorCabell })} colors={CABELL} lliure={false} />
        {a.sexe === 'h' && T(tr`Barba`, a.barba, 'barba', [{ v: 'cap', t: tr`Sense` }, { v: 'curta', t: tr`Curta` }, { v: 'plena', t: tr`Plena` }])}</Grup>}
      {part === 'roba' && <Grup farcit><Mostres titol={tr`Polo`} valor={a.colors.polo} onCanvi={color('polo')} colors={ROBA} lliure={false} /><Mostres titol={tr`Pantalons`} valor={a.colors.pantalo} onCanvi={color('pantalo')} colors={PANTALONS} lliure={false} />{T(tr`Al cap`, a.barret, 'barret', [{ v: 'cap', t: tr`Res` }, { v: 'gorra', t: tr`Gorra` }])}</Grup>}
      <Grup><FilaInterruptor titol={tr`Jugo amb l'esquerra`} detall={tr`També es fa servir per analitzar el swing`} valor={!!perfil.esquerra} onCanvi={(esquerra) => void canviaPerfil({ esquerra })} /></Grup>
      <Grup peu={tr`La bossa i els pals són els de la teva bossa, amb els seus colors.`}><Fila icona="bossa" titol={tr`La meva bossa`} a="/bossa" /><Fila icona="torna" titol={tr`Torna al golfista de sortida`} onClick={async () => { if (await pregunta({ titol: tr`Tornar al golfista de sortida?`, text: tr`Perdràs els canvis que hi has fet.`, accepta: tr`Torna-hi`, perill: true })) void canviaPerfil({ avatar: { ...AVATAR_INICIAL, sexe: a.sexe, cabell: a.sexe === 'd' ? 'cua' : AVATAR_INICIAL.cabell } }); }} /></Grup>
    </Pantalla>
  );
}
