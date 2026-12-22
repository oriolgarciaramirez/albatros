import type { FirebaseOptions } from 'firebase/app';

/**
 * Identificador públic del projecte de Firebase. No és cap secret: el que protegeix les dades són les regles de firestore.rules.
 * null: els comptes queden desactivats i l'app funciona en mode convidat.
 */
export const CONFIG: FirebaseOptions | null = null;
