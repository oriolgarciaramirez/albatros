import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { Punt } from '../tipus';
import { bd } from '../lib/bd';
import { FILTRE_BUIT, filtraCamps, esOrientatiu, preuReferencia, type FiltreCamps, type Fila as FilaCamp, type Ordre } from '../lib/camps';
import { distancia } from '../lib/geo';
import { euros, km, plural } from '../lib/format';
import { textErrorUbicacio, ubicacioPuntual, ultimaUbicacio, useCamps, useConnexio } from '../lib/ganxos';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaTria, Full, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';
import { tr } from '../lib/i18n';

const MapaCamps = lazy(() => import('../ui/MapaCamps'));
// Es recorden mentre l'app és oberta
let memoria: { f: FiltreCamps; ordre: Ordre; vista: 'llista' | 'mapa' } = { f: FILTRE_BUIT, ordre: 'nom', vista: 'llista' };

export function EtiquetaEstat({ estat }: { estat: string }) {
  if (estat === 'tancat') return <span className="etiqueta mal">{tr`Tancat`}</span>;
  if (estat === 'no_verificat') return <span className="etiqueta avis">{tr`Estat no confirmat`}</span>;
  return null;
}

export function Estrella({ campId, nom, preferit }: { campId: string; nom: string; preferit: boolean }) {
  return <button className="estrella" aria-pressed={preferit} aria-label={preferit ? tr`Treu ${nom} de preferits` : tr`Afegeix ${nom} a preferits`} onClick={() => void (preferit ? bd.preferits.delete(campId) : bd.preferits.put({ campId }))}><Icona nom="estrella" mida={24} ple={preferit} /></button>;
}

