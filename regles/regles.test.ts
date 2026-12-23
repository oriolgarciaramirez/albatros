// S'executa amb l'emulador: npm run regles
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-rius', firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') } }); });
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());
const de = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const reg = (o = {}) => ({ t: 'rondes', i: 'a', d: '{}', e: false, v: 1, m: serverTimestamp(), ...o });
const ref = (uid: string | null, propietari: string, id = 'rondes__a') => doc(de(uid), `usuaris/${propietari}/dades/${id}`);

describe('regles de Firestore', () => {
  it('cadascú llegeix, escriu i esborra el que és seu', async () => {
    await assertSucceeds(setDoc(ref('pau', 'pau'), reg()));
    await assertSucceeds(getDoc(ref('pau', 'pau')));
    await assertSucceeds(getDocs(collection(de('pau'), 'usuaris/pau/dades')));
    await assertSucceeds(setDoc(ref('pau', 'pau'), reg({ v: 2, d: '[1]' })));
    await assertSucceeds(deleteDoc(ref('pau', 'pau')));
  });
  it('ningú no veu ni toca les dades d\'un altre', async () => {
    await assertSucceeds(setDoc(ref('pau', 'pau'), reg()));
    for (const uid of ['marta', null]) {
      await assertFails(getDoc(ref(uid, 'pau')));
      await assertFails(getDocs(collection(de(uid), 'usuaris/pau/dades')));
      await assertFails(setDoc(ref(uid, 'pau'), reg({ v: 2 })));
      await assertFails(setDoc(ref(uid, 'pau', 'rondes__b'), reg({ i: 'b' })));
      await assertFails(deleteDoc(ref(uid, 'pau')));
      await assertFails(getDocs(collectionGroup(de(uid), 'dades')));
    }
  });
  it('la resta de la base de dades és tancada', async () => {
    await assertFails(setDoc(doc(de('pau'), 'usuaris/pau'), { x: 1 }));
    await assertFails(setDoc(doc(de('pau'), 'altres/x'), { x: 1 }));
    await assertFails(getDocs(collection(de('pau'), 'usuaris')));
  });
  it('rebutja registres mal fets', async () => {
    for (const o of [{ t: 'altres' }, { i: 'b' }, { d: 3 }, { d: 'x'.repeat(900001) }, { e: 'no' }, { v: 0 }, { v: 1.5 }, { m: Timestamp.fromMillis(0) }, { extra: 1 }]) await assertFails(setDoc(ref('pau', 'pau'), reg(o)));
    const { d: _d, ...sense } = reg();
    await assertFails(setDoc(ref('pau', 'pau'), sense));
  });
  it('la versió ha de pujar d\'un en un', async () => {
    await assertFails(setDoc(ref('pau', 'pau'), reg({ v: 2 })));
    await assertSucceeds(setDoc(ref('pau', 'pau'), reg()));
    for (const v of [1, 3]) await assertFails(setDoc(ref('pau', 'pau'), reg({ v })));
    await assertFails(updateDoc(ref('pau', 'pau'), { d: 'z' }));
  });
});

