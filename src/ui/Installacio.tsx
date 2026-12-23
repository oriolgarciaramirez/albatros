import { useEffect, useState, type ReactNode } from 'react';
import { esIos } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import { botoSafari, dinsDunaApp, esAndroid, estatInstalacio, installa } from '../lib/installa';
import { Avis } from './components';
import { Icona } from './Icona';

/** Els passos, amb un telèfon dibuixat que ensenya on s'ha de tocar a cada un */
export function Installacio() {
  const ua = navigator.userAgent, android = esAndroid(ua), safari = botoSafari(ua), [estat, setEstat] = useState(estatInstalacio), [pas, setPas] = useState(0), [sol, setSol] = useState(true), [copiat, setCopiat] = useState(false);
  useEffect(() => { const f = () => setEstat(estatInstalacio()); addEventListener('installacio', f); return () => removeEventListener('installacio', f); }, []);
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => { if (!sol || quiet) return; // Mentre la presentació tapa la pantalla, els passos esperen: així es comencen a veure pel primer
    const id = setInterval(() => { if (!document.querySelector('.obertura')) setPas((p) => (p + 1) % 3); }, 2800); return () => clearInterval(id); }, [sol, quiet]);
  const icona = `${import.meta.env.BASE_URL}icona-192.png`;

  if (estat === 'feta') return <div className="instal-feta" role="status"><img src={icona} alt="" /><b>{tr`Instal·lada.`}</b><p>{tr`Obre Riu's Golf des de la icona nova.`}</p></div>;
  if (dinsDunaApp(ua)) return (
    <>
      <Avis to="info">{tr`Aquesta finestra és dins d'una altra app i no deixa instal·lar. Copia l'enllaç i obre'l amb Safari o Chrome.`}</Avis>
      <button type="button" className="boto" style={{ margin: '14px 0 22px' }} onClick={() => void navigator.clipboard?.writeText(location.origin + import.meta.env.BASE_URL).then(() => setCopiat(true), () => {})}>{copiat ? tr`Enllaç copiat` : tr`Copia l'enllaç`}</button>
      <p className="nota" style={{ textAlign: 'center', marginBottom: 18, overflowWrap: 'anywhere' }}>{location.host + import.meta.env.BASE_URL}</p>
    </>
  );
  if (estat === 'oferta') return <button type="button" className="boto instal-ara" onClick={() => void installa()}><Icona nom="baixa" />{tr`Instal·la Riu's Golf`}</button>;

  const passos: ReactNode[] = android ? [
    <>{tr`A Chrome, prem el menú`} <b>⋮</b>.</>,
    <>{tr`Tria`} <b>{tr`Instal·la l'aplicació`}</b> {tr`o bé`} <b>{tr`Afegeix a la pantalla d'inici`}</b>.</>,
    <>{tr`Confirma i obre l'app des de la icona nova.`}</>,
  ] : safari === 'punts' ? [
    <>{tr`Prem`} <b>•••</b> {tr`i després`} <b>{tr`Comparteix`}</b> <Icona nom="comparteix" mida={20} />.</>,
    <>{tr`Tria`} <b>{tr`Afegeix a la pantalla d'inici`}</b>. {tr`Potser has de desplaçar la llista cap avall.`}</>,
    <>{tr`Prem`} <b>{tr`Afegeix`}</b> {tr`i obre l'app des de la icona nova.`}</>,
  ] : [
    <>{tr`A Safari, prem`} <b>{tr`Comparteix`}</b> <Icona nom="comparteix" mida={20} />. {tr`Si no el veus, prem abans el botó dels tres punts.`}</>,
    <>{tr`Tria`} <b>{tr`Afegeix a la pantalla d'inici`}</b>. {tr`Potser has de desplaçar la llista cap avall.`}</>,
    <>{tr`Prem`} <b>{tr`Afegeix`}</b> {tr`i obre l'app des de la icona nova.`}</>,
  ];
  return (
    <>
      {!esIos() && !android && <div style={{ marginBottom: 14 }}><Avis to="info">{tr`Aquests passos són per a l'iPhone. Obre aquesta mateixa adreça amb Safari al telèfon.`}</Avis></div>}
      <div className={`maqueta p${pas}`} aria-hidden>
        <div className="maq-web" key={`w${pas}`}>
          <img src={icona} alt="" /><i /><i />
          <div className="maq-barra"><span className="maq-adreca">{location.hostname.split('.').slice(-2).join('.')}</span><span className="maq-boto">{android ? '⋮' : safari === 'punts' ? '•••' : <Icona nom="comparteix" mida={20} />}</span><span className="maq-dit" /></div>
        </div>
        <div className="maq-full">
          <i /><div className="maq-fila tria"><span>{android ? tr`Instal·la l'aplicació` : tr`Afegeix a la pantalla d'inici`}</span><b>+</b><span className="maq-dit" /></div><i /><i />
        </div>
        <div className="maq-inici">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}<figure><img src={icona} alt="" /><figcaption>Riu's Golf</figcaption><span className="maq-dit" /></figure></div>
      </div>
      <ol className="passos vius">
        {passos.map((p, i) => <li key={i} className={pas === i ? 'ara' : ''} onClick={() => { setSol(false); setPas(i); }}><span>{p}</span></li>)}
      </ol>
      {safari && <div className={`aqui ${safari}`} aria-hidden><span>{tr`Comença aquí`}</span><i /></div>}
    </>
  );
}
