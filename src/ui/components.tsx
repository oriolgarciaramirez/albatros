import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icona, type NomIcona } from './Icona';
import { direccioActual, enrere, ves } from '../lib/encaminador';
import { tr } from '../lib/i18n';

export function Pantalla({ titol, titolBarra, enrereA, accions, children, subtitol, portada }: { titol: string; titolBarra?: string; enrereA?: string; portada?: (h1: ReactNode) => ReactNode; accions?: ReactNode; children: ReactNode; subtitol?: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  const [fix, setFix] = useState(false);
  const [dir] = useState(direccioActual);
  useEffect(() => {
    document.title = `${titol} · Riu's Golf`;
    const o = new IntersectionObserver(([e]) => setFix(!e!.isIntersecting), { rootMargin: '-60px 0px 0px' });
    if (h.current) o.observe(h.current);
    return () => o.disconnect();
  }, [titol]);
  return (
    <main className={`pantalla ${dir}`}>
      <div className={`nav ${fix ? 'fix' : ''} ${portada && !fix ? 'sobre' : ''}`}>
        <div>{enrereA !== undefined && <button className="rodo" onClick={() => enrere(enrereA)} aria-label={tr`Enrere`}><Icona nom="enrere" /></button>}</div>
        <div className="nav-titol" aria-hidden="true">{titolBarra ?? titol}</div>
        <div className="nav-dreta">{accions}</div>
      </div>
      {portada ? portada(<h1 className="titol-gran" ref={h}>{titol}</h1>) : <h1 className="titol-gran" ref={h}>{titol}</h1>}
      {subtitol && <p className="subtitol">{subtitol}</p>}
      {children}
    </main>
  );
}

export function Grup({ titol, peu, children, farcit = false }: { titol?: string; peu?: ReactNode; children: ReactNode; farcit?: boolean }) {
  return (
    <section className="grup">
      {titol && <h2>{titol}</h2>}
      <div className={`carta ${farcit ? 'farcit' : ''}`}>{children}</div>
      {peu && <div className="peu">{peu}</div>}
    </section>
  );
}

type PropsFila = { titol: ReactNode; detall?: ReactNode; valor?: ReactNode; icona?: NomIcona; onClick?: () => void; a?: string; href?: string; perill?: boolean; cap?: boolean; inici?: ReactNode; pressed?: boolean };
export function Fila({ titol, detall, valor, icona, onClick, a, href, perill, cap, inici, pressed }: PropsFila) {
  const cos = (
    <>
      {inici}
      {icona && <span className="fila-icona"><Icona nom={icona} /></span>}
      <span className="fila-cos"><b>{titol}</b>{detall && <small>{detall}</small>}</span>
      {valor !== undefined && valor !== null && <span className="fila-valor">{valor}</span>}
      {(cap ?? !!a) && <span className="cap"><Icona nom="cap" mida={16} /></span>}
    </>
  );
  const cl = `fila ${icona ? 'amb-icona' : ''} ${perill ? 'perill' : ''}`;
  if (a) return <a className={cl} href={'#' + a} onClick={(e) => { e.preventDefault(); ves(a); }}>{cos}</a>;
  if (href) return <a className={cl} href={href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noreferrer">{cos}</a>;
  if (onClick) return <button type="button" className={cl} onClick={onClick} aria-pressed={pressed}>{cos}</button>;
  return <div className={cl}>{cos}</div>;
}

export function Segment<T extends string>({ opcions, valor, onCanvi, etiqueta, bloc }: { opcions: { v: T; t: string }[]; valor: T; onCanvi: (v: T) => void; etiqueta: string; bloc?: boolean }) {
  return (
    <div className={`segment ${bloc ? 'bloc' : ''}`} role="radiogroup" aria-label={etiqueta}>
      {opcions.map((o) => (
        <button type="button" key={o.v} role="radio" aria-checked={o.v === valor} tabIndex={o.v === valor ? 0 : -1} onClick={() => onCanvi(o.v)}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!d) return;
            const i = (opcions.findIndex((x) => x.v === valor) + d + opcions.length) % opcions.length;
            onCanvi(opcions[i]!.v);
            (e.currentTarget.parentElement!.children[i] as HTMLElement).focus();
          }}>{o.t}</button>
      ))}
    </div>
  );
}

