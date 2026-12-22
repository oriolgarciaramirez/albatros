import type { Perfil, Pal, Ronda } from '../tipus';
import { nomPal } from '../lib/bd';
import { escala, MIN_COPS_ELLIPSE, type DadesPal } from '../lib/cops';
import { converteix, dist, fins1, nombre } from '../lib/format';
import { tr } from '../lib/i18n';
import { textDescart } from './Cops';
import { Avis, Fila, Grup } from './components';

const loft = (x: number) => `${fins1(x)}°`;
/** Si se saben els dos lofts, una frase que ajuda a entendre el buit o el solapament. Entre pals seguits n'hi sol haver 3 o 4 graus. */
function perLoft(a: Pal, b: Pal, buit: boolean): string {
  if (a.loft === null || b.loft === null) return '';
  const d = b.loft - a.loft, base = tr`Els lofts són ${loft(a.loft)} i ${loft(b.loft)}.`;
  if (d <= 0) return ` ${base} ${tr`El que hauria de ser més curt té el mateix loft o menys: comprova'ls.`}`;
  if (buit) return ` ${base} ${d > 6 ? tr`Hi ha ${loft(d)} de diferència, i això ja explica bona part del buit.` : tr`Els lofts s'assemblen: el buit deu venir del contacte o de la velocitat, i val la pena tornar-ho a mesurar.`}`;
  return ` ${base} ${d >= 3 ? tr`Els lofts són prou diferents: si et fan el mateix, potser el llarg no el piques prou net o prou ràpid.` : tr`Són gairebé el mateix loft, i per això se solapen.`}`;
}

/** Escala de distàncies de la bossa, amb els buits i els solapaments entre pals. */
export function Escala({ pals, rondes, perfil }: { pals: Pal[]; rondes: Ronda[]; perfil: Perfil }) {
  const { esglaons, salts, sense } = escala(pals, rondes), u = perfil.unitat;
  if (esglaons.length < 2) return <Grup titol={tr`Distàncies de la bossa`}><Fila icona="regle" titol={tr`Encara falten dades`} detall={tr`Mesura 5 cops amb dos pals o més, o escriu-ne la distància declarada, i veuràs els buits entre pals.`} /></Grup>;
  const max = esglaons[0]!.metres, buits = salts.filter((s) => s.tipus === 'buit').sort((a, b) => b.metres - a.metres), sols = salts.filter((s) => s.tipus === 'solapament').sort((a, b) => a.metres - b.metres);
  return (
    <Grup titol={tr`Distàncies de la bossa`} peu={<>{tr`Barra plena: mesurada, típica dels teus cops. Barra clara: declarada per tu.`} {tr`Buit: més de ${dist(20, u)} entre un pal i el següent. Solapament: menys de ${dist(6, u)}.`} {sense.length > 0 && tr`Sense dades: ${sense.map(nomPal).join(', ')}.`}</>} farcit>
      <div className="escala">
        {esglaons.map((e, i) => {
          const s = salts[i];
          return (
            <div key={e.pal.id}>
              <div className="escala-pal"><span>{nomPal(e.pal)}</span><i className={e.mesurat ? '' : 'declarada'} style={{ width: `${(e.metres / max) * 100}%` }} /><b>{dist(e.metres, u)}</b></div>
              {s && s.tipus !== 'be' && <p className={`salt ${s.tipus}`}>{s.tipus === 'buit' ? tr`Buit de ${dist(s.metres, u)}` : tr`Solapament: només ${dist(Math.max(0, s.metres), u)}`}</p>}
            </div>
          );
        })}
      </div>
      {/* Els altres ja es veuen a l'escala: aquí només s'explica el més gran de cada mena */}
      {buits.slice(0, 1).map((s) => <Avis key={s.curt.pal.id}>{tr`Entre ${nomPal(s.llarg.pal)} i ${nomPal(s.curt.pal)} hi ha ${dist(s.metres, u)}. Per a les distàncies del mig, fes un cop suau amb el llarg o entrena un tres quarts.`}{perLoft(s.llarg.pal, s.curt.pal, true)}</Avis>)}
      {sols.slice(0, 1).map((s) => <Avis to="info" key={s.curt.pal.id}>{tr`${nomPal(s.llarg.pal)} i ${nomPal(s.curt.pal)} et fan gairebé el mateix. Si has de treure un pal, un dels dos és candidat, llevat que el facis servir per a un altre tipus de cop.`}{perLoft(s.llarg.pal, s.curt.pal, false)}</Avis>)}
      {!buits.length && !sols.length && <p className="nota" style={{ marginTop: 10 }}>{tr`Cap buit ni solapament entre els pals amb distància.`}</p>}
    </Grup>
  );
}

