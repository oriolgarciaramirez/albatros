import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Perfil, Practica, Pal, Repte, Ronda, TipusCamp } from '../tipus';
import { bd } from '../lib/bd';
import { data } from '../lib/format';
import { comparteixText, instalada } from '../lib/ganxos';
import { tr } from '../lib/i18n';
import { jocs } from '../lib/jocs';
import { detallRecord, nomRecord, records, valorRecord, type IdRecord } from '../lib/records';
import { codiRepte, enllacRepte, idRepte, lamevaMarca, llegeixRepte, marcaJoc, mesEsMillor, nomRepte, superat, type Desafiament } from '../lib/reptes';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaText, Full, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { Icona, type NomIcona } from '../ui/Icona';
import { rondesAcabades } from './Inici';

const ICONES: Record<IdRecord, NomIcona> = { forat: 'estrella', drive: 'regle', llarg: 'regle', ronda18: 'trofeu', ronda9: 'trofeu', punts: 'grafic', putts: 'bandera', birdies: 'bola', ratxa: 'fet' };
/** Envia un repte i el deixa apuntat. El text porta l'enllaç, i el codi sol per a qui té l'app instal·lada. */
export function useEnviaRepte(perfil: Perfil) {
  const { torrada } = useAvisos();
  return async (d: Omit<Desafiament, 'de'>) => {
    const x: Desafiament = { ...d, de: perfil.nom }, m = marcaJoc(x, x.marca, perfil.unitat);
    const res = await comparteixText({ title: tr`Repte de golf`, text: tr`${perfil.nom || tr`Un amic`} et repta: ${nomRepte(x)}, ${m}. Ho pots superar?`, url: enllacRepte(x) });
    if (res === 'cancel·lat') return;
    await bd.reptes.put({ id: idRepte(x, false), ...x, creat: new Date().toISOString(), rebut: false });
    torrada(res === 'copiat' ? tr`Enllaç copiat` : tr`Repte enviat`);
  };
}
const desafiaments = (rs: Ronda[], pals: Pal[], ps: Practica[]): Omit<Desafiament, 'de'>[] => ([{ tipus: 'drive' }, { tipus: 'stableford' }, { tipus: 'putts' }, ...jocs().map((j) => ({ tipus: 'joc' as const, joc: j.id }))] as Pick<Repte, 'tipus' | 'joc'>[]).flatMap((d) => { const marca = lamevaMarca(d, rs, pals, ps); return marca === null || (marca === 0 && mesEsMillor(d)) ? [] : [{ ...d, marca }]; });