describe('regles de les partides en directe', () => {
  const COD = 'ABCDEFGH', p = (uid: string | null, cua = '') => doc(de(uid), `partides/${COD}${cua}`);
  const partida = (o = {}) => ({ amo: 'anna', js: ['anna', 'convidat'], vetats: [], d: '{}', creada: serverTimestamp(), ...o });
  const jug = (o = {}) => ({ nom: 'X', hi: null, hj: 0, fora: false, sense: false, ordre: 0, m: serverTimestamp(), ...o });
  const res = (o = {}) => ({ j: 'anna', f: 1, c: 4, a: false, p: null, per: 'anna', v: 1, q: null, m: serverTimestamp(), ...o });
  const crea = async () => { const d = de('anna'), b = writeBatch(d as never); b.set(doc(d, `partides/${COD}`), partida()); b.set(doc(d, `partides/${COD}/jugadors/anna`), jug()); b.set(doc(d, `partides/${COD}/jugadors/convidat`), jug({ sense: true, ordre: 1 })); await assertSucceeds(b.commit()); };
  const entra = async (uid: string, o = {}) => { const d = de(uid), b = writeBatch(d as never); b.update(doc(d, `partides/${COD}`), { js: arrayUnion(uid) }); b.set(doc(d, `partides/${COD}/jugadors/${uid}`), jug({ ordre: 2, ...o })); return b.commit(); };
  const vella = () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `partides/${COD}`), partida({ creada: Timestamp.fromMillis(Date.now() - 40 * 36e5) })); });

  it('es troba amb el codi i sense compte, però no es poden llistar', async () => { await crea(); await assertSucceeds(getDoc(p(null))); await assertSucceeds(getDocs(collection(de(null), `partides/${COD}/resultats`))); await assertFails(getDocs(collection(de('anna'), 'partides'))); await assertFails(getDocs(collectionGroup(de('anna'), 'resultats'))); await assertFails(getDocs(collectionGroup(de('anna'), 'posicions'))); });
  it('només es crea a nom propi, amb un codi bo i fins a quatre', async () => { for (const o of [{ amo: 'pau' }, { js: ['pau'] }, { js: ['anna', 'b', 'c', 'd', 'e'] }, { vetats: ['x'] }, { d: 3 }, { creada: Timestamp.fromMillis(0) }, { altre: 1 }]) await assertFails(setDoc(p('anna'), partida(o))); await assertFails(setDoc(doc(de('anna'), 'partides/curt'), partida())); await assertFails(setDoc(p(null), partida())); });
  it('entrar i sortir: cadascú es mou a si mateix, i no hi caben cinc', async () => {
    await crea(); await assertFails(updateDoc(p('pau'), { js: arrayUnion('marta') })); await assertFails(updateDoc(p('pau'), { js: ['pau'] })); await assertFails(updateDoc(p('pau'), { js: arrayUnion('pau'), amo: 'pau' })); await assertFails(setDoc(p('pau', '/jugadors/pau'), jug()));
    await assertSucceeds(entra('pau')); await assertSucceeds(entra('mar')); await assertFails(entra('nil')); await assertFails(updateDoc(p('pau'), { js: arrayRemove('mar') })); await assertSucceeds(updateDoc(p('pau'), { js: arrayRemove('pau') })); await assertSucceeds(entra('nil'));
  });
  it('qui ha estat tret no hi torna a entrar, i només treu qui l\'ha creat', async () => { await crea(); await assertSucceeds(entra('pau')); await assertSucceeds(updateDoc(p('anna'), { js: arrayRemove('pau'), vetats: arrayUnion('pau') })); await assertFails(entra('pau')); await assertFails(setDoc(p('pau', '/resultats/anna_1'), res({ per: 'pau' }))); });
  it('els resultats els apunta qui juga, signats i amb la versió següent', async () => {
    await crea(); await assertSucceeds(entra('pau')); await assertSucceeds(setDoc(p('anna', '/resultats/anna_1'), res())); await assertSucceeds(setDoc(p('pau', '/resultats/anna_1'), res({ c: 5, v: 2, per: 'pau' }))); await assertSucceeds(setDoc(p('anna', '/resultats/convidat_1'), res({ j: 'convidat' })));
    for (const o of [{ v: 2 }, { v: 4 }, { per: 'pau', v: 3 }, { c: 0, v: 3 }, { c: 31, v: 3 }, { a: true, v: 3 }, { f: 2, v: 3 }, { m: Timestamp.fromMillis(0), v: 3 }, { extra: 1, v: 3 }]) await assertFails(setDoc(p('anna', '/resultats/anna_1'), res(o)));
    await assertFails(setDoc(p('marta', '/resultats/anna_2'), res({ f: 2, per: 'marta' }))); await assertFails(setDoc(p(null, '/resultats/anna_2'), res({ f: 2 }))); await assertFails(setDoc(p('anna', '/resultats/ningu_1'), res({ j: 'ningu' }))); await assertFails(deleteDoc(p('pau', '/resultats/anna_1')));
  });
  it('la posició i els cops només els veu qui juga, i ningú escriu els d\'un altre', async () => {
    await crea(); await assertSucceeds(entra('pau')); const pos = { lat: 41, lng: 2, p: 5, f: 1, t: serverTimestamp() }; await assertSucceeds(setDoc(p('pau', '/posicions/pau'), pos)); await assertSucceeds(setDoc(p('pau', '/cops/pau'), { d: '[]', m: serverTimestamp() })); await assertSucceeds(getDocs(collection(de('anna'), `partides/${COD}/posicions`)));
    for (const uid of ['marta', null]) for (const c of ['posicions', 'cops']) { await assertFails(getDocs(collection(de(uid), `partides/${COD}/${c}`))); await assertFails(getDoc(p(uid, `/${c}/pau`))); }
    await assertFails(setDoc(p('anna', '/posicions/pau'), pos)); await assertFails(setDoc(p('pau', '/posicions/pau'), { ...pos, lat: 200 })); await assertSucceeds(deleteDoc(p('pau', '/posicions/pau')));
  });
  it('passades 36 hores ja no s\'hi pot escriure, però qui l\'ha creat la pot esborrar', async () => { await vella(); await assertFails(setDoc(p('anna', '/resultats/anna_1'), res())); await assertFails(updateDoc(p('pau'), { js: arrayUnion('pau') })); await assertFails(deleteDoc(p('convidat'))); await assertSucceeds(deleteDoc(p('anna'))); });
});
