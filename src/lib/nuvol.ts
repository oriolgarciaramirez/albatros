/** Tot el que toca Firebase. Es carrega només si hi ha compte o quan se'n crea un. */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDocs, getFirestore, limit, orderBy, query, runTransaction, serverTimestamp, startAfter, Timestamp, where, writeBatch } from 'firebase/firestore/lite';
import { CONFIG } from '../firebase.config';
import { idioma } from './i18n';
import { clauDe, type Registre, type Remot } from './sincro';

const app = initializeApp(__PROVES__ ? { apiKey: 'demo', projectId: 'demo-rius', authDomain: 'localhost' } : CONFIG!);
// Sense getAuth(): evita carregar les finestres d'inici de sessió amb Google, que no es fan servir
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const fs = getFirestore(app);
if (__PROVES__) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, '127.0.0.1', 8085); }

export type Usuari = { uid: string; correu: string };
const net = (u: User): Usuari => ({ uid: u.uid, correu: u.email ?? '' });
const PAGINA = 200;

export async function usuariActual(): Promise<Usuari | null> { await auth.authStateReady(); return auth.currentUser ? net(auth.currentUser) : null; }
export const registra = async (correu: string, clau: string) => net((await createUserWithEmailAndPassword(auth, correu, clau)).user);
export const entra = async (correu: string, clau: string) => net((await signInWithEmailAndPassword(auth, correu, clau)).user);
export const surt = () => signOut(auth);
export async function recupera(correu: string) { auth.languageCode = idioma(); 
  // No s'ha de poder saber si un correu té compte: la resposta és la mateixa
  await sendPasswordResetEmail(auth, correu).catch((e) => { if ((e as { code?: string }).code !== 'auth/user-not-found') throw e; });
}

const dades = (uid: string) => collection(fs, 'usuaris', uid, 'dades');
/** Esborra primer les dades i després l'usuari. Torna a demanar la contrasenya, com exigeix Firebase. */
export async function esborraCompte(clau: string) {
  const u = auth.currentUser;
  if (!u?.email) throw new Error('auth/user-token-expired');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, clau));
  for (;;) {
    const p = await getDocs(query(dades(u.uid), limit(PAGINA)));
    if (p.empty) break;
    const b = writeBatch(fs);
    p.forEach((d) => b.delete(d.ref));
    await b.commit();
  }
  await deleteUser(u);
}

export const remot = (uid: string): Remot => ({
  async baixa(cursor) {
    const c = cursor ? (JSON.parse(cursor) as [number, number, string]) : null;
    // Mateixa hora en molts registres: el desempat pel nom evita saltar-se'n cap entre pàgines
    const p = await getDocs(query(dades(uid), ...(c ? [where('m', '>=', new Timestamp(c[0], c[1]))] : []), orderBy('m'), orderBy('__name__'), ...(c ? [startAfter(new Timestamp(c[0], c[1]), c[2])] : []), limit(PAGINA)));
    const u = p.docs.at(-1), m = u?.get('m') as Timestamp | undefined;
    return { registres: p.docs.map((d) => { const x = d.data(); return { t: x.t, i: x.i, d: x.d, e: x.e, v: x.v } as Registre; }), cursor: u && m ? JSON.stringify([m.seconds, m.nanoseconds, u.id]) : cursor };
  },
  async puja(rs) {
    return runTransaction(fs, async (tx) => {
      const no: string[] = [];
      const actuals = await Promise.all(rs.map((r) => tx.get(doc(dades(uid), clauDe(r)))));
      rs.forEach((r, k) => {
        const a = actuals[k]!;
        if ((a.exists() ? (a.get('v') as number) : 0) !== r.v - 1) { no.push(clauDe(r)); return; }
        tx.set(a.ref, { t: r.t, i: r.i, d: r.d, e: r.e, v: r.v, m: serverTimestamp() });
      });
      return no;
    });
  },
});
