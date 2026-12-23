/**
 * Motor de les partides en directe, sobre Firestore en temps real. Regles d'accés a firestore.rules i reconciliació a directe.ts.
 * partides/{codi} · jugadors/{id} · resultats/{jugador_forat} · posicions/{uid} · cops/{uid}
 */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, signInAnonymously } from 'firebase/auth';
import { arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocsFromServer, getFirestore, onSnapshot, runTransaction, serverTimestamp, setDoc, Timestamp, writeBatch, type DocumentData, type QuerySnapshot } from 'firebase/firestore';
import { liveQuery } from 'dexie';
import type { Ronda } from '../tipus';
import { CONFIG } from '../firebase.config';
import { bd, nomPalDe } from './bd';
import { ambJugadors, calEnviar, clau, condicions, nouCodi, reanomena, reconcilia, resol, rondaDeGrup, type Base, type Condicions, type CopDirecte, type JugadorDirecte, type Posicio, type Resultat } from './directe';
import { nouId } from './format';
import { distancia } from './geo';
import { copsDeJoc, RONDA_DIRECTE_MS } from './ronda';
import { canviaRonda } from './rondaViva';
import { mevaPosicio, posaViu, viuAra, type Convidat, type EstatViu } from './viu';

// Una app a part de la dels comptes: s'hi entra sense correu, i no toca la sessió de ningú
const app = initializeApp(__PROVES__ ? { apiKey: 'demo', projectId: 'demo-rius', authDomain: 'localhost' } : CONFIG!, 'directe');
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const fs = getFirestore(app);
if (__PROVES__) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, '127.0.0.1', 8085); }

export const MAX_JUGADORS = 4;
const amb = <T,>(p: Promise<T>, ms = 12_000): Promise<T> => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('temps')), ms))]);
async function identitat(crea = true): Promise<string | null> { await auth.authStateReady(); return auth.currentUser?.uid ?? (crea ? (await amb(signInAnonymously(auth))).user.uid : null); }
const P = (codi: string) => doc(fs, 'partides', codi), J = (codi: string) => collection(P(codi), 'jugadors'), R = (codi: string) => collection(P(codi), 'resultats'), S = (codi: string) => collection(P(codi), 'posicions'), C = (codi: string) => collection(P(codi), 'cops');
const mil = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : Date.now());
const aJugador = (id: string, d: DocumentData): JugadorDirecte => ({ id, nom: d.nom, hi: d.hi, hj: d.hj, fora: d.fora, sense: d.sense, ordre: d.ordre });
const deJugador = ({ id: _, ...x }: JugadorDirecte) => ({ ...x, m: serverTimestamp() });
const aResultat = (d: DocumentData): Resultat => ({ j: d.j, f: d.f, c: d.c, a: d.a, p: d.p, per: d.per, v: d.v, q: d.q });

