export type EstilAvatar = 'A' | 'B';
export type Avatar = {
  estil: EstilAvatar; sexe: 'h' | 'd'; pes: number; muscul: number; esquerra: boolean;
  pell: string; ulls: string; cabell: 'cap' | 'rapat' | 'curt' | 'pentinat' | 'arrissat' | 'llarg' | 'cua'; colorCabell: string; barba: 'cap' | 'ombra' | 'curta' | 'plena' | 'bigoti' | 'perilla';
  ulleres: 'cap' | 'vista' | 'sol'; barret: 'cap' | 'gorra' | 'visera'; guant: boolean;
  colors: { polo: string; coll: string; pantalo: string; sabata: string; sola: string; barret: string; guant: string; cinturo: string; bossa: string; bossa2: string };
};
export const AVATAR_INICIAL: Avatar = {
  estil: 'B', sexe: 'h', pes: 0, muscul: 0.2, esquerra: false, pell: '#e0ab88', ulls: '#5b3d22', cabell: 'pentinat', colorCabell: '#3a2618', barba: 'cap', ulleres: 'cap', barret: 'gorra', guant: true,
  colors: { polo: '#14543a', coll: '#14543a', pantalo: '#e9e3d3', sabata: '#f7f7f4', sola: '#20392c', barret: '#f4f4ef', guant: '#fafafa', cinturo: '#5a3a22', bossa: '#14382a', bossa2: '#e8e2d0' },
};