/** Safari 17.4 i posteriors tenen l'interruptor d'iOS de debò, amb la seva vibració. */
const NATIU = 'switch' in HTMLInputElement.prototype;
export function FilaInterruptor({ titol, detall, valor, onCanvi, icona }: { titol: string; detall?: string; valor: boolean; onCanvi: (v: boolean) => void; icona?: NomIcona }) {
  const id = useId();
  return (
    <div className={`fila ${icona ? 'amb-icona' : ''}`}>
      {icona && <span className="fila-icona"><Icona nom={icona} /></span>}
      <label className="fila-cos" htmlFor={id}><b>{titol}</b>{detall && <small>{detall}</small>}</label>
      <input id={id} type="checkbox" role="switch" className={NATIU ? undefined : 'interruptor'} {...(NATIU ? { switch: '' } : {})} checked={valor} onChange={(e) => onCanvi(e.target.checked)} />
    </div>
  );
}
export function FilaText({ titol, valor, onCanvi, mode = 'text', lloc, error, tipus, llista }: { titol: string; valor: string; onCanvi: (v: string) => void; mode?: 'text' | 'decimal' | 'numeric'; lloc?: string; error?: string | null; tipus?: string; llista?: string[] }) {
  const id = useId();
  return (
    <>
      <div className="fila">
        <label htmlFor={id}>{titol}</label>
        <input id={id} type="text" inputMode={mode} value={valor} placeholder={lloc} onChange={(e) => onCanvi(e.target.value)} autoComplete="off" enterKeyHint="done" name={tipus} aria-invalid={!!error} aria-describedby={error ? id + 'e' : undefined}
          list={llista?.length ? id + 'l' : undefined} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        {!!llista?.length && <datalist id={id + 'l'}>{llista.map((x) => <option key={x} value={x} />)}</datalist>}
      </div>
      {error && <p className="error-camp" id={id + 'e'} role="alert">{error}</p>}
    </>
  );
}
export function FilaTria({ titol, valor, onCanvi, opcions }: { titol: string; valor: string; onCanvi: (v: string) => void; opcions: { v: string; t: string }[] }) {
  const id = useId();
  return (
    <div className="fila">
      <label htmlFor={id}>{titol}</label>
      <select id={id} value={valor} onChange={(e) => onCanvi(e.target.value)}>{opcions.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select>
      <span className="cap"><Icona nom="cap" mida={14} /></span>
    </div>
  );
}
/** Data o hora amb la roda nativa d'iOS */
export function FilaQuan({ titol, tipus, valor, onCanvi, min, max }: { titol: string; tipus: 'date' | 'time'; valor: string; onCanvi: (v: string) => void; min?: string; max?: string }) {
  const id = useId();
  return <div className="fila"><label className="fila-cos" htmlFor={id}><b>{titol}</b></label><input id={id} type={tipus} value={valor} min={min} max={max} onChange={(e) => e.target.value && onCanvi(e.target.value)} style={{ flex: 'none' }} /></div>;
}
export function Foto({ foto, nom, gran }: { foto: string | null; nom: string; gran?: boolean }) {
  return foto ? <img className={`foto ${gran ? 'gran' : ''}`} src={foto} alt="" /> : <span className={`foto ${gran ? 'gran' : ''}`} aria-hidden="true">{nom.trim() ? nom.trim()[0]!.toUpperCase() : <Icona nom="persona" mida={gran ? 44 : 22} />}</span>;
}
export function Pas({ valor, min, max, onCanvi, etiqueta, text }: { valor: number; min: number; max: number; onCanvi: (v: number) => void; etiqueta: string; text?: string }) {
  return (
    <div className="pas" role="group" aria-label={etiqueta}>
      <button type="button" disabled={valor <= min} onClick={() => onCanvi(valor - 1)} aria-label={tr`Menys: ${etiqueta}`}><Icona nom="menys" mida={20} /></button>
      <b aria-live="polite">{text ?? valor}</b>
      <button type="button" disabled={valor >= max} onClick={() => onCanvi(valor + 1)} aria-label={tr`Més: ${etiqueta}`}><Icona nom="mes" mida={20} /></button>
    </div>
  );
}

export function Estat({ icona, titol, text, children }: { icona?: NomIcona; titol: string; text?: ReactNode; children?: ReactNode }) {
  return <div className="estat">{icona && <Icona nom={icona} mida={44} />}<h2>{titol}</h2>{text && <p>{text}</p>}{children}</div>;
}
export const Carregant = ({ text }: { text?: string }) => <div className="estat" role="status"><span className="roda" />{text ?? tr`Carregant…`}</div>;
export function Avis({ to = 'avis', icona, children }: { to?: 'avis' | 'info' | 'mal'; icona?: NomIcona; children: ReactNode }) {
  return <div className={`avis-caixa ${to}`} role={to === 'mal' ? 'alert' : undefined}><Icona nom={icona ?? (to === 'info' ? 'info' : 'avis')} mida={20} /><div>{children}</div></div>;
}

export function useDialeg(tanca: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useRef(tanca);
  t.current = tanca;
  useEffect(() => {
    const abans = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const y = scrollY;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); t.current(); }
      if (e.key !== 'Tab' || !ref.current) return;
      const f = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,textarea,summary,[tabindex="0"]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === ref.current)) { e.preventDefault(); f.at(-1)!.focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0]!.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); if (!document.querySelector('.vel')) document.body.style.overflow = ''; scrollTo(0, y); abans?.focus?.({ preventScroll: true }); };
  }, []);
  return ref;
}
export function Full({ titol, tanca, accio, children, alt }: { titol: string; tanca: () => void; accio?: ReactNode; children: ReactNode; alt?: boolean }) {
  const ref = useDialeg(tanca);
  const y0 = useRef<number | null>(null);
  return createPortal(
    <div className="vel" onClick={(e) => e.target === e.currentTarget && tanca()}>
      <div className={`full ${alt ? 'alt' : ''}`} role="dialog" aria-modal="true" aria-label={titol} tabIndex={-1} ref={ref}>
        <div className="full-cap"
          onTouchStart={(e) => { y0.current = e.touches[0]!.clientY; }}
          onTouchMove={(e) => { const d = e.touches[0]!.clientY - (y0.current ?? 0); if (ref.current) ref.current.style.transform = d > 0 ? `translateY(${d}px)` : ''; }}
          onTouchEnd={(e) => { const d = e.changedTouches[0]!.clientY - (y0.current ?? 0); if (d > 110) tanca(); else if (ref.current) ref.current.style.transform = ''; }}>
          <span className="esquerra"><button type="button" className="rodo" onClick={tanca} aria-label={tr`Tanca`}><Icona nom="x" mida={20} /></button></span>
          <h2>{titol}</h2>
          <span className="dreta">{accio}</span>
        </div>
        <div className="full-cos">{children}</div>
      </div>
    </div>, document.body);
}

