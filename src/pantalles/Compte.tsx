import { useEffect, useRef, useState, type FormEvent } from 'react';
import { canvisSensePujar, comptesActius, esborraCompte, hiHaDadesConvidat, obreCompte, recuperaClau, sincronitzaAra, tancaCompte, textErrorCompte, TEXT_ESTAT, tornaAEntrar, useEstatSinc } from '../lib/compte';
import { ves } from '../lib/encaminador';
import { dataHora, plural } from '../lib/format';
import { tr } from '../lib/i18n';
import { sessio } from '../lib/sessio';
import { Avis, Fila, FilaInterruptor, Full, Grup, Pantalla, Segment, useAvisos } from '../ui/components';

type Mode = 'registra' | 'entra';
export function FormCompte({ inicial }: { inicial: Mode }) {
  const [mode, setMode] = useState<Mode>(inicial);
  const [correu, setCorreu] = useState('');
  const [clau, setClau] = useState('');
  const [veu, setVeu] = useState(false);
  const [hiHa, setHiHa] = useState(false);
  const [passa, setPassa] = useState(true);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [fent, setFent] = useState(false);
  useEffect(() => { void hiHaDadesConvidat().then(setHiHa); }, []);
  const envia = async (e: FormEvent) => {
    e.preventDefault();
    setErr(''); setInfo('');
    if (!/^\S+@\S+\.\S+$/.test(correu.trim())) { setErr(tr`Aquest correu no és vàlid.`); return; }
    if (mode === 'registra' && clau.length < 8) { setErr(tr`La contrasenya és massa curta. Posa'n una de 8 caràcters o més.`); return; }
    setFent(true);
    // Si va bé, l'app es recarrega amb el compte obert
    try { await obreCompte(mode, correu, clau, hiHa && passa); } catch (x) { setErr(textErrorCompte(x)); setFent(false); }
  };
  const recupera = async () => {
    setErr(''); setInfo('');
    if (!correu.trim()) { setErr(tr`Escriu primer el teu correu.`); return; }
    try { await recuperaClau(correu); setInfo(tr`Si hi ha un compte amb aquest correu, rebràs un missatge per posar una contrasenya nova. Mira també al correu brossa.`); } catch (x) { setErr(textErrorCompte(x)); }
  };
  return (
    <form onSubmit={envia} noValidate>
      <Segment bloc etiqueta={tr`Compte`} opcions={[{ v: 'registra', t: tr`Crea un compte` }, { v: 'entra', t: tr`Ja en tinc` }]} valor={mode} onCanvi={(m) => { setMode(m); setErr(''); setInfo(''); }} />
      <div className="carta" style={{ marginBottom: 12 }}>
        <input className="camp-form" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder={tr`Correu electrònic`} aria-label={tr`Correu electrònic`} value={correu} onChange={(e) => setCorreu(e.target.value)} />
        <input className="camp-form" type={veu ? 'text' : 'password'} name="password" autoComplete={mode === 'registra' ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} placeholder={mode === 'registra' ? tr`Contrasenya, 8 caràcters o més` : tr`Contrasenya`} aria-label={tr`Contrasenya`} value={clau} onChange={(e) => setClau(e.target.value)} />
        <FilaInterruptor titol={tr`Mostra la contrasenya`} valor={veu} onCanvi={setVeu} />
      </div>
      {hiHa && <Grup peu={mode === 'registra' ? tr`Rondes, bossa, preferits i camps que ja tens aquí.` : tr`S'afegeixen al compte. El que ja hi ha al compte no canvia.`}><FilaInterruptor titol={tr`Puja les dades d'aquest telèfon`} valor={passa} onCanvi={setPassa} /></Grup>}
      {err && <Avis to="mal">{err}</Avis>}
      {info && <Avis to="info">{info}</Avis>}
      <button className="boto" type="submit" disabled={fent}>{fent ? tr`Un moment…` : mode === 'registra' ? tr`Crea el compte` : tr`Entra`}</button>
      {mode === 'entra' && <button className="boto enllac" type="button" onClick={recupera}>{tr`He oblidat la contrasenya`}</button>}
      <p className="nota" style={{ margin: '8px 4px 0', textAlign: 'center' }}><a href="#/privacitat" onClick={(e) => { e.preventDefault(); ves('/privacitat'); }}>{tr`Com es tracten les teves dades`}</a></p>
    </form>
  );
}

