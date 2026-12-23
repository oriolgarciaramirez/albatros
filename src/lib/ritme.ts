/**
 * El bucle de tots els 3D: un sol dibuix per imatge i només mentre alguna cosa es mou. Si el telèfon no hi arriba, baixa la resolució
 * mentre dura el moviment i la recupera quan s'atura. `pas` rep els segons de debò que han passat i diu si encara cal continuar.
 */
export function creaBucle(o: { pas: (dt: number, t: number) => boolean; dibuixa: () => void; mida: (dens: number) => void; maxim: number }) {
  const nivells = [o.maxim, 1.5, 1.15, 0.9].filter((x, i) => i === 0 || x < o.maxim - 0.1); let nivell = 0, posat = 0, id = 0, abans = 0, mitjana = 16, vistos = 0, repos = 0, lentes = 0, mort = false, visible = true;
  const densitat = (n: number) => { if (posat !== n) { posat = n; o.mida(nivells[n]!); } };
  const imatge = (t: number) => {
    id = 0; if (mort || !visible) return; const real = abans ? t - abans : 16; abans = t;
    // Una aturada sola no compta. Dues imatges molt lentes seguides, sí: es baixa del tot de cop, en lloc d'esperar-ne quinze
    if (real > 150 && real < 3000) { if (++lentes > 1 && nivell < nivells.length - 1) nivell = nivells.length - 1; } else lentes = 0;
    if (real < 260) { mitjana += (real - mitjana) * 0.1; vistos++; if (vistos > 14 && mitjana > 24 && nivell < nivells.length - 1) { nivell++; mitjana = 16; vistos = 0; } }
    const viu = o.pas(Math.min(0.1, real / 1000), t); densitat(nivell); o.dibuixa(); clearTimeout(repos);
    if (viu) id = requestAnimationFrame(imatge); else { abans = 0; vistos = lentes = 0; if (posat) repos = window.setTimeout(() => { if (!mort && !id) { densitat(0); o.dibuixa(); } }, 140); }
  };
  return {
    /** Demana imatges fins que `pas` digui que no cal: per molts avisos que arribin alhora, n'hi ha un de sol */ desperta() { if (!id && !mort) id = requestAnimationFrame(imatge); },
    /** El llenç ha canviat de mida */ refes() { o.mida(nivells[posat]!); }, nivell: () => nivell, veu(v: boolean) { visible = v; if (v) this.desperta(); },
    atura() { mort = true; cancelAnimationFrame(id); clearTimeout(repos); },
  };
}
