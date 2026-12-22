// Comprova el contrast de cada color d'accent (WCAG AA, 4,5) sobre els fons on es fa servir.
const L = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const C = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mescla = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');
const A = { verd: ['#0a6b3b', '#3ecf7e'], blau: ['#0b5cad', '#7cb8ff'], marina: ['#0b6470', '#4fd0dc'], lila: ['#5b3fb0', '#b9a3ff'], magenta: ['#a3195b', '#ff8fbe'], taronja: ['#9a4100', '#ffab66'] };
let mal = 0;
for (const [n, [c, f]] of Object.entries(A)) {
  const p = { 'clar/fons': C(c, '#f1f3ef'), 'clar/carta': C(c, '#ffffff'), 'clar/carta2': C(c, '#e9ede7'), 'clar/botó': C(c, '#ffffff'), 'clar/suau': C(c, mescla(c, '#ffffff', 0.13)), 'fosc/fons': C(f, '#000000'), 'fosc/carta': C(f, '#1a1e1b'), 'fosc/carta2': C(f, '#282e2a'), 'fosc/botó': C(f, '#06140c'), 'fosc/suau': C(f, mescla(f, '#0c0f0d', 0.2)) };
  for (const [k, v] of Object.entries(p)) if (v < 4.5) { mal++; console.log(n, k, v.toFixed(2)); }
}
console.log(mal ? `${mal} contrastos per sota de 4,5` : "Tots els colors d'accent passen de 4,5"); process.exit(mal ? 1 : 0);
