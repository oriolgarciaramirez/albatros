import type { Camp } from '../tipus';

const m = import.meta.glob<Camp>('../../dades/camps/*.json', { eager: true, import: 'default' });
export default Object.values(m);