export function Reptes({ perfil }: { perfil: Perfil }) {
  const rs = useLiveQuery(rondesAcabades), pals = useLiveQuery(() => bd.pals.toArray()), ps = useLiveQuery(() => bd.practiques.toArray()), l = useLiveQuery(() => bd.reptes.toArray());
  const [tipus, setTipus] = useState<TipusCamp | null>(null), [tria, setTria] = useState(false), [codi, setCodi] = useState(''), [mal, setMal] = useState(false), [obert, setObert] = useState<Repte | null>(null);
  const { pregunta } = useAvisos(), envia = useEnviaRepte(perfil);
  if (!rs || !pals || !ps || !l) return <Pantalla titol={tr`Rècords i reptes`} enrereA="/estadistiques"><Carregant /></Pantalla>;
  const t = tipus ?? rs[0]?.copia.tipus ?? 'golf', rec = records(rs, pals, t), meus = tria ? desafiaments(rs, pals, ps) : [], ordre = [...l].sort((a, b) => b.creat.localeCompare(a.creat));
  const mo = obert?.rebut ? lamevaMarca(obert, rs, pals, ps, obert.creat) : null;
  const esborra = async (x: Repte) => { setObert(null); if (await pregunta({ titol: tr`Esborrar aquest repte?`, accepta: tr`Esborra`, perill: true })) await bd.reptes.delete(x.id); };
  return (
    <Pantalla titol={tr`Rècords i reptes`} enrereA="/estadistiques">
      <Segment bloc etiqueta={tr`Tipus de camp`} opcions={[{ v: 'golf', t: tr`Golf` }, { v: 'pitch_and_putt', t: tr`Pitch and putt` }]} valor={t} onCanvi={setTipus} />
      <Grup titol={tr`Rècords personals`} peu={rec.length ? tr`Surten de les rondes acabades. Els cops amb una lectura de GPS dolenta no compten.` : undefined}>
        {rec.length ? rec.map((x) => <Fila key={x.id} icona={ICONES[x.id]} titol={nomRecord(x.id)} detall={[detallRecord(x, rs.find((r) => r.id === x.rondaId), pals), data(x.data)].filter(Boolean).join(' · ')} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{valorRecord(x, perfil.unitat)}</b>} a={`/ronda/${x.rondaId}`} />)
          : <Estat icona="trofeu" titol={tr`Encara no hi ha rècords`} text={tr`Acaba una ronda i en tindràs els primers.`} />}
      </Grup>
      <Grup titol={tr`Reptes amb amics`} peu={tr`El repte viatja dins de l'enllaç, amb el teu nom i la marca. Cadascú apunta els seus resultats: es juga de bona fe.`}>
        {ordre.map((x) => { const m = x.rebut ? lamevaMarca(x, rs, pals, ps, x.creat) : x.marca, fet = x.rebut && superat(x, m); return (
          <Fila key={x.id} icona={!x.rebut ? 'comparteix' : fet ? 'trofeu' : 'diana'} titol={nomRepte(x)} detall={!x.rebut ? tr`L'has enviat el ${data(x.creat)}` : fet ? tr`Superat! ${x.de} havia fet ${marcaJoc(x, x.marca, perfil.unitat)}` : tr`${x.de} ha fet ${marcaJoc(x, x.marca, perfil.unitat)}. ${m === null ? tr`Encara no ho has provat.` : tr`Tu, de moment, ${marcaJoc(x, m, perfil.unitat)}.`}`}
            valor={!x.rebut ? <span className="xifra">{marcaJoc(x, x.marca, perfil.unitat)}</span> : undefined} onClick={() => setObert(x)} cap />); })}
        <Fila icona="mes" titol={tr`Repta un amic`} detall={tr`Amb una de les teves marques`} onClick={() => setTria(true)} cap />
        <FilaText titol={tr`Tens un repte?`} valor={codi} onCanvi={(v) => { setCodi(v); setMal(false); }} lloc={tr`Enganxa aquí l'enllaç`} error={mal ? tr`Aquest enllaç no és un repte de Riu's Golf.` : null} />
        {codi.trim() && <Fila icona="fet" titol={tr`Obre el repte`} onClick={() => { const d = llegeixRepte(codi); if (d) ves(`/repte?d=${codiRepte(d)}`); else setMal(true); }} />}
      </Grup>
      {obert && <Full titol={nomRepte(obert)} tanca={() => setObert(null)}>
        <Grup><Fila titol={obert.rebut ? obert.de : tr`La teva marca`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{marcaJoc(obert, obert.marca, perfil.unitat)}</b>} />{obert.rebut && <Fila titol={tr`Tu`} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{mo === null ? '–' : marcaJoc(obert, mo, perfil.unitat)}</b>} detall={tr`Des que el vas acceptar, el ${data(obert.creat)}`} />}</Grup>
        <div className="apila">
          {obert.rebut && obert.tipus === 'joc' && <button className="boto" onClick={() => ves(`/coach/joc/${obert.joc}`)}>{tr`Juga-hi`}</button>}
          {obert.rebut && superat(obert, mo) && <button className="boto" onClick={() => { const x = obert; setObert(null); void envia({ tipus: x.tipus, ...(x.joc ? { joc: x.joc } : {}), marca: mo! }); }}><Icona nom="comparteix" mida={20} />{tr`Torna-li el repte`}</button>}
          {!obert.rebut && <button className="boto" onClick={() => { const x = obert; setObert(null); void envia({ tipus: x.tipus, ...(x.joc ? { joc: x.joc } : {}), marca: x.marca }); }}><Icona nom="comparteix" mida={20} />{tr`Torna'l a enviar`}</button>}
          <button className="boto perill" onClick={() => void esborra(obert)}>{tr`Esborra el repte`}</button>
        </div>
      </Full>}
      {tria && <Full titol={tr`Repta un amic`} tanca={() => setTria(false)}>
        {meus.length ? <Grup peu={tr`Ha de superar la teva millor marca.`}>{meus.map((d) => <Fila key={d.tipus + (d.joc ?? '')} icona="comparteix" titol={nomRepte(d)} valor={<b className="xifra" style={{ color: 'var(--text)' }}>{marcaJoc(d, d.marca, perfil.unitat)}</b>} onClick={() => { setTria(false); void envia(d); }} />)}</Grup>
          : <Estat icona="diana" titol={tr`Encara no tens cap marca`} text={tr`Juga a un joc de putt del Coach, mesura un drive o acaba una ronda de 18 forats.`}><button className="boto petit" onClick={() => ves('/coach')}>{tr`Obre el Coach`}</button></Estat>}
      </Full>}
    </Pantalla>
  );
}

