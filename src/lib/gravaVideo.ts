/** Un acte de la pel·lícula: es prepara quan li toca, es pinta instant a instant i s'allibera en acabar */
export type Acte = { dura: number; prepara?: () => Promise<void>; pinta: (x: CanvasRenderingContext2D, t: number) => void; llenca?: () => void };
export const FPS = 30;
export const duradaActes = (l: Acte[]) => l.reduce((s, a) => s + a.dura, 0);
type Codec = { codec: string; mux: 'avc' | 'hevc' | 'vp9' | 'av1' };
const CODECS: Codec[] = [{ codec: 'avc1.640028', mux: 'avc' }, { codec: 'avc1.4d0028', mux: 'avc' }, { codec: 'avc1.42e028', mux: 'avc' }, { codec: 'vp09.00.40.08', mux: 'vp9' }];
const TIPUS = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
const conf = (codec: string, w: number, h: number): VideoEncoderConfig => ({ codec, width: w, height: h, bitrate: Math.round(8_000_000 * Math.sqrt((w * h) / 921_600)), framerate: FPS, latencyMode: 'quality', ...(codec.startsWith('avc') ? { avc: { format: 'avc' as const } } : {}) });
async function triaCodec(w: number, h: number): Promise<Codec | null> { if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null; for (const c of CODECS) { try { if ((await VideoEncoder.isConfigSupported(conf(c.codec, w, h))).supported) return c; } catch { /* el següent */ } } return null; }
const ambGravadora = () => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && TIPUS.some((t) => MediaRecorder.isTypeSupported(t));
/** Amb WebCodecs cada imatge es fa sense pressa i es pot anar a la resolució sencera */
export const ambCodecs = () => typeof VideoEncoder !== 'undefined';
export const potGravar = () => typeof VideoEncoder !== 'undefined' || ambGravadora();

/**
 * Crea el vídeo. Amb WebCodecs (Safari 16.4 i Chrome) cada imatge es pinta i es codifica sense pressa: no se'n perd cap encara que el
 * telèfon vagi just, i si va sobrat acaba abans del que dura. Sense, es grava el llenç en temps real, amb pausa mentre es prepara cada acte.
 */
export async function gravaActes(c: HTMLCanvasElement, actes: Acte[], avanc: (u: number) => void, aturat: () => boolean, dens = 1): Promise<File> {
  const x = c.getContext('2d')!, total = duradaActes(actes), triat = await triaCodec(c.width, c.height), para = () => { if (aturat()) throw new Error('aturat'); }; let fets = 0;
  if (triat) {
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer'), target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: triat.mux, width: c.width, height: c.height, frameRate: FPS }, fastStart: 'in-memory' });
    let falla: Error | null = null; const enc = new VideoEncoder({ output: (k, m) => mux.addVideoChunk(k, m ?? undefined), error: (e) => { falla = e; } }); enc.configure(conf(triat.codec, c.width, c.height));
    try {
      let n = 0;
      for (const a of actes) {
        para(); await a.prepara?.(); para();
        try {
          for (let i = 0; i < Math.round(a.dura * FPS); i++) {
            if (falla) throw falla; para(); x.save(); x.scale(dens, dens); a.pinta(x, i / FPS); x.restore();
            const f = new VideoFrame(c, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: n % (FPS * 2) === 0 }); f.close(); n++;
            avanc((fets + i / FPS) / total);
            // Es deixa respirar el telèfon: la pantalla ensenya el que es va creant i la cua no creix
            while (enc.encodeQueueSize > 4) await new Promise((ok) => setTimeout(ok, 4)); if (n % 2 === 0) await new Promise((ok) => setTimeout(ok, 0));
          }
        } finally { a.llenca?.(); }
        fets += a.dura;
      }
      await enc.flush(); if (falla) throw falla; mux.finalize(); return new File([target.buffer], 'ronda.mp4', { type: 'video/mp4' });
    } finally { if (enc.state !== 'closed') enc.close(); }
  }
  if (!ambGravadora()) throw new Error('sense');
  const mimeType = TIPUS.find((t) => MediaRecorder.isTypeSupported(t))!, flux = (c as HTMLCanvasElement & { captureStream(f: number): MediaStream }).captureStream(FPS), rec = new MediaRecorder(flux, { mimeType, videoBitsPerSecond: 8_000_000 }), tros: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) tros.push(e.data); }; const fi = new Promise<void>((ok, no) => { rec.onstop = () => ok(); rec.onerror = () => no(new Error('error')); });
  try {
    let engegat = false;
    for (const a of actes) {
      para(); if (engegat) rec.pause(); await a.prepara?.(); para(); x.save(); x.scale(dens, dens); a.pinta(x, 0); x.restore(); if (engegat) rec.resume(); else { rec.start(1000); engegat = true; }
      try {
        await new Promise<void>((ok, no) => { let t0 = 0; const pas = (t: number) => { t0 ||= t; const s = (t - t0) / 1000; if (document.hidden) { no(new Error('amagat')); return; } if (aturat()) { no(new Error('aturat')); return; } x.save(); x.scale(dens, dens); a.pinta(x, Math.min(s, a.dura - 0.01)); x.restore(); avanc((fets + Math.min(s, a.dura)) / total); if (s < a.dura) requestAnimationFrame(pas); else ok(); }; requestAnimationFrame(pas); });
      } finally { a.llenca?.(); }
      fets += a.dura;
    }
    rec.stop(); await fi; const tipus = (rec.mimeType || mimeType).split(';')[0]!; if (!tros.length) throw new Error('buit'); return new File(tros, `ronda.${tipus.includes('mp4') ? 'mp4' : 'webm'}`, { type: tipus });
  } finally { if (rec.state !== 'inactive') rec.stop(); flux.getTracks().forEach((t) => t.stop()); }
}