export function Compte() {
  const e = useEstatSinc();
  const { pregunta } = useAvisos();
  const tancant = useRef(false);
  const [mirant, setMirant] = useState(false);
  const [full, setFull] = useState<null | 'esborra' | 'torna'>(null);
  if (!comptesActius) return <Pantalla titol={tr`Compte`} enrereA="/ajustos"><Avis to="info">{tr`Els comptes encara no estan activats en aquesta versió. Les dades es desen al telèfon.`}</Avis></Pantalla>;
  if (!sessio) return (
    <Pantalla titol={tr`Compte`} enrereA="/ajustos" subtitol={tr`Ara fas servir l'app com a convidat. Amb un compte, les teves rondes es veuen a tots els teus aparells i no es perden si canvies de telèfon.`}>
      <FormCompte inicial="registra" />
    </Pantalla>
  );
  const tanca = async (canvia: boolean) => {
    if (tancant.current) return;
    tancant.current = true;
    setMirant(true);
    try {
      const n = await canvisSensePujar();
      setMirant(false);
      const text = n < 0 ? tr`No s'ha pogut comprovar si tot és al núvol. Les teves dades es quedaran en aquest telèfon i es pujaran quan tornis a entrar amb aquest compte.` : n ? tr`Hi ha ${plural(n, tr`canvi`, tr`canvis`)} sense pujar. Es quedaran en aquest telèfon i es pujaran quan tornis a entrar amb aquest compte.` : tr`Tot és al núvol. Les teves dades s'esborraran d'aquest telèfon i les tornaràs a tenir quan entris.`;
      if (await pregunta({ titol: canvia ? tr`Canviar d'usuari?` : tr`Tancar la sessió?`, text, accepta: canvia ? tr`Canvia d'usuari` : tr`Tanca la sessió` })) await tancaCompte();
    } finally { tancant.current = false; setMirant(false); }
  };
  return (
    <Pantalla titol={tr`Compte`} enrereA="/ajustos">
      {e.e === 'cal_entrar' && <Avis><b>{tr`La sessió ha caducat.`}</b> {tr`Torna a entrar per continuar sincronitzant. El que apuntes es desa igualment al telèfon.`}<br /><button className="boto petit" style={{ marginTop: 8 }} onClick={() => setFull('torna')}>{tr`Torna a entrar`}</button></Avis>}
      <Grup peu={e.quan ? tr`Última sincronització: ${dataHora(e.quan)}.` : undefined}>
        <Fila icona="persona" titol={sessio.correu} detall={tr`Sessió iniciada`} />
        <Fila icona={e.e === 'al_dia' ? 'nuvolfet' : 'nuvol'} titol={tr`Sincronització`} valor={TEXT_ESTAT(e.e)} />
        <Fila icona="puja" titol={tr`Sincronitza ara`} onClick={() => void sincronitzaAra(true)} />
      </Grup>
      <Grup>
        <Fila icona="persones" titol={tr`Canvia d'usuari`} onClick={() => void tanca(true)} />
        <Fila icona="enrere" titol={tr`Tanca la sessió`} detall={mirant ? tr`Un moment…` : undefined} onClick={() => void tanca(false)} />
      </Grup>
      <button className="boto perill" onClick={() => setFull('esborra')}>{tr`Esborra el compte`}</button>
      {full && <DemanaClau esborra={full === 'esborra'} tanca={() => setFull(null)} />}
    </Pantalla>
  );
}

function DemanaClau({ esborra, tanca }: { esborra: boolean; tanca: () => void }) {
  const [clau, setClau] = useState('');
  const [err, setErr] = useState('');
  const [fent, setFent] = useState(false);
  const envia = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setFent(true);
    try { await (esborra ? esborraCompte(clau) : tornaAEntrar(clau)); if (!esborra) tanca(); } catch (x) { setErr(textErrorCompte(x)); setFent(false); }
  };
  return (
    <Full titol={esborra ? tr`Esborrar el compte` : tr`Torna a entrar`} tanca={tanca}>
      <form onSubmit={envia}>
        {esborra && <Avis to="mal">{tr`S'esborraran el compte i totes les dades, aquí i a la resta d'aparells. No es poden recuperar. Si les vols conservar, exporta abans una còpia.`}</Avis>}
        <input type="email" autoComplete="username" value={sessio!.correu} readOnly hidden />
        <div className="carta" style={{ marginBottom: 14 }}><input className="camp-form" type="password" autoComplete="current-password" placeholder={tr`Contrasenya`} aria-label={tr`Contrasenya`} value={clau} onChange={(e) => setClau(e.target.value)} /></div>
        {err && <Avis to="mal">{err}</Avis>}
        <button className={`boto ${esborra ? 'perill' : ''}`} type="submit" disabled={!clau || fent}>{fent ? tr`Un moment…` : esborra ? tr`Esborra-ho tot` : tr`Entra`}</button>
      </form>
    </Full>
  );
}
