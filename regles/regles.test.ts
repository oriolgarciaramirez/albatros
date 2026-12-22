// S'executa amb l'emulador: npm run regles
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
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
