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
  /** D'una guia externa, no del club: es mostra amb ≈ i un avís */
  orientatiu?: boolean;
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
  /** Què demana el club per jugar-hi: hàndicap, llicència, reserva, roba… */
  requisits?: (Procedencia & { text: string })[];
  /** El club canvia el preu segons el dia i l'hora i només l'ensenya en reservar */
  preuVariable?: Procedencia;
  /** Puntuació mitjana d'una plataforma d'opinions, amb nom i data. Mai la nostra */
  valoracions?: (Procedencia & { plataforma: string; nota: number; sobre: number; opinions: number | null })[];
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
  /** Quan es va acabar el forat */
  quan?: string;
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
  /** Punt del mapa cap on s'apuntava */
  objectiu?: Punt | null;
  /** Distància escrita a mà des d'un làser. Mana sobre la del GPS */
  metresLaser?: number | null;
  /** L'usuari no el vol a les estadístiques */
  noCompta?: boolean;
  origen?: 'gps' | 'mapa';
};
export type Jugador = { id: string; nom: string; hi: number | null; handicapJoc: number; jo: boolean };
export type Modalitat = 'stroke' | 'stableford' | 'match' | 'skins';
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
  /** Hora real de començar. `data` és la prevista */
  comencada?: string;
  /** Partida compartida amb altres telèfons */
  directe?: { codi: string; uid: string; amo: boolean; posicio: boolean };
  /** Match play i skins: amb els cops d'hàndicap (per defecte) o a cops bruts */
  ambHandicap?: boolean;
  /** Temps previst en començar, per al resum */
  temps?: { temp: number; vent: number; ratxa: number; direccio: number; codi: number } | null;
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
  /** Colors del dibuix. Sense valor, els de sèrie del tipus */
  colors?: { cap?: string; vara?: string; grip?: string };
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
  competicio: boolean;
  pantallaEncesa: boolean;
  configurat: boolean;
  rondesDesDeCopia: number;
  ultimaCopia: string | null;
  foto: string | null;
  /** Targetes d'Inici en l'ordre triat. Les que no hi surten estan amagades */
  inici: TargetaInici[];
  /** Passa sol al forat següent quan tothom té resultat. Sense triar: només en mode ràpid */
  avancaSol?: boolean;
  /** Blocs d'Estadístiques amagats */
  statsAmagades: string[];
  detall: 'rapid' | 'normal' | 'detallat';
  avisos: boolean;
  esquerra?: boolean;
  alcadaCm?: number | null;
  pla?: PlaPractica;
  rutina?: string[];
  /** Repartiment del metrònom, en segons */
  tempo?: { pujada: number; baixada: number };
  /** Colors de la bossa dibuixada, i si es veu en 3D o plana */
  bossa?: { c1: string; c2: string };
  /** El golfista. Sense valor, el de sortida */
  avatar?: Avatar;
  objectius?: Objectiu[];
};
/** Una meta de l'usuari sobre un indicador, amb el punt de partida real del dia que se la va posar */
export type MetricaObjectiu = 'respecte18' | 'puttsRonda' | 'gir' | 'carrers' | 'scrambling' | 'tresPutts' | 'penalitats';
export type Objectiu = { id: string; metrica: MetricaObjectiu; tipus: TipusCamp; meta: number; inici: number; creat: string };
/** Una peça de la cara: quina forma, i com es col·loca. Mida, alçada, separació i gir van de −1 a 1, amb 0 al mig */
export type PecaCara = { f: number; mida: number; y: number; sep: number; gir: number };
export type Avatar = {
  /** 2: golfista per peces. Els d'abans eren realistes i d'ells només es conserva l'equivalent */ v?: 2;
  sexe: 'h' | 'd'; /** −1 prim, 1 robust */ pes: number; /** −1 baix, 1 alt */ alt: number;
  pell: string; cara: number; ulls: string; ull: PecaCara; cella: PecaCara; nas: PecaCara; boca: PecaCara;
  cabell: 'cap' | 'rapat' | 'curt' | 'pentinat' | 'serrell' | 'ondulat' | 'arrissat' | 'mitja' | 'llarg' | 'cua' | 'monyo'; /** Ratlla a l'altra banda */ girat: boolean; colorCabell: string;
  barba: 'cap' | 'ombra' | 'curta' | 'plena' | 'bigoti' | 'perilla'; barbaMida: number;
  ulleres: 'cap' | 'rodones' | 'vista' | 'fines' | 'sol'; barret: 'cap' | 'gorra' | 'visera'; guant: boolean;
  colors: { polo: string; coll: string; pantalo: string; sabata: string; sola: string; barret: string; guant: string; cinturo: string };
};
export type TargetaInici = 'jugar' | 'preferits' | 'temps' | 'handicap' | 'rondes' | 'coach';
/** Jugador habitual, per no haver-lo d'escriure cada vegada */
export type Habitual = { id: string; nom: string; hi: number | null; quan: string };
/** Nota de l'usuari sobre un camp (numero null) o un forat concret */
export type Nota = { id: string; campId: string; recorregutId: string | null; numero: number | null; text: string; quan: string; estrelles?: number };
export type CorreccioPosicions = { clau: string; recorregutId: string; numero: number; posicions: Partial<Posicions>; quan: string };
/** Targeta que l'usuari ha copiat del club, quan no n'hi ha cap de publicada */
export type TargetaPropia = { campId: string; pars: number[]; hcps: (number | null)[]; quan: string };
export type CorreccioPreu = { tipus?: 'greenfee' | 'altres'; id: string; campId: string; concepte: string; importEur: number; quan: string };

/** Resultat d'un joc de pràctica o d'una sessió del pla */
export type Practica = { id: string; joc: string; quan: string; punts: number | null; detall?: number[] };
/** Repte amb un amic. Es comparteix amb un enllaç: no hi ha cap servidor al mig */
export type Repte = { id: string; tipus: 'drive' | 'stableford' | 'putts' | 'joc'; joc?: string; de: string; marca: number; /** Quan es va acceptar o enviar: només compta el que es fa després */ creat: string; rebut: boolean };
export type VideoSwing = { id: string; quan: string; vista: 'cara' | 'darrere'; palId: string | null; blob: Blob | { dades: ArrayBuffer; tipus: string }; durada: number; mini: string | null; nota: string; analisi: import('./lib/swing').AnalisiSwing | null; punts: import('./lib/swing').Fotograma[] | null };
export type PlaPractica = { dies: number; minuts: number };