export function Camps() {
  const { camps, error, reintenta } = useCamps();
  const [f, setF_] = useState(memoria.f);
  const [ordre, setOrdre_] = useState<Ordre>(memoria.ordre);
  const [vista, setVista_] = useState(memoria.vista);
  const [jo, setJo] = useState<Punt | null>(ultimaUbicacio);
  const [full, setFull] = useState(false);
  const { torrada, pregunta } = useAvisos();
  const conn = useConnexio();
  const setF = (x: FiltreCamps) => { memoria.f = x; setF_(x); };
  const setOrdre = (x: Ordre) => { memoria.ordre = x; setOrdre_(x); };
  const setVista = (x: 'llista' | 'mapa') => { memoria.vista = x; setVista_(x); };
  const preferits = useLiveQuery(() => bd.preferits.toArray());
  const preus = useLiveQuery(() => bd.preus.toArray());

  const files: FilaCamp[] = useMemo(() => (camps ?? []).map((camp) => ({
    camp, metres: jo ? distancia(jo, camp) : null, preu: preuReferencia(camp, preus?.filter((p) => p.campId === camp.id)), preferit: !!preferits?.some((p) => p.campId === camp.id),
  })), [camps, jo, preferits, preus]);
  const llista = useMemo(() => filtraCamps(files, f, ordre), [files, f, ordre]);

  const ubica = async (): Promise<boolean> => {
    if (!jo && localStorage.getItem('ubicacio') !== '1') {
      if (!(await pregunta({ titol: tr`Fer servir la teva ubicació?`, text: tr`Serveix per ordenar els camps per distància i situar-te al mapa. No surt del telèfon.`, accepta: tr`Continua`, cancella: tr`Ara no` }))) return false;
      try { localStorage.setItem('ubicacio', '1'); } catch { /* mode privat */ }
    }
    try { setJo(await ubicacioPuntual()); return true; } catch (e) { torrada(textErrorUbicacio((e as Error).message)); return false; }
  };
  const triaOrdre = async (o: Ordre) => { if (o === 'distancia' && !jo && !(await ubica())) return; setOrdre(o); };
  const xips: { t: string; treu: Partial<FiltreCamps> }[] = [
    ...(f.preferits ? [{ t: tr`Preferits`, treu: { preferits: false } }] : []),
    ...(f.tipus !== 'tots' ? [{ t: f.tipus === 'golf' ? tr`Golf` : tr`P&P`, treu: { tipus: 'tots' as const } }] : []),
    ...(f.forats !== 'tots' ? [{ t: f.forats === 'mes' ? tr`Més de 18 forats` : tr`${f.forats} forats`, treu: { forats: 'tots' as const } }] : []),
    ...(f.provincia !== 'totes' ? [{ t: f.provincia, treu: { provincia: 'totes' } }] : []),
    ...(f.km !== null ? [{ t: tr`Fins a ${f.km} km`, treu: { km: null } }] : []),
    ...(f.preu !== null ? [{ t: tr`Fins a ${euros(f.preu)}`, treu: { preu: null } }] : []),
  ];
  const actius = xips.length;

  return (
    <Pantalla titol={tr`Camps`} accions={<button className="rodo" onClick={() => ves('/camp-nou')} aria-label={tr`Afegeix un camp`}><Icona nom="mes" /></button>}>
      <label className="cerca"><Icona nom="cerca" mida={20} /><span className="nomes-lector">{tr`Cerca camps`}</span>
        <input type="search" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={tr`Nom o municipi`} enterKeyHint="search" autoComplete="off" /></label>
      <div className="eines">
        <Segment etiqueta={tr`Vista`} opcions={[{ v: 'llista', t: tr`Llista` }, { v: 'mapa', t: tr`Mapa` }]} valor={vista} onCanvi={setVista} />
        <button className="rodo" onClick={() => setF({ ...f, preferits: !f.preferits })} aria-pressed={f.preferits} aria-label={tr`Només preferits`}><Icona nom="estrella" ple={f.preferits} /></button>
        <button className="rodo" onClick={() => setFull(true)} aria-label={actius ? tr`Filtres, ${actius} actius` : tr`Filtres`} aria-pressed={actius > 0}><Icona nom="filtre" />{actius > 0 && <b>{actius}</b>}</button>
      </div>
      {actius > 0 && (
        <div className="xips" role="group" aria-label={tr`Filtres actius`}>
          {xips.map((x) => <button key={x.t} className="xip" onClick={() => setF({ ...f, ...x.treu })} aria-label={tr`Treu el filtre ${x.t}`}>{x.t}<Icona nom="x" mida={14} /></button>)}
          <button className="xip neteja" onClick={() => setF({ ...FILTRE_BUIT, text: f.text })}>{tr`Neteja`}</button>
        </div>
      )}
      {error ? <Estat icona="avis" titol={tr`No s'han pogut carregar els camps`} text={tr`Pot ser un problema puntual de connexió.`}><button className="boto petit" onClick={reintenta}>{tr`Torna-ho a provar`}</button></Estat>
        : !camps ? <Carregant />
        : vista === 'mapa' ? (
          <>
            {!conn && <Avis>{tr`Sense connexió: només es veuen les zones del mapa que ja has visitat.`}</Avis>}
            <Suspense fallback={<Carregant text={tr`Carregant el mapa…`} />}><MapaCamps files={llista} jo={jo} onUbica={ubica} /></Suspense>
            <p className="nota" style={{ marginTop: 8 }}>{plural(llista.length, tr`camp`, tr`camps`)}. {tr`Verd: golf. Blau: pitch and putt. Gris: tancat o sense confirmar.`}</p>
          </>
        ) : (
          <>
            <Segment bloc etiqueta={tr`Ordre`} opcions={[{ v: 'nom', t: tr`Nom` }, { v: 'distancia', t: tr`Distància` }, { v: 'preu', t: tr`Preu` }]} valor={ordre} onCanvi={triaOrdre} />
            <Grup peu={llista.length ? tr`${plural(llista.length, tr`camp`, tr`camps`)}. El preu és el green fee general més baix que publica el club.` : undefined}>
              {llista.map(({ camp: c, metres, preu, preferit }) => (
                <div className="fila-doble" key={c.id}>
                  <Fila a={`/camps/${c.id}`} cap={false} titol={c.nom}
                    detall={<>{c.municipi} · {c.tipus === 'golf' ? tr`Golf` : tr`P&P`}{c.nombreForats ? `, ${tr`${c.nombreForats} forats`}` : ''} <EtiquetaEstat estat={c.estat} /></>}
                    valor={<small className="xifra">{metres !== null && <>{km(metres)}<br /></>}{preu !== null ? tr`des de ${(esOrientatiu(c, preus?.filter((p) => p.campId === c.id)) ? '≈ ' : '') + euros(preu)}` : metres === null ? '' : tr`Sense preu`}</small>} />
                  <Estrella campId={c.id} nom={c.nom} preferit={preferit} />
                </div>
              ))}
              {!llista.length && <Estat icona="cerca" titol={tr`Cap camp amb aquests filtres`} text={tr`Treu algun filtre o escriu un altre nom.`}><button className="boto petit suau" onClick={() => setF(FILTRE_BUIT)}>{tr`Neteja els filtres`}</button></Estat>}
            </Grup>
          </>
        )}
      {full && (
        <Full titol={tr`Filtres`} tanca={() => setFull(false)} accio={<button className="rodo" onClick={() => setF({ ...FILTRE_BUIT, text: f.text })}>{tr`Neteja`}</button>}>
          <Segment bloc etiqueta={tr`Tipus de camp`} opcions={[{ v: 'tots', t: tr`Tots` }, { v: 'golf', t: tr`Golf` }, { v: 'pitch_and_putt', t: 'P&P' }]} valor={f.tipus} onCanvi={(tipus) => setF({ ...f, tipus })} />
          <Segment bloc etiqueta={tr`Nombre de forats`} opcions={[{ v: 'tots', t: tr`Tots` }, { v: '9', t: '9' }, { v: '18', t: '18' }, { v: 'mes', t: tr`Més de 18` }]} valor={f.forats} onCanvi={(forats) => setF({ ...f, forats })} />
          <Grup peu={tr`La distància és en línia recta. Els camps sense preu publicat no surten si filtres per preu.`}>
            <FilaTria titol={tr`Província`} valor={f.provincia} onCanvi={(provincia) => setF({ ...f, provincia })} opcions={['totes', 'Barcelona', 'Girona', 'Lleida', 'Tarragona'].map((v) => ({ v, t: v === 'totes' ? tr`Totes` : v }))} />
            <FilaTria titol={tr`Distància màxima`} valor={String(f.km ?? '')} onCanvi={async (v) => { if (v && !jo && !(await ubica())) return; setF({ ...f, km: v ? Number(v) : null }); }} opcions={[{ v: '', t: tr`Qualsevol` }, ...[10, 25, 50, 100].map((n) => ({ v: String(n), t: tr`${n} km` }))]} />
            <FilaTria titol={tr`Preu màxim`} valor={String(f.preu ?? '')} onCanvi={(v) => setF({ ...f, preu: v ? Number(v) : null })} opcions={[{ v: '', t: tr`Qualsevol` }, ...[20, 30, 50, 75, 100].map((n) => ({ v: String(n), t: euros(n) }))]} />
            <FilaInterruptor titol={tr`Només preferits`} valor={f.preferits} onCanvi={(preferits) => setF({ ...f, preferits })} />
          </Grup>
          <button className="boto" onClick={() => setFull(false)}>{tr`Mostra `}{plural(llista.length, tr`camp`, tr`camps`)}</button>
        </Full>
      )}
    </Pantalla>
  );
}