/** Comparteix una ronda. Els qui ja hi eren sense telèfon continuen, i els apunta qui sigui de la partida. */
export async function crea(r: Ronda): Promise<string> {
  const uid = (await identitat())!, jo = r.jugadors.find((j) => j.jo)!, codi = nouCodi(), b = writeBatch(fs);
  const js: JugadorDirecte[] = r.jugadors.map((j, ordre) => ({ id: j.jo ? uid : j.id, nom: j.nom.slice(0, 40), hi: j.hi, hj: j.handicapJoc, fora: false, sense: !j.jo, ordre }));
  b.set(P(codi), { amo: uid, js: js.map((j) => j.id), vetats: [], d: JSON.stringify(condicions(r)), creada: serverTimestamp() });
  for (const j of js) b.set(doc(J(codi), j.id), deJugador(j));
  await amb(b.commit());
  await canviaRonda(r.id, (x) => ({ ...reanomena(x, jo.id, uid), directe: { codi, uid, amo: true, posicio: false } }));
  return codi;
}
/** Mira una partida sense entrar-hi. */
export async function mira(codi: string): Promise<Convidat> {
  const p = await amb(getDocFromServer(P(codi))); if (!p.exists()) throw new Error('no-existeix');
  const [js, rs] = await amb(Promise.all([getDocsFromServer(J(codi)), getDocsFromServer(R(codi))])), l = js.docs.map((d) => aJugador(d.id, d.data())), base = Object.fromEntries(rs.docs.map((d) => [d.id, aResultat(d.data())]));
  return { ronda: rondaDeGrup(codi, JSON.parse(p.get('d')) as Condicions, l, base, ''), jugadors: l, amo: p.get('amo'), creada: mil(p.get('creada')) };
}
/** Entra a una partida i en crea la targeta en aquest telèfon. Si ja hi eres, la recupera. */
export async function uneix(codi: string, qui: { nom: string; hi: number | null }): Promise<string> {
  const uid = (await identitat())!, tret = await bd.rondes.filter((r) => r.directe?.codi === codi && r.directe.uid === uid).first();
  let meu: JugadorDirecte | null = null;
  const cond = await amb(runTransaction(fs, async (tx) => {
    const p = await tx.get(P(codi)); if (!p.exists()) throw new Error('no-existeix');
    const js = p.get('js') as string[], c = JSON.parse(p.get('d')) as Condicions;
    if ((p.get('vetats') as string[]).includes(uid)) throw new Error('vetat');
    if (Date.now() - mil(p.get('creada')) > RONDA_DIRECTE_MS) throw new Error('caducada');
    const abans = await tx.get(doc(J(codi), uid)); if (abans.exists()) meu = { ...aJugador(uid, abans.data()), fora: false };
    if (!js.includes(uid)) {
      if (js.length >= MAX_JUGADORS) throw new Error('plena');
      tx.update(P(codi), { js: arrayUnion(uid) });
      tx.set(doc(J(codi), uid), deJugador(meu = { id: uid, nom: (qui.nom || '?').slice(0, 40), hi: qui.hi, hj: copsDeJoc(qui.hi, c.copia.tee, c.percentatge, c.foratsJugats.length), fora: false, sense: false, ordre: abans.exists() ? abans.get('ordre') : Date.now() % 1e9 + 10 }));
    }
    return { c, amo: p.get('amo') === uid };
  }));
  if (tret) return tret.id;
  const [js, rs] = await amb(Promise.all([getDocsFromServer(J(codi)), getDocsFromServer(R(codi))])), id = nouId(), base: Base = Object.fromEntries(rs.docs.map((d) => [d.id, aResultat(d.data())]));
  // La llista pot ser d'un instant abans d'entrar-hi: jo hi soc sempre
  const l = [...js.docs.map((d) => aJugador(d.id, d.data())).filter((x) => x.id !== uid), meu!];
  const ronda: Ronda = { ...rondaDeGrup(id, cond.c, l, base, uid), comencada: cond.c.comencada ?? new Date().toISOString(), directe: { codi, uid, amo: cond.amo, posicio: false } };
  await bd.rondes.add(ronda); await bd.directes.put({ codi, base });
  return id;
}
async function treuPropis(codi: string, id: string) { await Promise.allSettled([deleteDoc(doc(S(codi), id)), deleteDoc(doc(C(codi), id))]); }
/** Deixa la partida. La targeta es queda al telèfon amb el que hi havia, i els altres veuen que has marxat. */
export async function surt(rondaId: string, codi: string) {
  atura(); const uid = (await identitat())!;
  await amb(treuPropis(codi, uid)).catch(() => {});
  await amb(runTransaction(fs, async (tx) => { const p = await tx.get(P(codi)); if (!p.exists() || !(p.get('js') as string[]).includes(uid)) return; tx.update(doc(J(codi), uid), { fora: true, m: serverTimestamp() }); tx.update(P(codi), { js: arrayRemove(uid) }); }));
  await desvincula(rondaId, codi);
}
export async function desvincula(rondaId: string, codi: string) { atura(); await canviaRonda(rondaId, ({ directe: _, ...r }) => r); await bd.directes.delete(codi); }
/** Només qui l'ha creat. Treu algú; qui no té telèfon i no ha jugat desapareix del tot. */
export async function treu(codi: string, id: string, vetar: boolean) {
  await amb(runTransaction(fs, async (tx) => { const p = await tx.get(P(codi)); if (!p.exists()) return; tx.update(doc(J(codi), id), { fora: true, m: serverTimestamp() }); tx.update(P(codi), { js: arrayRemove(id), ...(vetar ? { vetats: arrayUnion(id) } : {}) }); }));
  await treuPropis(codi, id);
}
export async function afegeix(codi: string, r: Ronda, qui: { nom: string; hi: number | null }) {
  const id = nouId();
  await amb(runTransaction(fs, async (tx) => { const p = await tx.get(P(codi)); if (!p.exists()) throw new Error('no-existeix'); if ((p.get('js') as string[]).length >= MAX_JUGADORS) throw new Error('plena'); tx.update(P(codi), { js: arrayUnion(id) }); tx.set(doc(J(codi), id), deJugador({ id, nom: qui.nom.slice(0, 40), hi: qui.hi, hj: copsDeJoc(qui.hi, r.copia.tee, r.percentatge, r.foratsJugats.length), fora: false, sense: true, ordre: Date.now() % 1e9 + 10 })); }));
}
/** Esborra la partida del servidor. Cada telèfon conserva la seva targeta. */
export async function esborra(rondaId: string, codi: string) {
  atura(); await amb(identitat());
  for (const col of [S(codi), C(codi), R(codi), J(codi)]) { const x = await amb(getDocsFromServer(col)), b = writeBatch(fs); x.forEach((d) => b.delete(d.ref)); if (!x.empty) await amb(b.commit()); }
  await amb(deleteDoc(P(codi))); await desvincula(rondaId, codi);
}

