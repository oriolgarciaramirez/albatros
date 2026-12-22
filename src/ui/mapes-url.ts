export const TESSELES = 'https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts';
export type Capa = 'topografic' | 'orto';
export const urlTessela = (capa: Capa, z: number, x: number, y: number) => `${TESSELES}/${capa}/MON3857NW/${z}/${x}/${y}.png`;
