import { useLiveQuery } from 'dexie-react-hooks';
import type { Perfil } from '../tipus';
import { bd } from '../lib/bd';
import { ves } from '../lib/encaminador';
import { dataHora } from '../lib/format';
import { tr } from '../lib/i18n';
import { historial, jocs } from '../lib/jocs';
import { onPerdoCops, textArea } from '../lib/partida';
import { Avis, Fila, Grup, Pantalla } from '../ui/components';
import { Icona } from '../ui/Icona';
import { rondesAcabades } from './Inici';
import { Escalfament, JocPractica, Metronom, PlaSetmanal, Rutina } from './coach/Practica';
import { Compara, nomVista, SwingDetall, SwingNou } from './coach/Swing';

export default function Coach({ perfil, parts, consulta }: { perfil: Perfil; parts: string[]; consulta: URLSearchParams }) {
  const [a, b] = parts;
  switch (a) {
    case 'nou': return <SwingNou perfil={perfil} />;
    case 'swing': return <SwingDetall key={b} id={b ?? ''} perfil={perfil} />;
    case 'compara': return <Compara inicial={consulta.get('a')} />;
    case 'pla': return <PlaSetmanal perfil={perfil} />;
    case 'escalfament': return <Escalfament />;
    case 'rutina': return <Rutina perfil={perfil} />;
    case 'metronom': return <Metronom />;
    case 'joc': return <JocPractica key={b} id={b ?? ''} perfil={perfil} />;
  }
  return <Portada />;
}
function Portada() {
  const videos = useLiveQuery(() => bd.videos.orderBy('quan').reverse().toArray()), rs = useLiveQuery(rondesAcabades), pr = useLiveQuery(() => bd.practiques.toArray()) ?? [];
  const an = rs ? onPerdoCops(rs.slice(0, 10)) : null, pitjor = an && an.forats >= 18 ? an.perdues[0] : undefined;
  return (
    <Pantalla titol={tr`Coach`} enrereA="/estadistiques" subtitol={tr`Un ajudant amb regles fixes que corre al teu telèfon. No és un professor.`}>
      <section className="grup"><h2>{tr`El meu swing`}</h2>
        {videos?.length ? <div className="tira videos" style={{ paddingInline: 'var(--marge)' }}><button className="nou" onClick={() => ves('/coach/nou')}><Icona nom="video" mida={28} />{tr`Vídeo nou`}</button>{videos.map((v) => <a key={v.id} href={`#/coach/swing/${v.id}`} onClick={(e) => { e.preventDefault(); ves(`/coach/swing/${v.id}`); }}>{v.mini ? <img src={v.mini} alt="" /> : <Icona nom="video" />}<b>{nomVista(v.vista)}</b><small>{dataHora(v.quan)}</small></a>)}</div>
          : <button className="boto" onClick={() => ves('/coach/nou')}><Icona nom="video" mida={20} />{tr`Grava o tria un vídeo`}</button>}
        {(videos?.length ?? 0) > 1 && <button className="boto suau" style={{ marginTop: 10 }} onClick={() => ves('/coach/compara')}><Icona nom="capes" mida={20} />{tr`Compara dos vídeos`}</button>}
      </section>
      <Grup titol={tr`Entrenar`}>
        <Fila icona="calendari" titol={tr`Pla de la setmana`} detall={pitjor && pitjor.cops > 0 ? tr`Ara toca més: ${textArea(pitjor.area).nom.toLowerCase()}` : tr`S'adapta a les teves estadístiques`} a="/coach/pla" />
        <Fila icona="rellotge" titol={tr`Escalfament abans de jugar`} detall={tr`10, 20 o 30 minuts`} a="/coach/escalfament" />
        <Fila icona="fet" titol={tr`Rutina abans del cop`} detall={tr`Passos i cronòmetre`} a="/coach/rutina" />
        <Fila icona="grafic" titol={tr`Metrònom`} detall={tr`Tempo de swing i de putt`} a="/coach/metronom" />
      </Grup>
      {(['putts', 'curt'] as const).map((ar) => <Grup key={ar} titol={ar === 'putts' ? tr`Jocs de putt` : tr`Jocs d'approach`}>{jocs().filter((j) => j.area === ar).map((j) => { const h = historial(j, pr); return <Fila key={j.id} icona="trofeu" titol={j.nom} detall={j.text} valor={h.millor === null ? undefined : <span className="xifra">{h.millor}</span>} a={`/coach/joc/${j.id}`} />; })}</Grup>)}
      <Avis to="info" icona="info">{tr`Els consells són generals i no substitueixen un professional del golf ni de la salut.`}</Avis>
    </Pantalla>
  );
}