// ---------- Sincronització

let aturaAra: (() => void) | null = null, rondaAra = '';
export function atura() { aturaAra?.(); aturaAra = null; rondaAra = ''; posaViu(null); }
export function connecta(r: Ronda) {
  if (rondaAra === r.id && aturaAra) return; atura(); rondaAra = r.id;
  const { codi, uid } = r.directe!, rondaId = r.id;
  let viu = true, base: Base | null = null, remots: Base = {}, jugadors: JugadorDirecte[] = [], js: string[] | null = null, rLlest = false, jLlest = false, cua = Promise.resolve(), pujant = false, espera = 2000, enviada: Posicio | null = null, copsEnviats = '', connectat = false;
  let tPuja: ReturnType<typeof setTimeout> | undefined; const baixes: (() => void)[] = [];
  let e: EstatViu = { rondaId, codi, uid, amo: '', connexio: 'connectant', contacte: null, pendents: 0, discrepancies: [], jugadors: [], posicions: {}, cops: {}, aturada: null };
  const posa = (c: Partial<EstatViu>) => { if (!viu) return; e = { ...e, ...c }; posaViu(e); };
  posaViu(e);
  const acaba = (aturada: EstatViu['aturada']) => { posa({ aturada, connexio: 'sense' }); tanca(); };
  const contacte = (ok: boolean) => { const nou = ok && navigator.onLine; if (nou !== connectat) { connectat = nou; if (nou) { espera = 2000; programa(100); void bat(); } } posa({ connexio: nou ? 'connectat' : e.contacte === null && navigator.onLine ? 'connectant' : 'sense', ...(nou ? { contacte: Date.now() } : {}) }); };

  // Els passos van d'un en un: mai dues reconciliacions a la vegada
  const pas = (f?: (r: Ronda) => Ronda) => (cua = cua.then(async () => {
    if (!viu || !base) return;
    let puja: Resultat[] = [], nova: Base = base, disc = e.discrepancies;
    const hi = await canviaRonda(rondaId, (a) => {
      let x = f ? f(a) : a; if (jLlest) x = ambJugadors(x, jugadors, uid);
      if (!rLlest) return x;
      const q = reconcilia(x, base!, remots, uid); puja = q.puja; nova = q.base; disc = q.discrepancies; base = nova; return q.ronda;
    });
    if (!hi) { tanca(); return; }
    // Primer la ronda i després el que tenien en comú: si l'app es tanca entremig, no es perd ni es repeteix res
    await bd.directes.put({ codi, base: nova });
    if (rLlest) { posa({ pendents: puja.length + disc.length, discrepancies: disc }); if (puja.length) programa(900); }
  }).catch((err) => { console.warn(err); }));
  const programa = (ms: number) => { clearTimeout(tPuja); tPuja = setTimeout(() => void envia(), ms); };
  const envia = async () => {
    if (!viu || !base || !rLlest || pujant || !connectat) return; pujant = true; let ha = false, error = false;
    try {
      // Mateixa cua i mateixa còpia que els passos: llegir-la pel compte podria veure-la vella i donar per esborrat el que acaba d'arribar
      let puja: Resultat[] = []; await (cua = cua.then(async () => { await canviaRonda(rondaId, (r) => { puja = reconcilia(r, base!, remots, uid).puja; return r; }); }).catch(() => {}));
      for (const p of puja) {
        const k = clau(p.j, p.f), ref = doc(R(codi), k);
        const be = await amb(runTransaction(fs, async (tx) => { const d = await tx.get(ref); if ((d.exists() ? (d.get('v') as number) : 0) !== p.v - 1) return false; tx.set(ref, { ...p, m: serverTimestamp() }); return true; }));
        if (!viu) return;
        // Si un altre s'ha avançat, el seu valor arribarà pel canal i es reconciliarà
        if (be) { ha = true; await (cua = cua.then(() => { if (!base) return; base = { ...base, [k]: p }; if ((remots[k]?.v ?? 0) < p.v) remots = { ...remots, [k]: p }; })); }
      }
    } catch (err) { error = true; console.warn(err); }
    finally { pujant = false; }
    if (ha || !error) void pas(); if (error && viu) { espera = Math.min(espera * 2, 60_000); programa(espera); }
  };

  /** Batec: diu que hi sóc i, només si ho he activat, on sóc i els cops que he mesurat. */
  const bat = async () => {
    if (!viu || !connectat || document.hidden || !js?.includes(uid)) return; const a = await bd.rondes.get(rondaId); if (!a?.directe) return;
    const g = a.directe.posicio ? mevaPosicio() : null, n: Posicio = { id: uid, lat: g?.lat ?? null, lng: g?.lng ?? null, p: g ? Math.round(g.precisio) : null, f: a.foratActual, t: Date.now() };
    const apaga = enviada?.lat != null && !a.directe.posicio;
    if (apaga || calEnviar(enviada, n, (x, y) => distancia({ lat: x.lat!, lng: x.lng! }, { lat: y.lat!, lng: y.lng! }))) { const abans = enviada; enviada = n; await setDoc(doc(S(codi), uid), { lat: n.lat, lng: n.lng, p: n.p, f: n.f, t: serverTimestamp() }).catch(() => { enviada = abans; }); }
    const pals = a.directe.posicio && a.cops.length ? await bd.pals.toArray() : [], l: CopDirecte[] = a.directe.posicio ? a.cops.slice(-200).map((c) => ({ f: c.numeroForat, i: [c.inici.lat, c.inici.lng], e: [c.final.lat, c.final.lng], m: Math.round(c.metresLaser ?? c.metres), p: c.palId ? nomPalDe(pals, c.palId) : null, q: c.quan })) : [], d = JSON.stringify(l);
    if (d !== copsEnviats && (copsEnviats || l.length)) { const abans = copsEnviats; copsEnviats = d; await (l.length ? setDoc(doc(C(codi), uid), { d, m: serverTimestamp() }) : deleteDoc(doc(C(codi), uid))).catch(() => { copsEnviats = abans; }); }
  };

  const tanca = () => { viu = false; clearTimeout(tPuja); baixes.splice(0).forEach((f) => f()); };
  aturaAra = tanca;
  const mal = (err: unknown) => { const c = String((err as { code?: string }).code); if (/permission-denied/.test(c)) { if (js && !js.includes(uid)) acaba('fora'); } else contacte(false); };
  const servidor = (s: QuerySnapshot) => !s.metadata.fromCache;
  void (async () => {
    base = (await bd.directes.get(codi))?.base ?? {};
    if ((await identitat(false).catch(() => null)) !== uid || !viu) { if (viu) posa({ connexio: 'sense' }); return; }
    const mm = { includeMetadataChanges: true };
    baixes.push(
      onSnapshot(P(codi), mm, (d) => {
        if (d.metadata.fromCache) return; if (!d.exists()) { acaba('esborrada'); return; }
        const primer = !js; js = d.get('js') as string[]; posa({ amo: d.get('amo') });
        if (!js.includes(uid)) { acaba('fora'); return; }
        if (primer) {
          baixes.push(onSnapshot(S(codi), (s) => posa({ posicions: Object.fromEntries(s.docs.map((x) => { const v = x.data({ serverTimestamps: 'estimate' }); return [x.id, { id: x.id, lat: v.lat, lng: v.lng, p: v.p, f: v.f, t: mil(v.t) }]; })) }), mal),
            onSnapshot(C(codi), (s) => posa({ cops: Object.fromEntries(s.docs.map((x) => [x.id, JSON.parse(x.get('d')) as CopDirecte[]])) }), mal));
          void bat();
        }
      }, mal),
      onSnapshot(J(codi), mm, (s) => { if (!jLlest && !servidor(s)) return; jLlest = true; jugadors = s.docs.map((d) => aJugador(d.id, d.data())).sort((a, b) => a.ordre - b.ordre); posa({ jugadors }); void pas(); }, mal),
      onSnapshot(R(codi), mm, (s) => {
        if (servidor(s)) rLlest = true; contacte(servidor(s)); if (!rLlest) return;
        // Mai enrere: una còpia vella de la memòria no ha de tapar una versió més nova
        let nou = false; s.docChanges().forEach((x) => { const d = aResultat(x.doc.data()); if ((remots[x.doc.id]?.v ?? 0) < d.v) { remots = { ...remots, [x.doc.id]: d }; nou = true; } });
        if (nou || servidor(s)) void pas();
      }, mal),
    );
    const sub = liveQuery(() => bd.rondes.get(rondaId)).subscribe({ next: (x) => { if (!x) { tanca(); return; } if (!x.directe) { atura(); return; } void pas(); void bat(); }, error: () => {} });
    baixes.push(() => sub.unsubscribe());
    const id = setInterval(() => void bat(), 15_000), xarxa = () => contacte(navigator.onLine && connectat), torna = () => { if (!document.hidden) { void pas(); void bat(); } };
    addEventListener('offline', xarxa); document.addEventListener('visibilitychange', torna);
    baixes.push(() => { clearInterval(id); removeEventListener('offline', xarxa); document.removeEventListener('visibilitychange', torna); });
  })();
  decideix = (k, meu) => pas((a) => { const x = resol(a, base!, remots, k, meu); base = x.base; return x.ronda; });
}
let decideix: ((k: string, meu: boolean) => Promise<void>) | null = null;
export const tria = async (k: string, meu: boolean) => { if (viuAra()) await decideix?.(k, meu); };
/** Compartir o no on sóc. En apagar-ho s'esborra l'última posició i els cops del servidor. */
export const comparteixPosicio = (rondaId: string, si: boolean) => canviaRonda(rondaId, (r) => (r.directe ? { ...r, directe: { ...r.directe, posicio: si } } : r));

