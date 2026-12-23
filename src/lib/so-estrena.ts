/** Els sons de l'estrena, sintetitzats: cap fitxer. Només sonen després d'un toc, i l'iPhone els calla amb l'interruptor de silenci. */
let ac: AudioContext | null = null;
export function preparaSo() { try { ac ??= new AudioContext(); void ac.resume(); } catch { ac = null; } }
export function callaSo() { void ac?.close().catch(() => {}); ac = null; }

function nota(f: number, quan: number, dura: number, vol: number, forma: OscillatorType = 'sine', cap = f) {
  if (!ac) return; const t = ac.currentTime + quan, o = ac.createOscillator(), g = ac.createGain();
  o.type = forma; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(cap, t + dura);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dura + 0.02);
}
/** El pal contra la bola, i l'aire que talla */
export function soCop() {
  nota(2100, 0, 0.07, 0.35, 'triangle', 900); nota(190, 0, 0.16, 0.4, 'sine', 70);
  if (!ac) return; const n = Math.floor(ac.sampleRate * 0.9), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.9);
  g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); s.connect(f).connect(g).connect(ac.destination); s.start(t);
}
/** La bola que repica dins la copa */
export function soCopa() { [[0, 1250], [0.07, 980], [0.12, 1180], [0.16, 900]].forEach(([q, f], i) => nota(f!, q!, 0.07, 0.22 / (1 + i * 0.5), 'square', f! * 0.8)); }
/** Un acord curt per celebrar */
export function soFesta() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, i * 0.09, 1.1, 0.12, 'triangle')); }
