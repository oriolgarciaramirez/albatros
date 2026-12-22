#!/usr/bin/env python3
"""Prepara el relleu de cada camp a partir del model d'elevacions de l'ICGC (LiDAR 2021-2023, CC BY 4.0).

  pip install numpy scipy pillow pyproj
  python3 eines/relleu.py [id-de-camp ...]     sense arguments, tots els que falten

Fa servir el WMS públic. El servei pinta cada tessel·la en grisos, del punt més baix al més alt, i GetFeatureInfo dona
el valor exacte d'un punt. Amb el mínim, el màxim i un punt de control es recupera l'alçada de tota la tessel·la.
Si el punt de control no quadra, la tessel·la es descarta: no s'inventa cap alçada.

Fitxer: gzip de [uint32 mida][JSON capçalera][int16 en deltes per files]. Vegeu src/lib/relleu.ts.
"""
import sys, os, io, re, json, glob, gzip, time, struct, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import uniform_filter, map_coordinates
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = 'https://geoserveis.icgc.cat/servei/catalunya/elevacions-territorial/wms?'
L50, L1 = 'model-elevacions-terreny-catalunya-lidar-50cm-2021-2023', 'model-elevacions-terreny-catalunya-lidar-1m-2021-2023'
T = Transformer.from_crs(4258, 25831, always_xy=True)
ex, ey = ThreadPoolExecutor(5), ThreadPoolExecutor(5)

def get(q):
    q = {'service': 'WMS', 'version': '1.3.0', 'crs': 'EPSG:25831', 'STYLES': '', **q}
    for k in range(7):
        try: return urllib.request.urlopen(B + urllib.parse.urlencode(q), timeout=60).read()
        except Exception as e: err = e; time.sleep(1.5 * 2 ** k)
    raise err
def info(l, x, y, r):
    d = get(dict(request='GetFeatureInfo', LAYERS=l, QUERY_LAYERS=l, bbox=f'{x-r*2.5},{y-r*2.5},{x+r*2.5},{y+r*2.5}', width=5, height=5, i=2, j=2, format='image/png', info_format='text/plain')).decode()
    m = re.search(r"value_0 = '([^']+)'", d); v = float(m[1]) if m else None
    return None if v is None or v < -900 else v