/** Cops d'un pal vistos des de dalt: amunt, llargada; als costats, desviació de l'objectiu. */
export function Nuvol({ d, perfil }: { d: DadesPal; perfil: Perfil }) {
  const e = d.ellipse, u = perfil.unitat;
  if (!e) return d.bons ? <p className="nota" style={{ margin: '0 4px 16px' }}>{tr`L'el·lipse de dispersió surt amb ${MIN_COPS_ELLIPSE} cops bons cap a un objectiu conegut. En tens ${d.punts.length}.`}</p> : null;
  const l = d.punts.map((p) => p.llarg), c = d.punts.map((p) => Math.abs(p.costat));
  const y0 = Math.min(...l, e.llarg - e.a) - 6, y1 = Math.max(...l, e.llarg + e.a) + 6, x1 = Math.max(12, ...c, Math.abs(e.costat) + e.b) + 6;
  const W = 300, k = Math.min(W / (2 * x1), 260 / (y1 - y0)), H = (y1 - y0) * k, X = (x: number) => W / 2 + x * k, Y = (y: number) => (y1 - y) * k;
  const pas = [5, 10, 20, 50].find((p) => (y1 - y0) / p <= 6) ?? 100, reixa = [];
  for (let g = Math.ceil(converteix(y0, u) / pas) * pas; g <= converteix(y1, u); g += pas) reixa.push(g);
  const m = (g: number) => (u === 'yd' ? g * 0.9144 : g);
  return (
    <figure className="carta farcit grup" style={{ margin: '0 0 20px' }}>
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="nuvol" role="img" aria-label={tr`${d.punts.length} cops. Desviació mitjana de ${dist(Math.abs(e.costat), u)} ${e.costat >= 0 ? tr`a la dreta` : tr`a l'esquerra`}`}>
        {reixa.map((g) => <g key={g}><line x1="0" x2={W} y1={Y(m(g))} y2={Y(m(g))} className="reixa" /><text x="2" y={Y(m(g)) - 3}>{nombre(g)}</text></g>)}
        <line x1={W / 2} x2={W / 2} y1="0" y2={H} className="eix" />
        <ellipse cx={X(e.costat)} cy={Y(e.llarg)} rx={e.a * k} ry={e.b * k} transform={`rotate(${-(90 - (e.angle * 180) / Math.PI)} ${X(e.costat)} ${Y(e.llarg)})`} />
        {d.punts.map((p, i) => <circle key={i} cx={X(p.costat)} cy={Y(p.llarg)} r="3.6" />)}
      </svg>
      <figcaption className="nota">{tr`Vist des de dalt: la línia vertical és cap on apuntaves. L'el·lipse recull uns 3 de cada 4 cops.`} {Math.abs(e.costat) >= 3 ? e.costat > 0 ? tr`De mitjana et vas ${dist(e.costat, u)} a la dreta.` : tr`De mitjana et vas ${dist(-e.costat, u)} a l'esquerra.` : tr`De mitjana vas recte.`}</figcaption>
    </figure>
  );
}
export function Descartats({ d, perfil }: { d: DadesPal; perfil: Perfil }) {
  if (!d.descartats.length) return null;
  return <Grup titol={tr`Lectures que no compten`} peu={tr`Les pots canviar des de la ronda, a Cops mesurats.`}>{d.descartats.slice(0, 8).map((x) => <Fila key={x.cop.id} titol={dist(x.metres, perfil.unitat)} detall={textDescart(x.descart!)} />)}</Grup>;
}