type Pregunta = { titol: string; text?: string; accepta: string; cancella?: string; perill?: boolean };
const Ctx = createContext<{ pregunta: (p: Pregunta) => Promise<boolean>; torrada: (t: string) => void }>(null!);
export const useAvisos = () => useContext(Ctx);
function Alerta({ p, respon }: { p: Pregunta; respon: (v: boolean) => void }) {
  const ref = useDialeg(() => respon(false));
  return createPortal(
    <div className="vel centre" style={{ zIndex: 60 }}>
      <div className="alerta" role="alertdialog" aria-modal="true" aria-label={p.titol} tabIndex={-1} ref={ref}>
        <h2>{p.titol}</h2>
        {p.text && <p>{p.text}</p>}
        <button type="button" className={`boto ${p.perill ? 'perill' : ''}`} onClick={() => respon(true)}>{p.accepta}</button>
        <button type="button" className="boto suau" onClick={() => respon(false)}>{p.cancella ?? tr`Cancel·la`}</button>
      </div>
    </div>, document.body);
}
export function ProveidorAvisos({ children }: { children: ReactNode }) {
  const [p, setP] = useState<{ p: Pregunta; r: (v: boolean) => void } | null>(null);
  const [t, setT] = useState<{ t: string; k: number } | null>(null);
  const pregunta = useCallback((q: Pregunta) => new Promise<boolean>((r) => setP({ p: q, r })), []);
  const torrada = useCallback((s: string) => setT({ t: s, k: Date.now() }), []);
  useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), 3200); return () => clearTimeout(id); }, [t]);
  const [valor] = useState({ pregunta, torrada });
  return (
    <Ctx.Provider value={valor}>
      {children}
      {p && <Alerta key={p.p.titol} p={p.p} respon={(v) => { setP(null); p.r(v); }} />}
      <div role="status" aria-live="polite">{t && <div className="torrada" key={t.k}>{t.t}</div>}</div>
    </Ctx.Provider>
  );
}

/** Notació clàssica: cercle per sota del par, quadrat per sobre, doble a partir de dos. */
export function Score({ cops, par, aixecada }: { cops: number | null; par: number; aixecada?: boolean }) {
  if (aixecada) return <span className="score s2" aria-label={tr`Bola aixecada`}>–</span>;
  if (cops === null) return <span className="score" aria-label={tr`Sense apuntar`}>·</span>;
  const d = Math.max(-2, Math.min(2, cops - par));
  return <span className={`score s${d}`}>{cops}</span>;
}
export const COLOR_TEE: Record<string, string> = { negre: '#1b1b1b', blanc: '#ffffff', groc: '#f5c400', blau: '#1f6fd6', vermell: '#d92d20', rosa: '#f08bb4', taronja: '#f07f13', verd: '#2a9d4e', daurat: '#c9a227', plata: '#c0c4c8', gris: '#8a918c', violeta: '#7a4bc2', marro: '#7b5536' };
export const PuntTee = ({ color }: { color: string }) => <span className="color-tee" style={{ background: COLOR_TEE[color] ?? '#8a918c' }} />;
