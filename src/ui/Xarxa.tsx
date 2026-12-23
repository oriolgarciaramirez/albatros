import { Component, type ReactNode } from 'react';
import { exporta } from '../lib/copia';
import { avuiISO } from '../lib/format';
import { comparteixFitxer } from '../lib/ganxos';
import { Icona } from './Icona';
import { tr } from '../lib/i18n';

/** Una barra o un procés de fons que falla no s'ha d'endur la pantalla que hi ha al darrere. */
export class XarxaMuda extends Component<{ children: ReactNode }, { mal: boolean }> {
  state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  render() { return this.state.mal ? null : this.props.children; }
}
/** Si una pantalla falla, en lloc de quedar en blanc diu què passa i deixa salvar les dades. */
export class Xarxa extends Component<{ clau: string; children: ReactNode }, { error: Error | null; clau: string; copia: string }> {
  state = { error: null as Error | null, clau: this.props.clau, copia: '' };
  static getDerivedStateFromError(error: Error) { return { error }; }
  static getDerivedStateFromProps(p: { clau: string }, s: { clau: string }) { return p.clau !== s.clau ? { error: null, clau: p.clau, copia: '' } : null; }
  desa = async () => {
    try {
      const r = await comparteixFitxer(new File([JSON.stringify(await exporta())], `rius-golf-${avuiISO()}.json`, { type: 'application/json' }), tr`Còpia de Riu's Golf`);
      this.setState({ copia: r === 'cancel·lat' ? '' : tr`Còpia feta.` });
    } catch { this.setState({ copia: tr`No s'ha pogut fer la còpia.` }); }
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="pantalla"><div style={{ height: '14dvh' }} />
        <div className="estat" role="alert">
          <Icona nom="avis" mida={44} /><h1 style={{ fontSize: '1.2rem' }}>{tr`Aquesta pantalla ha fallat`}</h1>
          <p>{tr`El que has apuntat està desat al telèfon. Torna a obrir l'app per continuar.`}</p>
          <div className="apila" style={{ width: '100%', maxWidth: 320 }}>
            <button className="boto" onClick={() => location.reload()}>{tr`Torna a obrir`}</button>
            <button className="boto suau" onClick={() => { location.hash = '#/'; location.reload(); }}>{tr`Ves a l'inici`}</button>
            <button className="boto suau" onClick={() => void this.desa()}>{tr`Exporta les dades`}</button>
          </div>
          {this.state.copia && <p role="status">{this.state.copia}</p>}
          <p className="nota" style={{ marginTop: 16 }}>{tr`Detall tècnic`}: {this.state.error.message.slice(0, 160)}</p>
        </div>
      </main>
    );
  }
}