/** Segueix una partida sense jugar-hi: només resultats, mai posicions. */
export function segueix(codi: string, f: (x: { convidat: Convidat | null; connexio: 'connectant' | 'connectat' | 'sense'; contacte: number | null; error: unknown }) => void): () => void {
  let p: { d: Condicions; amo: string; creada: number } | null = null, js: JugadorDirecte[] | null = null, rs: Base | null = null, connexio: 'connectant' | 'connectat' | 'sense' = 'connectant', contacte: number | null = null, error: unknown = null;
  const diu = () => f({ convidat: p && js && rs ? { ronda: rondaDeGrup(codi, p.d, js, rs, ''), jugadors: js, amo: p.amo, creada: p.creada } : null, connexio, contacte, error }), mal = (e: unknown) => { error = e; connexio = 'sense'; diu(); }, viu = (cau: boolean) => { if (cau || !navigator.onLine) { if (contacte !== null || !navigator.onLine) connexio = 'sense'; } else { connexio = 'connectat'; contacte = Date.now(); } };
  const mm = { includeMetadataChanges: true }, fora = () => { connexio = 'sense'; diu(); };
  const b = [
    onSnapshot(P(codi), mm, (d) => { if (d.metadata.fromCache && !p) return; if (!d.exists()) { mal(new Error('no-existeix')); return; } p = { d: JSON.parse(d.get('d')) as Condicions, amo: d.get('amo'), creada: mil(d.get('creada')) }; diu(); }, mal),
    onSnapshot(J(codi), mm, (s) => { if (s.metadata.fromCache && !js) return; js = s.docs.map((d) => aJugador(d.id, d.data())); diu(); }, mal),
    onSnapshot(R(codi), mm, (s) => { viu(s.metadata.fromCache); if (!s.metadata.fromCache || rs) rs = Object.fromEntries(s.docs.map((d) => [d.id, aResultat(d.data())])); diu(); }, mal),
  ];
  addEventListener('offline', fora); return () => { b.forEach((x) => x()); removeEventListener('offline', fora); };
}

/** Les partides que vaig crear fa més d'una setmana s'esborren soles del servidor. Les targetes queden als telèfons. */
export async function neteja() {
  const uid = await identitat(false); if (!uid) return;
  for (const r of await bd.rondes.filter((x) => !!x.directe).toArray()) { if (Date.now() - new Date(r.data).getTime() < 7 * 864e5 || r.directe!.uid !== uid) continue; if (r.directe!.amo) await esborra(r.id, r.directe!.codi).catch(() => {}); else await desvincula(r.id, r.directe!.codi); }
}
