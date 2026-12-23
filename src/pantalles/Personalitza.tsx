import type { Perfil, TargetaInici } from '../tipus';
import { canviaPerfil } from '../lib/bd';
import { tr } from '../lib/i18n';
import { FilaInterruptor, Grup, Pantalla, Segment } from '../ui/components';
import { Icona } from '../ui/Icona';

const TOTES: TargetaInici[] = ['jugar', 'preferits', 'temps', 'handicap', 'coach', 'rondes'];
const nomTargeta = (t: TargetaInici): string => ({ jugar: tr`Començar o continuar`, preferits: tr`Camps preferits`, temps: tr`El temps avui`, handicap: tr`Hàndicap i rondes`, rondes: tr`Últimes rondes`, coach: tr`Coach` })[t];
export const BLOCS_STATS = ['perdues', 'evolucio', 'resultat', 'distribucio', 'pars', 'joc', 'pals'] as const;
export const nomBloc = (b: (typeof BLOCS_STATS)[number]): string => ({ perdues: tr`On perdo cops`, evolucio: tr`Evolució`, resultat: tr`Resultat`, distribucio: tr`Distribució`, pars: tr`Par 3, 4 i 5`, joc: tr`Carrers, GIR i putts`, pals: tr`Distància per pal` })[b];

export function Personalitza({ perfil }: { perfil: Perfil }) {
  const ordre = [...perfil.inici, ...TOTES.filter((t) => !perfil.inici.includes(t))];
  const mou = (t: TargetaInici, d: number) => { const l = [...perfil.inici], i = l.indexOf(t), j = i + d; [l[i], l[j]] = [l[j]!, l[i]!]; void canviaPerfil({ inici: l }); };
  return (
    <Pantalla titol={tr`Personalitza`} enrereA="/ajustos">
      <Grup titol={tr`Què s'apunta a cada forat`} peu={perfil.detall === 'rapid' ? tr`Només els cops.` : perfil.detall === 'normal' ? tr`Cops, putts, carrer i penalitats.` : tr`Tot: cops, putts, carrer, green, búnquer, penalitats i pal de sortida.`}>
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Què s'apunta a cada forat`} opcions={[{ v: 'rapid', t: tr`Ràpid` }, { v: 'normal', t: tr`Normal` }, { v: 'detallat', t: tr`Detallat` }]} valor={perfil.detall} onCanvi={(detall) => void canviaPerfil({ detall })} /></span></div>
      </Grup>
      <Grup titol={tr`Pantalla d'inici`} peu={tr`Amaga el que no facis servir i canvia l'ordre amb les fletxes.`}>
        {ordre.map((t) => { const i = perfil.inici.indexOf(t); return (
          <div className="fila" key={t}>
            <label className="fila-cos" htmlFor={`i-${t}`}><b>{nomTargeta(t)}</b></label>
            {i >= 0 && <div className="pas"><button disabled={i === 0} onClick={() => mou(t, -1)} aria-label={tr`Puja ${nomTargeta(t)}`}><span style={{ display: 'grid', transform: 'rotate(-90deg)' }}><Icona nom="cap" mida={18} /></span></button><button disabled={i === perfil.inici.length - 1} onClick={() => mou(t, 1)} aria-label={tr`Baixa ${nomTargeta(t)}`}><span style={{ display: 'grid', transform: 'rotate(90deg)' }}><Icona nom="cap" mida={18} /></span></button></div>}
            <input id={`i-${t}`} type="checkbox" role="switch" className={'switch' in HTMLInputElement.prototype ? undefined : 'interruptor'} {...('switch' in HTMLInputElement.prototype ? { switch: '' } : {})} checked={i >= 0} onChange={(e) => void canviaPerfil({ inici: e.target.checked ? [...perfil.inici, t] : perfil.inici.filter((x) => x !== t) })} />
          </div>); })}
      </Grup>
      <Grup titol={tr`Estadístiques`}>
        {BLOCS_STATS.map((b) => <FilaInterruptor key={b} titol={nomBloc(b)} valor={!perfil.statsAmagades.includes(b)} onCanvi={(v) => void canviaPerfil({ statsAmagades: v ? perfil.statsAmagades.filter((x) => x !== b) : [...perfil.statsAmagades, b] })} />)}
      </Grup>
    </Pantalla>
  );
}
