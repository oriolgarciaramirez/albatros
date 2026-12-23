import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { bd, inicialitza } from './lib/bd';
import { arrel, enrere, useRuta, ves } from './lib/encaminador';
import { usePerfil } from './lib/ganxos';
import { Avis, Carregant, Estat, Pantalla, ProveidorAvisos } from './ui/components';
import { Icona, type NomIcona } from './ui/Icona';
import { Xarxa, XarxaMuda } from './ui/Xarxa';
import { Ajustos } from './pantalles/Ajustos';
import { Ajuda, Credits, Privacitat } from './pantalles/Textos';
import { Compte } from './pantalles/Compte';
import { Personalitza } from './pantalles/Personalitza';
import { BarraPartida, usePartides } from './ui/Partida';
import { MotorDirecte } from './ui/Directe';
import { Bossa } from './pantalles/Bossa';
import { CampNou } from './pantalles/CampNou';
import { Camps } from './pantalles/Camps';
import { Estadistiques } from './pantalles/Estadistiques';
import { FitxaCamp } from './pantalles/FitxaCamp';
import { Inici, Rondes } from './pantalles/Inici';
import { Joc } from './pantalles/Joc';
import { Jugadors } from './pantalles/Jugadors';
import { Jugar } from './pantalles/Jugar';
import { PrimerUs } from './pantalles/PrimerUs';
import { Obertura, type Presentacio } from './ui/Obertura';
import { RepteRebut, Reptes } from './pantalles/Reptes';
import { Ronda } from './pantalles/Ronda';
import { idioma, tr } from './lib/i18n';
import { comptesActius, sincronitzaAra, vigilaCanvis } from './lib/compte';
import { sessio } from './lib/sessio';

const Activitat = lazy(() => import('./pantalles/Activitat').then((m) => ({ default: m.Activitat }))), Directe = lazy(() => import('./pantalles/Activitat').then((m) => ({ default: m.Directe })));
const progres = () => import('./pantalles/Progres'), Compara = lazy(() => progres().then((m) => ({ default: m.Compara }))), MapaCops = lazy(() => progres().then((m) => ({ default: m.MapaCops }))), Objectius = lazy(() => progres().then((m) => ({ default: m.Objectius }))), PerForats = lazy(() => progres().then((m) => ({ default: m.PerForats })));
const Espera = <main className="pantalla"><Carregant /></main>;
const Golfista = lazy(() => import('./pantalles/Golfista'));
const Telemetre = lazy(() => import('./ui/Laser'));
const Coach = lazy(() => import('./pantalles/Coach'));
const pestanyes = (): { r: string; t: string; i: NomIcona }[] => [
  { r: '/', t: tr`Inici`, i: 'casa' }, { r: '/camps', t: tr`Camps`, i: 'mapa' }, { r: '/jugar', t: tr`Jugar`, i: 'bandera' }, { r: '/estadistiques', t: tr`Estadístiques`, i: 'grafic' }, { r: '/bossa', t: tr`Bossa`, i: 'bossa' },
];
const PARE: Record<string, string> = { '/camp-nou': '/camps', '/ronda': '/', '/rondes': '/', '/directe': '/jugar', '/ajustos': '/', '/jugadors': '/', '/golfista': '/', '/laser': '/', '/privacitat': '/', '/coach': '/estadistiques', '/reptes': '/estadistiques', '/repte': '/estadistiques' };

