type Permis = { requestPermission?: () => Promise<'granted' | 'denied'> };
const api = () => (globalThis as { DeviceOrientationEvent?: Permis }).DeviceOrientationEvent;
let concedit = false;
export const laserVist = () => { try { return !!localStorage.getItem('laser-vist'); } catch { return false; } };
/** iOS només dona permís als sensors de moviment si es demana dins d'un toc, i cada vegada que s'obre l'app */
export const calPermis = () => !!api()?.requestPermission && !concedit;
export async function permisSensors(): Promise<boolean> {
  const p = api(); if (!p) return false; if (!p.requestPermission) return (concedit = true);
  try { return (concedit = (await p.requestPermission()) === 'granted'); } catch { return false; }
}
/** Per als botons que obren el làser: si ja s'ha fet servir, el permís surt amb el mateix toc i s'obre directament apuntant */
export const obreLaser = async (obre: () => void) => { if (laserVist() && calPermis()) await permisSensors(); obre(); };
