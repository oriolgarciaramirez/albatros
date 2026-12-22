import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import type { Habitual } from '../tipus';
import { bd } from '../lib/bd';
import { handicap, llegeixHandicap, nouId } from '../lib/format';
import { tr } from '../lib/i18n';
import { Estat, Fila, FilaText, Full, Grup, Pantalla } from '../ui/components';
import { Icona } from '../ui/Icona';

export const habituals = () => bd.jugadors.toArray().then((l) => l.sort((a, b) => b.quan.localeCompare(a.quan) || a.nom.localeCompare(b.nom)));
export const textHi = (h: number | null) => (h === null ? tr`Sense hàndicap` : tr`Hàndicap ${handicap(h)}`);

export function Jugadors() {
  const l = useLiveQuery(habituals);
  const [obert, setObert] = useState<Habitual | 'nou' | null>(null);
  return (
    <Pantalla titol={tr`Jugadors habituals`} enrereA="/ajustos" accions={<button className="rodo" onClick={() => setObert('nou')} aria-label={tr`Afegeix un jugador`}><Icona nom="mes" /></button>}>
      <Grup peu={l?.length ? tr`Els podràs triar amb un toc en començar una ronda.` : undefined}>
        {l?.length ? l.map((j) => <Fila key={j.id} icona="persona" titol={j.nom} detall={textHi(j.hi)} onClick={() => setObert(j)} cap />)
          : l && <Estat icona="persones" titol={tr`Encara no n'hi ha cap`} text={tr`Afegeix la gent amb qui jugues més sovint.`}><button className="boto petit" onClick={() => setObert('nou')}>{tr`Afegeix un jugador`}</button></Estat>}
      </Grup>
      {obert && <EditaJugador j={obert === 'nou' ? null : obert} tanca={() => setObert(null)} />}
    </Pantalla>
  );
}
export function EditaJugador({ j, tanca, desat }: { j: Habitual | null; tanca: () => void; desat?: (j: Habitual) => void }) {
  const [nom, setNom] = useState(j?.nom ?? '');
  const [hi, setHi] = useState(j?.hi == null ? '' : handicap(j.hi));
  const h = llegeixHandicap(hi);
  return (
    <Full titol={j ? j.nom : tr`Jugador nou`} tanca={tanca}>
      <Grup><FilaText titol={tr`Nom`} valor={nom} onCanvi={setNom} lloc={tr`Nom`} /><FilaText titol={tr`Hàndicap index`} valor={hi} onCanvi={setHi} lloc={tr`Opcional`} error={Number.isNaN(h) ? tr`Escriu un número entre +10 i 54.` : null} /></Grup>
      <div className="apila">
        <button className="boto" disabled={!nom.trim() || Number.isNaN(h)} onClick={async () => { const n: Habitual = { id: j?.id ?? nouId(), nom: nom.trim(), hi: h, quan: j?.quan ?? new Date().toISOString() }; await bd.jugadors.put(n); desat?.(n); tanca(); }}>{tr`Desa`}</button>
        {j && <button className="boto perill" onClick={async () => { await bd.jugadors.delete(j.id); tanca(); }}>{tr`Esborra`}</button>}
      </div>
    </Full>
  );
}
