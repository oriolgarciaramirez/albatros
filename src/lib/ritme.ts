/**
 * Manté el 3D fluid a qualsevol telèfon: com a màxim un dibuix per imatge, menys resolució mentre es mou si no hi arriba,
 * i la resolució sencera quan s'atura. `mida` rep la densitat de píxels que toca.
 */
export function creaRitme(dibuixa: () => void, mida: (dens: number) => void, maxim: number) {
  const nivells = [maxim, 1.5, 1.15, 0.85].filter((x, i) => i === 0 || x < maxim - 0.1); let nivell = 0, posat = 0, id = 0, abans = 0, mitjana = 16, repos = 0, mort = false;
  const densitat = (n: number) => { if (posat === n) return; posat = n; mida(nivells[n]!); };
  const pinta = (t: number) => {
    const dt = t - abans; abans = t; if (dt > 0 && dt < 260) { mitjana += (dt - mitjana) * 0.12; if (mitjana > 25 && nivell < nivells.length - 1) { nivell++; mitjana = 16; } }
    densitat(nivell); dibuixa(); clearTimeout(repos); repos = window.setTimeout(() => { if (!mort && posat) { densitat(0); dibuixa(); } }, 260);
  };
  return {
    /** Dibuix d'una animació, cridat dins de requestAnimationFrame */ pinta,
    /** Demana un dibuix: per molts avisos que arribin alhora, se'n fa un de sol */ demana() { if (!id && !mort) id = requestAnimationFrame((t) => { id = 0; if (!mort) pinta(t); }); },
    /** Canvi de mida del llenç */ refes() { mida(nivells[posat]!); }, nivell: () => nivell,
    atura() { mort = true; cancelAnimationFrame(id); clearTimeout(repos); },
  };
}
