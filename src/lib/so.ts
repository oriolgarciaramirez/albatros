/** Sons curts generats al moment. A l'iPhone només sonen si l'interruptor de silenci està desactivat. */
let ctx: AudioContext | null = null;
export async function desperta(): Promise<AudioContext> { ctx ??= new AudioContext(); if (ctx.state !== 'running') await ctx.resume(); return ctx; }
export function to(c: AudioContext, quan: number, hz: number, dur = 0.07, vol = 0.5) {
  const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0, quan); g.gain.linearRampToValueAtTime(vol, quan + 0.004); g.gain.exponentialRampToValueAtTime(0.001, quan + dur); o.connect(g).connect(c.destination); o.start(quan); o.stop(quan + dur + 0.02);
}
