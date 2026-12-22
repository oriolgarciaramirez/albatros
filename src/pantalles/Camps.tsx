import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { Punt } from '../tipus';
import { bd } from '../lib/bd';
import { FILTRE_BUIT, filtraCamps, preuReferencia, type FiltreCamps, type Fila as FilaCamp, type Ordre } from '../lib/camps';
import { distancia } from '../lib/geo';
import { euros, km, plural } from '../lib/format';
import { textErrorUbicacio, ubicacioPuntual, ultimaUbicacio, useCamps, useConnexio } from '../lib/ganxos';
import { ves } from '../lib/encaminador';
import { Avis, Carregant, Estat, Fila, FilaInterruptor, FilaTria, Full, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { Icona } from '../ui/Icona';

const MapaCamps = lazy(() => import('../ui/MapaCamps'));
// Es recorden mentre l'app és oberta
let memoria: { f: FiltreCamps; ordre: Ordre; vista: 'llista' | 'mapa' } = { f: FILTRE_BUIT, ordre: 'nom', vista: 'llista' };

export function EtiquetaEstat({ estat }: { estat: string }) {
  if (estat === 'tancat') return <span className="etiqueta mal">Tancat</span>;
  if (estat === 'no_verificat') return <span className="etiqueta avis">No verificat</span>;
  return null;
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
      if (!(await pregunta({ titol: 'Fer servir la teva ubicació?', text: "Serveix per ordenar els camps per distància i situar-te al mapa. No surt del telèfon.", accepta: 'Continua', cancella: 'Ara no' }))) return false;
      try { localStorage.setItem('ubicacio', '1'); } catch { /* mode privat */ }
    }
    try { setJo(await ubicacioPuntual()); return true; } catch (e) { torrada(textErrorUbicacio((e as Error).message)); return false; }
  };
  const triaOrdre = async (o: Ordre) => { if (o === 'distancia' && !jo && !(await ubica())) return; setOrdre(o); };
  const actius = [f.tipus !== 'tots', f.forats !== 'tots', f.provincia !== 'totes', f.km !== null, f.preu !== null, f.preferits].filter(Boolean).length;

  return (
    <Pantalla titol="Camps" accions={<button className="rodo" onClick={() => ves('/camp-nou')} aria-label="Afegeix un camp"><Icona nom="mes" /></button>}>
      <label className="cerca"><Icona nom="cerca" mida={20} /><span className="nomes-lector">Cerca camps</span>
        <input type="search" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Nom o municipi" enterKeyHint="search" autoComplete="off" /></label>
      <div className="eines">
        <Segment etiqueta="Vista" opcions={[{ v: 'llista', t: 'Llista' }, { v: 'mapa', t: 'Mapa' }]} valor={vista} onCanvi={setVista} />
        <button className="rodo" onClick={() => setFull(true)} aria-label={`Filtres${actius ? `, ${actius} actius` : ''}`} aria-pressed={actius > 0}><Icona nom="filtre" />{actius > 0 && <b>{actius}</b>}</button>
      </div>
      {error ? <Estat icona="avis" titol="No s'han pogut carregar els camps" text="Pot ser un problema puntual de connexió."><button className="boto petit" onClick={reintenta}>Torna-ho a provar</button></Estat>
        : !camps ? <Carregant />
        : vista === 'mapa' ? (
          <>
            {!conn && <Avis>Sense connexió: només es veuen les zones del mapa que ja has visitat.</Avis>}
            <Suspense fallback={<Carregant text="Carregant el mapa…" />}><MapaCamps files={llista} jo={jo} onUbica={ubica} /></Suspense>
            <p className="nota" style={{ marginTop: 8 }}>{plural(llista.length, 'camp', 'camps')}. G: golf. P: pitch and putt. En gris, tancats o no verificats.</p>
          </>
        ) : (
          <>
            <Segment bloc etiqueta="Ordre" opcions={[{ v: 'nom', t: 'Nom' }, { v: 'distancia', t: 'Distància' }, { v: 'preu', t: 'Preu' }]} valor={ordre} onCanvi={triaOrdre} />
            <Grup peu={llista.length ? `${plural(llista.length, 'camp', 'camps')}. El preu és el green fee general més baix que publica el club.` : undefined}>
              {llista.map(({ camp: c, metres, preu, preferit }) => (
                <Fila key={c.id} a={`/camps/${c.id}`}
                  titol={<>{c.nom}{preferit && <span style={{ color: 'var(--accent)', marginLeft: 6, verticalAlign: -2, display: 'inline-block' }}><Icona nom="estrella" mida={16} ple /><span className="nomes-lector">Preferit</span></span>}</>}
                  detall={<>{c.municipi} · {c.tipus === 'golf' ? 'Golf' : 'P&P'}{c.nombreForats ? `, ${c.nombreForats} forats` : ''} <EtiquetaEstat estat={c.estat} /></>}
                  valor={<small className="xifra">{metres !== null && <>{km(metres)}<br /></>}{preu !== null ? `des de ${euros(preu)}` : metres === null ? '' : 'Sense preu'}</small>} />
              ))}
              {!llista.length && <Estat icona="cerca" titol="Cap camp amb aquests filtres" text="Treu algun filtre o escriu un altre nom."><button className="boto petit suau" onClick={() => setF(FILTRE_BUIT)}>Neteja els filtres</button></Estat>}
            </Grup>
          </>
        )}
      {full && (
        <Full titol="Filtres" tanca={() => setFull(false)} accio={<button className="rodo" onClick={() => setF({ ...FILTRE_BUIT, text: f.text })}>Neteja</button>}>
          <Segment bloc etiqueta="Tipus de camp" opcions={[{ v: 'tots', t: 'Tots' }, { v: 'golf', t: 'Golf' }, { v: 'pitch_and_putt', t: 'P&P' }]} valor={f.tipus} onCanvi={(tipus) => setF({ ...f, tipus })} />
          <Segment bloc etiqueta="Nombre de forats" opcions={[{ v: 'tots', t: 'Tots' }, { v: '9', t: '9' }, { v: '18', t: '18' }, { v: 'mes', t: 'Més de 18' }]} valor={f.forats} onCanvi={(forats) => setF({ ...f, forats })} />
          <Grup peu="La distància és en línia recta. Els camps sense preu publicat no surten si filtres per preu.">
            <FilaTria titol="Província" valor={f.provincia} onCanvi={(provincia) => setF({ ...f, provincia })} opcions={['totes', 'Barcelona', 'Girona', 'Lleida', 'Tarragona'].map((v) => ({ v, t: v === 'totes' ? 'Totes' : v }))} />
            <FilaTria titol="Distància màxima" valor={String(f.km ?? '')} onCanvi={async (v) => { if (v && !jo && !(await ubica())) return; setF({ ...f, km: v ? Number(v) : null }); }} opcions={[{ v: '', t: 'Qualsevol' }, ...[10, 25, 50, 100].map((n) => ({ v: String(n), t: `${n} km` }))]} />
            <FilaTria titol="Preu màxim" valor={String(f.preu ?? '')} onCanvi={(v) => setF({ ...f, preu: v ? Number(v) : null })} opcions={[{ v: '', t: 'Qualsevol' }, ...[20, 30, 50, 75, 100].map((n) => ({ v: String(n), t: euros(n) }))]} />
            <FilaInterruptor titol="Només preferits" valor={f.preferits} onCanvi={(preferits) => setF({ ...f, preferits })} />
          </Grup>
          <button className="boto" onClick={() => setFull(false)}>Mostra {plural(llista.length, 'camp', 'camps')}</button>
        </Full>
      )}
    </Pantalla>
  );
}