/** El que veu qui obre l'enllaç d'un repte, també si encara no té l'app. */
export function RepteRebut({ consulta, perfil }: { consulta: URLSearchParams; perfil: Perfil }) {
  const d = llegeixRepte(`?d=${consulta.get('d') ?? ''}`), { torrada } = useAvisos(), [copiat, setCopiat] = useState(false);
  const jaHiEs = useLiveQuery(async () => (d ? !!(await bd.reptes.get(idRepte(d, true))) : false), [consulta.get('d')]);
  if (!d) return <Pantalla titol={tr`Repte`} enrereA="/"><Estat icona="avis" titol={tr`Aquest enllaç no és un repte de Riu's Golf.`} text={tr`Demana que te'l tornin a enviar.`} /></Pantalla>;
  const copia = async () => { try { await navigator.clipboard.writeText(enllacRepte(d)); setCopiat(true); } catch { torrada(tr`No s'ha pogut copiar`); } };
  return (
    <Pantalla titol={tr`Repte`} enrereA={perfil.configurat ? '/reptes' : undefined}>
      <div className="repte"><Icona nom="diana" mida={44} /><span>{tr`${d.de} et repta`}</span><h2>{nomRepte(d)}</h2><b className="xifra">{marcaJoc(d, d.marca, perfil.unitat)}</b><p>{mesEsMillor(d) ? tr`Has de fer-ne més.` : tr`Has de fer-ne menys.`}</p></div>
      {perfil.configurat ? (jaHiEs ? <button className="boto" onClick={() => ves('/reptes', true)}>{tr`Ja el tens. Mira els reptes`}</button>
        : <button className="boto" onClick={() => void bd.reptes.put({ id: idRepte(d, true), ...d, creat: new Date().toISOString(), rebut: true }).then(() => { torrada(tr`Repte acceptat`); ves(d.tipus === 'joc' ? `/coach/joc/${d.joc}` : '/reptes', true); })}>{tr`Accepta el repte`}</button>)
        : <button className="boto" onClick={() => ves('/', true)}>{tr`Comença amb Riu's Golf`}</button>}
      {!instalada() && <div style={{ marginTop: 14 }}><Avis to="info" icona="info"><b>{tr`Ja tens l'app a la pantalla d'inici?`}</b> {tr`Copia el repte, obre l'app des de la icona i enganxa'l a Estadístiques, Rècords i reptes.`}<div style={{ marginTop: 10 }}><button className="boto petit" onClick={() => void copia()}>{copiat ? tr`Copiat` : tr`Copia el repte`}</button></div></Avis></div>}
    </Pantalla>
  );
}
