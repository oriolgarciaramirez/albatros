export type Punt = { lat: number; lng: number };
export type TipusCamp = 'golf' | 'pitch_and_putt';
export type Obstacle = Punt & { tipus: 'bunker' | 'aigua' };
export type Posicions = {
  tee: Punt | null;
  entrada: Punt | null;
  centre: Punt | null;
  fons: Punt | null;
  obstacles: Obstacle[];
};
export type Procedencia = { font: string; verificat: string };

export type Forat = {
  numero: number;
  par: number;
  handicap: number | null;
  metresPerTee: Record<string, number>;
  posicions: Posicions | null;
};
export type Tee = {
  id: string;
  nom: string;
  color: string;
  genere: 'home' | 'dona' | 'mixt';
  courseRating: number | null;
  slope: number | null;
  par: number;
  metres: number | null;
  parPerForat?: number[];
  handicapPerForat?: number[];
};
export type Recorregut = {
  id: string;
  campId: string;
  nom: string;
  tipus: TipusCamp;
  dobleVolta: boolean;
  forats: Forat[];
  tees: Tee[];
  font: string;
  verificat: string;
  fontPosicions: string | null;
};
export type Preu = Procedencia & {
  id: string;
  categoria: 'greenfee' | 'lloguer';
  concepte: string;
  forats: number | null;
  dia: 'laborable' | 'festiu' | 'tots';
  temporada: string | null;
  importEur: number;
  nota: string | null;
};
export type Foto = { url: string; autor: string; llicencia: string; font: string };
export type EstatCamp = 'obert' | 'tancat' | 'no_verificat';
export type Camp = {
  id: string;
  nom: string;
  tipus: TipusCamp;
  nombreForats: number | null;
  municipi: string;
  provincia: string;
  adreca: string | null;
  lat: number;
  lng: number;
  telefon: string | null;
  correu: string | null;
  web: string | null;
  enllacReserva: string | null;
  horaris: (Procedencia & { text: string }) | null;
  preus: Preu[];
  serveis: string[];
  fotos: Foto[];
  reglesLocals: (Procedencia & { url: string }) | null;
  gespa: string | null;
  greens: string | null;
  estat: EstatCamp;
  estatNota: string | null;
  afiliacio: string[] | null;
  procedencia: Partial<Record<'coordenades' | 'municipi' | 'contacte' | 'estat' | 'serveis', Procedencia>>;
  verificat: string;
  fonts: string[];
  recorreguts: Recorregut[];
  /** 'centre': el punt és el mig del camp, no l'entrada. Afecta Com arribar-hi */
  puntCoordenades?: 'club' | 'centre';
  completesa?: { contacte: boolean; tecnica: boolean; preus: boolean; horaris: boolean; posicions: boolean };
  manual?: boolean;
};

export type Carrer = 'esquerra' | 'centre' | 'dreta';
export type ResultatForat = {
  jugadorId: string;
  numero: number;
  cops: number | null;
  aixecada: boolean;
  putts: number | null;
  carrer: Carrer | null;
  /** null: calculat a partir de cops i putts */
  girManual: boolean | null;
  bunker: boolean | null;
  penalitats: number | null;
  palSortida: string | null;
};
export type Cop = {
  id: string;
  numeroForat: number;
  palId: string | null;
  inici: Punt;
  final: Punt;
  metres: number;
  precisio: number;
  quan: string;
};
export type Jugador = { id: string; nom: string; hi: number | null; handicapJoc: number; jo: boolean };
export type Modalitat = 'stroke' | 'stableford';
export type Ronda = {
  id: string;
  data: string;
  campId: string;
  recorregutId: string;
  teeId: string;
  modalitat: Modalitat;
  percentatge: number;
  /** Hàndicap de joc del jugador principal */
  handicapJoc: number;
  /** Hàndicap de camp sense percentatge, per al resultat ajustat. null si falten dades */
  handicapCamp: number | null;
  hiUsat: number | null;
  competicio: boolean;
  foratsJugats: number[];
  jugadors: Jugador[];
  resultatsPerForat: ResultatForat[];
  cops: Cop[];
  notes: string;
  estat: 'en_curs' | 'acabada';
  foratActual: number;
  acabada: string | null;
  /** Còpia de les dades del camp en el moment de jugar */
  copia: { campNom: string; tipus: TipusCamp; municipi: string; lat: number; lng: number; recorregut: Recorregut; tee: Tee };
};

export type TipusPal = 'driver' | 'fusta' | 'hibrid' | 'ferro' | 'wedge' | 'putter';
export type Pal = {
  id: string;
  ordre: number;
  tipus: TipusPal;
  nom: string;
  marca: string;
  model: string;
  loft: number | null;
  vara: string;
  flexibilitat: string;
  any: number | null;
  distanciaDeclarada: number | null;
  actiu: boolean;
  notes: string;
};
export type Material = { id: string; categoria: 'boles' | 'guants' | 'accessoris'; nom: string; quantitat: number };
export type Unitat = 'm' | 'yd';
export type Perfil = {
  id: 'jo';
  nom: string;
  hi: number | null;
  teeColor: string;
  genere: 'home' | 'dona';
  unitat: Unitat;
  tema: 'auto' | 'clar' | 'fosc';
  competicio: boolean;
  pantallaEncesa: boolean;
  configurat: boolean;
  rondesDesDeCopia: number;
  ultimaCopia: string | null;
};
export type CorreccioPosicions = { clau: string; recorregutId: string; numero: number; posicions: Partial<Posicions>; quan: string };
/** Targeta que l'usuari ha copiat del club, quan no n'hi ha cap de publicada */
export type TargetaPropia = { campId: string; pars: number[]; hcps: (number | null)[]; quan: string };
export type CorreccioPreu = { tipus?: 'greenfee' | 'altres'; id: string; campId: string; concepte: string; importEur: number; quan: string };
