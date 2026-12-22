import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { bd, inicialitza } from './lib/bd';
import { arrel, useRuta, ves } from './lib/encaminador';
import { nouId } from './lib/format';
import { usePerfil } from './lib/ganxos';
import { Avis, Carregant, Estat, Pantalla, ProveidorAvisos } from './ui/components';
import { Icona, type NomIcona } from './ui/Icona';
import { Xarxa } from './ui/Xarxa';
import { Ajustos, Fonts } from './pantalles/Ajustos';
import { Bossa } from './pantalles/Bossa';
import { CampNou } from './pantalles/CampNou';
import { Camps } from './pantalles/Camps';
import { Estadistiques } from './pantalles/Estadistiques';
import { FitxaCamp } from './pantalles/FitxaCamp';
import { Inici, Rondes } from './pantalles/Inici';
import { Joc } from './pantalles/Joc';
import { Jugar } from './pantalles/Jugar';
import { PrimerUs } from './pantalles/PrimerUs';
import { Ronda } from './pantalles/Ronda';

const PESTANYES: { r: string; t: string; i: NomIcona }[] = [
  { r: '/', t: 'Inici', i: 'casa' }, { r: '/camps', t: 'Camps', i: 'mapa' }, { r: '/jugar', t: 'Jugar', i: 'bandera' }, { r: '/estadistiques', t: 'Estadístiques', i: 'grafic' }, { r: '/bossa', t: 'Bossa', i: 'bossa' },
];
const PARE: Record<string, string> = { '/camp-nou': '/camps', '/ronda': '/', '/rondes': '/', '/ajustos': '/' };

function Actualitzacio({ jugant }: { jugant: boolean }) {
  const { needRefresh: [cal], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_u, r) => { if (r) setInterval(() => { if (navigator.onLine && !document.hidden) void r.update().catch(() => {}); }, 60 * 60 * 1000); } });
  const enCurs = useLiveQuery(() => bd.rondes.where('estat').equals('en_curs').count());
  const [fent, setFent] = useState(false);
  const actualitza = async () => {
    setFent(true);
    // A la primera sessió el service worker encara no controla la pàgina i ningú no la recarregaria: es fa aquí en qualsevol cas
    const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    void updateServiceWorker(true);
    const inici = Date.now();
    const id = setInterval(() => { if ((reg && !reg.waiting && reg.active?.state === 'activated') || Date.now() - inici > 5000) { clearInterval(id); location.reload(); } }, 250);
  };
  // Mai a mitja ronda: la versió nova s'espera fins que s'acabi
  if (!cal || jugant || enCurs === undefined || enCurs > 0) return null;
  return (
    <div style={{ position: 'fixed', zIndex: 40, left: 12, right: 12, bottom: 'calc(var(--barra) + var(--sab) + 22px)', maxWidth: 440, margin: '0 auto' }}>
      <div className="carta" style={{ boxShadow: 'var(--ombra)', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 10px 10px 16px' }}>
        <span style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>Hi ha una versió nova</b><br /><small style={{ color: 'var(--text2)' }}>Les teves dades es conserven.</small></span>
        <button className="boto petit" disabled={fent} onClick={actualitza}>{fent ? 'Actualitzant…' : 'Actualitza'}</button>
      </div>
    </div>
  );
}

export function App() {
  const [estat, setEstat] = useState<'carregant' | 'llest' | 'error'>('carregant');
  useEffect(() => { inicialitza(nouId).then(() => setEstat('llest'), () => setEstat('error')); }, []);
  const perfil = usePerfil();
  const { parts, consulta, ruta } = useRuta();
  const configurat = perfil?.configurat;
  useEffect(() => { scrollTo(0, 0); }, [configurat]);
  const tema = perfil?.tema ?? 'auto';
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const f = () => {
      const fosc = tema === 'fosc' || (tema === 'auto' && m.matches);
      document.documentElement.dataset.tema = fosc ? 'fosc' : 'clar';
      document.querySelectorAll('meta[name="theme-color"]').forEach((x) => x.setAttribute('content', fosc ? '#000000' : '#f1f3ef'));
    };
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [tema]);

  if (estat === 'error') return <Pantalla titol="Albatros"><Estat icona="avis" titol="No es poden obrir les dades" text="Potser el telèfon no té espai o el navegador és en mode privat. Tanca l'app i torna-la a obrir."><button className="boto petit" onClick={() => location.reload()}>Torna-ho a provar</button></Estat></Pantalla>;
  if (estat === 'carregant' || !perfil) return <main className="pantalla"><div style={{ height: '38dvh' }} /><Carregant text="" /></main>;
  if (!perfil.configurat) return <PrimerUs perfil={perfil} />;
  const [a, b, c] = parts;
  const jugant = a === 'ronda' && c === 'joc';
  const cos = () => {
    switch (a) {
      case undefined: return <Inici perfil={perfil} />;
      case 'camps': return b ? <FitxaCamp key={b} id={b} perfil={perfil} /> : <Camps />;
      case 'camp-nou': return <CampNou />;
      case 'jugar': return <Jugar perfil={perfil} campInicial={consulta.get('camp')} />;
      case 'ronda': if (b) return jugant ? <Joc key={b} id={b} perfil={perfil} /> : <Ronda key={b} id={b} perfil={perfil} />; break;
      case 'rondes': return <Rondes />;
      case 'estadistiques': return <Estadistiques perfil={perfil} />;
      case 'bossa': return <Bossa perfil={perfil} />;
      case 'ajustos': return b === 'fonts' ? <Fonts /> : <Ajustos perfil={perfil} />;
    }
    return <Pantalla titol="No hi ha res aquí" enrereA="/"><Avis to="info">L'enllaç no porta a cap pantalla d'Albatros.</Avis></Pantalla>;
  };
  const activa = PARE[arrel(ruta)] ?? arrel(ruta);
  return (
    <ProveidorAvisos>
      <div key={ruta.split('?')[0]}><Xarxa clau={ruta}>{cos()}</Xarxa></div>
      {!jugant && (
        <nav className="pestanyes" aria-label="Seccions">
          {PESTANYES.map((p) => <a key={p.r} href={'#' + p.r} aria-current={activa === p.r ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (ruta === p.r) scrollTo({ top: 0, behavior: 'smooth' }); else ves(p.r); }}><Icona nom={p.i} mida={25} /><span>{p.t}</span></a>)}
        </nav>
      )}
      <Actualitzacio jugant={jugant} />
    </ProveidorAvisos>
  );
}