function Actualitzacio({ jugant }: { jugant: boolean }) {
  const { needRefresh: [cal], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_u, r) => { if (r) setInterval(() => { if (navigator.onLine && !document.hidden) void r.update().catch(() => {}); }, 60 * 60 * 1000); } });
  const obertes = useLiveQuery(() => bd.rondes.where('estat').equals('en_curs').toArray());
  const [fent, setFent] = useState(false);
  const actualitza = async () => {
    setFent(true);
    // A la primera sessió el service worker encara no controla la pàgina i ningú no la recarregaria: es fa aquí en qualsevol cas
    const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    void updateServiceWorker(true);
    const inici = Date.now();
    const id = setInterval(() => { if ((reg && !reg.waiting && reg.active?.state === 'activated') || Date.now() - inici > 5000) { clearInterval(id); location.reload(); } }, 250);
  };
  // Mai a mitja ronda. Una partida deixada en pausa fa dies no ha de bloquejar les actualitzacions
  if (!cal || jugant || !obertes || obertes.some((r) => Date.now() - Date.parse(r.data) < 12 * 36e5)) return null;
  return (
    <div style={{ position: 'fixed', zIndex: 40, left: 12, right: 12, bottom: `calc(var(--barra) + var(--sab) + ${obertes.length ? 88 : 22}px)`, maxWidth: 440, margin: '0 auto' }}>
      <div className="carta" style={{ boxShadow: 'var(--ombra)', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 10px 10px 16px' }}>
        <span style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>{tr`Hi ha una versió nova`}</b><br /><small style={{ color: 'var(--text2)' }}>{tr`Les teves dades es conserven.`}</small></span>
        <button className="boto petit" disabled={fent} onClick={actualitza}>{fent ? tr`Actualitzant…` : tr`Actualitza`}</button>
      </div>
    </div>
  );
}

export function App() {
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  const perfil = usePerfil();
  useEffect(() => {
    (async () => {
      // Compte obert però sense dades en aquest telèfon: primer es baixen, i només si no n'hi ha es crea un perfil nou
      if (sessio && comptesActius && !(await bd.perfil.get('jo'))) await sincronitzaAra(true);
      await inicialitza();
      vigilaCanvis();
    })().then(() => setEstat('llest'), () => setEstat('error'));
  }, []);
  const [llengua, setLlengua] = useState(idioma);
  useEffect(() => { const f = () => setLlengua(idioma()); addEventListener('idioma', f); return () => removeEventListener('idioma', f); }, []);
  const partides = usePartides();
  const [presentacio, setPresentacio] = useState<Presentacio | null>(null);
  useEffect(() => { const f = (e: Event) => setPresentacio((e as CustomEvent<Presentacio>).detail); addEventListener('presentacio', f); return () => removeEventListener('presentacio', f); }, []);
  const { parts, consulta, ruta } = useRuta();
  const configurat = perfil?.configurat;
  useEffect(() => { scrollTo(0, 0); }, [configurat]);
  // La primera vegada, el fons és el de l'arrencada: entre la icona i la presentació no hi ha cap flaix blanc
  useEffect(() => { if (configurat === undefined) return; document.documentElement.classList.toggle('estrena', !configurat); try { if (configurat) localStorage.setItem('estrenada', '1'); else localStorage.removeItem('estrenada'); } catch { /* mode privat */ } }, [configurat]);
  // Clar o fosc, el que tingui el telèfon
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const f = () => {
      const fosc = m.matches;
      document.documentElement.dataset.tema = fosc ? 'fosc' : 'clar';
      document.querySelectorAll('meta[name="theme-color"]').forEach((x) => x.setAttribute('content', fosc ? '#000000' : '#f1f3ef'));
    };
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);

  if (estat === 'error') return <Pantalla titol="Riu's Golf"><Estat icona="avis" titol={tr`No es poden obrir les dades`} text={tr`Potser el telèfon no té espai o el navegador és en mode privat. Tanca l'app i torna-la a obrir.`}><button className="boto petit" onClick={() => location.reload()}>{tr`Torna-ho a provar`}</button></Estat></Pantalla>;
  if (estat === 'carregant' || !perfil) return <main className="pantalla"><div style={{ height: '38dvh' }} /><Carregant text={tr`Obrint…`} /></main>;
  if (!perfil.configurat && parts[0] !== 'privacitat' && parts[0] !== 'repte' && parts[0] !== 'directe') return <ProveidorAvisos key={llengua}><PrimerUs perfil={perfil} /></ProveidorAvisos>;
  // Un repte s'ha de poder llegir abans de configurar res
  if (!perfil.configurat && parts[0] === 'repte') return <ProveidorAvisos key={llengua}><RepteRebut consulta={consulta} perfil={perfil} /></ProveidorAvisos>;
  if (!perfil.configurat && parts[0] === 'directe') return <ProveidorAvisos key={llengua}><Suspense fallback={Espera}><Directe key={parts[1] ?? ''} codi={parts[1] ?? null} /></Suspense></ProveidorAvisos>;
  const [a, b, c] = parts;
  const jugant = a === 'ronda' && c === 'joc';
  const cos = () => {
    switch (a) {
      case undefined: return <Inici perfil={perfil} />;
      case 'camps': return b ? <FitxaCamp key={b} id={b} perfil={perfil} /> : <Camps />;
      case 'camp-nou': return <CampNou />;
      case 'jugar': return <Jugar perfil={perfil} campInicial={consulta.get('camp')} />;
      case 'ronda': if (b) return jugant ? <Joc key={b} id={b} perfil={perfil} /> : c === 'activitat' ? <Activitat key={b} id={b} perfil={perfil} /> : <Ronda key={b} id={b} perfil={perfil} />; break;
      case 'directe': return <Directe key={b ?? ''} codi={b ?? null} perfil={perfil} />;
      case 'rondes': return <Rondes />;
      case 'estadistiques': return b === 'compara' ? <Compara key={consulta.get('a')} inicial={consulta.get('a')} /> : b === 'forats' ? <PerForats /> : b === 'mapa' ? <MapaCops /> : b === 'objectius' ? <Objectius perfil={perfil} /> : <Estadistiques perfil={perfil} />;
      case 'bossa': return <Bossa perfil={perfil} />;
      case 'ajustos': return b === 'credits' || b === 'fonts' ? <Credits /> : b === 'compte' ? <Compte /> : b === 'personalitza' ? <Personalitza perfil={perfil} /> : b === 'ajuda' ? <Ajuda nom={perfil.nom} /> : <Ajustos perfil={perfil} />;
      case 'coach': return <Suspense fallback={<main className="pantalla"><Carregant /></main>}><Coach perfil={perfil} parts={parts.slice(1)} consulta={consulta} /></Suspense>;
      case 'reptes': return <Reptes perfil={perfil} />;
      case 'repte': return <RepteRebut consulta={consulta} perfil={perfil} />;
      case 'golfista': return <Suspense fallback={<main className="pantalla"><Carregant /></main>}><Golfista perfil={perfil} /></Suspense>;
      case 'laser': return <Suspense fallback={Espera}><Telemetre perfil={perfil} tanca={() => enrere('/')} /></Suspense>;
      case 'jugadors': return <Jugadors />;
      case 'privacitat': return <Privacitat />;
    }
    return <Pantalla titol={tr`No hi ha res aquí`} enrereA="/"><Avis to="info">{tr`L'enllaç no porta a cap pantalla de l'app.`}</Avis></Pantalla>;
  };
  const activa = PARE[arrel(ruta)] ?? arrel(ruta);
  // A l'inici, la portada ja porta a la partida: dos accessos iguals fan nosa
  const oberta = !jugant && !(a === undefined && perfil.inici.includes('jugar')) ? partides?.[0] : undefined;
  return (
    <ProveidorAvisos key={llengua}>
      <div key={ruta.split('?')[0]} className={oberta ? 'amb-partida' : undefined}><Xarxa clau={ruta}><Suspense fallback={Espera}>{cos()}</Suspense></Xarxa></div>
      {oberta && <XarxaMuda key={oberta.id}><BarraPartida r={oberta} perfil={perfil} /></XarxaMuda>}
      {!jugant && (
        <nav className="pestanyes" aria-label={tr`Seccions`}>
          {pestanyes().map((p) => <a key={p.r} href={'#' + p.r} aria-current={activa === p.r ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (ruta === p.r) scrollTo({ top: 0, behavior: 'smooth' }); else ves(p.r); }}><Icona nom={p.i} mida={25} /><span>{p.t}</span></a>)}
        </nav>
      )}
      <Actualitzacio jugant={jugant} />
      {presentacio && <Obertura {...presentacio} onFet={() => setPresentacio(null)} />}
      <XarxaMuda><MotorDirecte /></XarxaMuda>
    </ProveidorAvisos>
  );
}
