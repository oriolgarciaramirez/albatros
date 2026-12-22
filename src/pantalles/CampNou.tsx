import { useState } from 'react';
import type { Camp, Punt, TipusCamp } from '../tipus';
import { bd } from '../lib/bd';
import { avuiISO, llegeixNombre, nouId } from '../lib/format';
import { textErrorUbicacio, ubicacioPuntual } from '../lib/ganxos';
import { errorHandicaps } from '../lib/ronda';
import { ves } from '../lib/encaminador';
import { Avis, Fila, FilaText, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { EditaPars, recorregutPropi } from './Jugar';
import { tr } from '../lib/i18n';

export function CampNou() {
  const [nom, setNom] = useState('');
  const [municipi, setMunicipi] = useState('');
  const [tipus, setTipus] = useState<TipusCamp>('golf');
  const [pars, setPars] = useState<number[]>(Array(18).fill(4));
  const [hcps, setHcps] = useState<string[]>(Array(18).fill(''));
  const [cr, setCr] = useState('');
  const [slope, setSlope] = useState('');
  const [punt, setPunt] = useState<Punt | null>(null);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [err, setErr] = useState('');
  const { torrada } = useAvisos();
  const mida = (n: number) => { setPars(Array.from({ length: n }, (_, i) => pars[i] ?? (tipus === 'golf' ? 4 : 3))); setHcps(Array.from({ length: n }, (_, i) => hcps[i] ?? '')); };
  const desa = async () => {
    const c = llegeixNombre(cr), s = llegeixNombre(slope), la = llegeixNombre(lat), lo = llegeixNombre(lng);
    const p = punt ?? (la !== null && lo !== null ? { lat: la, lng: lo } : null);
    if (!nom.trim()) return setErr(tr`Escriu el nom del camp.`);
    if (!p || Number.isNaN(p.lat) || Number.isNaN(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return setErr(tr`Falta la posició: fes servir la teva ubicació o escriu la latitud i la longitud.`);
    if (Number.isNaN(c) || Number.isNaN(s) || (c === null) !== (s === null) || (s !== null && (s < 55 || s > 155)) || (c !== null && (c < 20 || c > 90))) return setErr(tr`El course rating i el slope van junts. El slope va de 55 a 155.`);
    const h = hcps.map((x) => (x ? Number(x) : null));
    const eh = errorHandicaps(h);
    if (eh) return setErr(eh);
    const id = 'propi-' + nouId();
    const camp: Camp = { id, nom: nom.trim(), tipus, nombreForats: pars.length, municipi: municipi.trim() || tr`Camp propi`, provincia: '', adreca: null, lat: p.lat, lng: p.lng, telefon: null, correu: null, web: null, enllacReserva: null, horaris: null, preus: [], serveis: [], fotos: [], reglesLocals: null, gespa: null, greens: null, estat: 'obert', estatNota: null, afiliacio: null, procedencia: {}, verificat: avuiISO(), fonts: [], recorreguts: [recorregutPropi(id, tipus, pars, h, c, s)], puntCoordenades: 'club', manual: true };
    await bd.campsManuals.add(camp);
    torrada(tr`Camp desat`);
    ves(`/camps/${id}`, true);
  };
  return (
    <Pantalla titol={tr`Camp nou`} enrereA="/camps" subtitol={tr`Es queda només al teu telèfon.`}>
      <Grup><FilaText titol={tr`Nom`} valor={nom} onCanvi={setNom} lloc={tr`Nom del camp`} /><FilaText titol={tr`Municipi`} valor={municipi} onCanvi={setMunicipi} lloc={tr`Opcional`} /></Grup>
      <Segment bloc etiqueta={tr`Tipus`} opcions={[{ v: 'golf', t: tr`Golf` }, { v: 'pitch_and_putt', t: tr`Pitch and putt` }]} valor={tipus} onCanvi={(t) => { setTipus(t); setPars(pars.map(() => (t === 'golf' ? 4 : 3))); }} />
      <Grup titol={tr`Posició`} peu={tr`Serveix per al mapa, el temps i Com arribar-hi.`}>
        <Fila icona="mira" titol={punt ? tr`Ubicació actual desada` : tr`Fes servir la meva ubicació`} valor={punt ? <span className="xifra">{punt.lat.toFixed(4).replace('.', ',')}, {punt.lng.toFixed(4).replace('.', ',')}</span> : undefined} onClick={() => ubicacioPuntual().then(setPunt, (e) => torrada(textErrorUbicacio(e.message)))} />
        {!punt && <><FilaText titol={tr`Latitud`} mode="text" valor={lat} onCanvi={setLat} lloc="41,2269" /><FilaText titol={tr`Longitud`} mode="text" valor={lng} onCanvi={setLng} lloc="1,7813" /></>}
      </Grup>
      <Grup titol={tr`Valoració`} peu={tr`Són a la targeta del club. Sense aquestes dades no es calcula l'hàndicap.`}>
        <FilaText titol={tr`Course rating`} mode="decimal" valor={cr} onCanvi={setCr} lloc={tr`Opcional`} /><FilaText titol={tr`Slope`} mode="numeric" valor={slope} onCanvi={setSlope} lloc={tr`Opcional`} />
      </Grup>
      <Segment bloc etiqueta={tr`Forats`} opcions={[{ v: '9', t: tr`9 forats` }, { v: '18', t: tr`18 forats` }]} valor={String(pars.length)} onCanvi={(v) => mida(Number(v))} />
      <Grup titol={tr`Forats`} peu={tr`Hcp és l'ordre de dificultat que surt a la targeta. És opcional.`}><EditaPars pars={pars} onCanvi={setPars} hcps={hcps} onHcps={setHcps} /></Grup>
      {err && <Avis to="mal">{err}</Avis>}
      <button className="boto" onClick={desa}>{tr`Desa el camp`}</button>
    </Pantalla>
  );
}