def tessela(l, x0, y0, n, r):
    """Matriu n x n d'alçades, fila 0 al nord. NaN on no hi ha dada."""
    a = np.array(Image.open(io.BytesIO(get(dict(request='GetMap', LAYERS=l, bbox=f'{x0},{y0},{x0+n*r},{y0+n*r}', width=n, height=n, format='image/png', transparent='true')))).convert('RGBA'))
    g, be = a[..., 0].astype(float), a[..., 3] > 250
    if not be.any(): return np.full((n, n), np.nan)
    lo, hi = g[be].min(), g[be].max()
    P = [tuple(np.argwhere(be & (g == lo))[0]), tuple(np.argwhere(be & (g == hi))[0])]
    c = np.argwhere(be & (np.abs(g - (lo + hi) / 2) <= max(2, (hi - lo) / 8))); P.append(tuple(c[len(c) // 2]) if len(c) else P[0])
    z = [info(l, x0 + (j + .5) * r, y0 + (n - i - .5) * r, r) for i, j in P]
    if any(v is None for v in z): return np.full((n, n), np.nan)
    pas = (z[1] - z[0]) / (hi - lo) if hi > lo else 0
    o = z[0] + (g - lo) * pas
    if abs(o[P[2]] - z[2]) > max(.03, pas * 1.6): print('   control malament', l[-20:], x0, y0, o[P[2]], z[2], flush=True); return np.full((n, n), np.nan)
    o[~be] = np.nan
    return o
def mosaic(x0, y0, x1, y1, n=256):
    nx, ny = int(np.ceil((x1 - x0) / n)), int(np.ceil((y1 - y0) / n)); m = np.full((ny * n, nx * n), np.nan)
    f = {(i, j): ex.submit(tessela, L1, x0 + j * n, y0 + i * n, n, 1) for i in range(ny) for j in range(nx)}
    for (i, j), t in f.items(): m[(ny - 1 - i) * n:(ny - i) * n, j * n:(j + 1) * n] = t.result()
    return m, y0 + ny * n
def mostra(m, x0, ytop, r, lat, lng, finestra):
    """Mitjana de la finestra (en cel·les) i lectura a cada node lat/lng."""
    v = ~np.isnan(m); s = uniform_filter(np.where(v, m, 0), finestra, mode='nearest'); w = uniform_filter(v.astype(float), finestra, mode='nearest')
    with np.errstate(all='ignore'): q = np.where(w > .5, s / w, np.nan)
    X, Y = T.transform(lng, lat); i, j = (ytop - Y) / r - .5, (X - x0) / r - .5
    ok = map_coordinates(np.nan_to_num(q), [i, j], order=1, mode='nearest'); nan = map_coordinates(np.isnan(q).astype(float), [i, j], order=1, mode='nearest') > .01
    return np.where(nan, np.nan, ok)
def codifica(z, unitat):
    base = float(np.nanmin(z)); q = np.where(np.isnan(z), -32768, np.round((np.nan_to_num(z) - base) / unitat)).astype(np.int32)
    # Delta respecte del veí de l'esquerra; les cel·les buides repeteixen el valor i es marquen a part amb un bit
    buit = q == -32768; f = q.ravel().copy()
    for k in range(len(f)):
        if buit.ravel()[k]: f[k] = f[k - 1] if k else 0
    d = np.diff(f, prepend=0).astype(np.int16)
    return base, d, buit
def camp(c):
    G = [(r['id'], h['numero'], h['posicions']) for r in c['recorreguts'] for h in r['forats'] if h.get('posicions') and h['posicions'].get('centre')]
    P = [(p['lng'], p['lat']) for _, _, h in G for k in ('tee', 'entrada', 'centre', 'fons') if (p := h.get(k))] + [(o['lng'], o['lat']) for _, _, h in G for o in h.get('obstacles', [])]
    X, Y = T.transform(c['lng'], c['lat'])
    if len(G) >= 6:
        x, y = T.transform([p[0] for p in P], [p[1] for p in P]); m = 70; b = [min(x) - m, min(y) - m, max(x) + m, max(y) + m]; pas = 4
    else:
        s = 320 if c['tipus'] == 'pitch_and_putt' else 640; b = [X - s, Y - s, X + s, Y + s]; pas = 5
    b = [int(np.floor(b[0])), int(np.floor(b[1])), int(np.ceil(b[2])), int(np.ceil(b[3]))]
    M, top = mosaic(*b)
    inv = Transformer.from_crs(25831, 4258, always_xy=True)
    lo, la = inv.transform([b[0], b[2], b[0], b[2]], [b[1], b[1], b[3], b[3]])
    lat0, lat1, lng0, lng1 = max(la[0], la[1]), min(la[2], la[3]), max(lo[0], lo[2]), min(lo[1], lo[3])
    dlat, dlng = pas / 111080, pas / (111320 * np.cos(np.radians(lat0)))
    ny, nx = int((lat1 - lat0) / dlat), int((lng1 - lng0) / dlng)
    A, O = np.meshgrid(lat0 + np.arange(ny) * dlat, lng0 + np.arange(nx) * dlng, indexing='ij')
    Z = mostra(M, b[0], top, 1, A, O, pas)
    if np.isnan(Z).mean() > .5: print('   sense prou dades', c['id']); return None
    base, d, buit = codifica(Z, .05)
    cap = dict(v=1, id=c['id'], font='ICGC, model d\'elevacions del terreny, LiDAR 2021-2023', llicencia='CC BY 4.0', terreny=dict(lat=round(lat0, 7), lng=round(lng0, 7), dlat=dlat, dlng=dlng, nx=nx, ny=ny, base=round(base, 2), unitat=.05), greens=[])
    trossos, buits = [d], [buit]
    def green(g):
        rid, n, h = g; q = h['centre']; x, y = T.transform(q['lng'], q['lat']); m = 48; r = .5
        x0, y0 = int(round(x - m / 2)), int(round(y - m / 2)); t = tessela(L50, x0, y0, int(m / r), r)
        n1 = 41; dla, dlo = 1 / 111080, 1 / (111320 * np.cos(np.radians(q['lat'])))
        A, O = np.meshgrid(q['lat'] + (np.arange(n1) - 20) * dla, q['lng'] + (np.arange(n1) - 20) * dlo, indexing='ij')
        return rid, n, dla, dlo, q, n1, mostra(t, x0, y0 + m, r, A, O, 3)
    for rid, n, dla, dlo, q, n1, z in ey.map(green, G):
        if np.isnan(z).any(): print('   green sense dada', rid, n); continue
        bz, dz, bu = codifica(z, .005)
        cap['greens'].append(dict(r=rid, n=n, lat=round(q['lat'] - 20 * dla, 8), lng=round(q['lng'] - 20 * dlo, 8), dlat=dla, dlng=dlo, nx=n1, ny=n1, base=round(bz, 3), unitat=.005)); trossos.append(dz)
    j = json.dumps(cap, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 2)
    dades = struct.pack('<I', len(j)) + j + b''.join(t.astype('<i2').tobytes() for t in trossos) + np.packbits(buit).tobytes()
    f = f"{R}/public/relleu/{c['id']}.bin"; open(f, 'wb').write(gzip.compress(dades, 9, mtime=0))
    print(c['id'], f'{nx}x{ny}', len(cap['greens']), 'greens', os.path.getsize(f) // 1024, 'kB', f'{np.nanmin(Z):.0f}-{np.nanmax(Z):.0f} m', flush=True)
if __name__ == '__main__':
    os.makedirs(f'{R}/public/relleu', exist_ok=True)
    C = [json.load(open(f)) for f in sorted(glob.glob(f'{R}/dades/camps/*.json'))]
    v = sys.argv[1:]
    C = [c for c in C if (c['id'] in v if v else not os.path.exists(f"{R}/public/relleu/{c['id']}.bin"))]
    C.sort(key=lambda c: -sum(1 for r in c['recorreguts'] for h in r['forats'] if h.get('posicions')))
    for c in C: camp(c)
