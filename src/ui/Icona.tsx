/** Icones pròpies de traç, sobre una quadrícula de 24. No són SF Symbols. */
const P = {
  casa: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  mapa: 'M9 5L4 7v12l5-2 6 2 5-2V5l-5 2zM9 5v12M15 7v12',
  bandera: 'M7 21V4l10 3.5L7 11M4 21h7',
  grafic: 'M5 20v-6M10 20V9M15 20v-8M20 20V5',
  bossa: 'M8 8h8v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM8 12h8M10 8V3M13 8V4M15.5 8V5M9 3h2M12 4h2',
  cap: 'M9 5l7 7-7 7',
  enrere: 'M15 5l-7 7 7 7',
  mes: 'M12 5v14M5 12h14',
  menys: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  fet: 'M5 12.5l4.5 4.5L19 7.5',
  ajustos: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  cerca: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
  filtre: 'M4 7h16M7 12h10M10 17h4',
  estrella: 'M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z',
  telefon: 'M6 4h3l1.5 4.5L8.5 10a11 11 0 0 0 5.5 5.5l1.5-2L20 15v3a2 2 0 0 1-2.2 2A15 15 0 0 1 4 6.200A2 2 0 0 1 6 4z',
  correu: 'M4 6h16v12H4zM4 7l8 6 8-6',
  web: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  ruta: 'M12 21s7-6 7-11.500A7 7 0 0 0 5 9.500C5 15 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  calendari: 'M5 6h14v14H5zM5 10h14M9 3.500V7M15 3.500V7',
  desfes: 'M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2',
  comparteix: 'M12 15V4M8 7.500L12 3.500l4 4M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7',
  baixa: 'M12 4v11M8 11.500l4 4 4-4M5 20h14',
  puja: 'M12 20V9M8 12.500l4-4 4 4M5 4h14',
  paperera: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5',
  avis: 'M12 4l9 16H3zM12 10v4.500M12 17.200v.1',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.800v.1',
  mira: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v5M12 17v5M2 12h5M17 12h5',
  regle: 'M3 15L15 3l6 6L9 21zM8 10l2 2M11 7l3 3M14 4.500l1.500 1.500M6 13l2.500 2.500',
  llapis: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  persona: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.6-4 3.300-6 7-6s6.400 2 7 6',
  rellotge: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  gota: 'M12 3.500s6 6.200 6 10.500a6 6 0 0 1-12 0c0-4.300 6-10.500 6-10.500z',
  vent: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400',
  nuvolsol: 'M8 5.500V4M4.500 9H3M5 5.500l1 1M11.500 5.500l-1 1M5.600 11A3 3 0 0 1 11 8.300M8 19h9a3.500 3.500 0 0 0 .3-7A5 5 0 0 0 8 13a3 3 0 0 0 0 6z',
  nuvol: 'M7 18h10a4 4 0 0 0 .4-8A6 6 0 0 0 6 11.500 3.300 3.300 0 0 0 7 18z',
  boira: 'M7 13h10a3.500 3.500 0 0 0 .4-7A5.500 5.500 0 0 0 7 7.500 2.800 2.800 0 0 0 7 13zM5 17h14M7 20.500h10',
  pluja: 'M7 14h10a3.500 3.500 0 0 0 .4-7A5.500 5.500 0 0 0 7 8.500 2.800 2.800 0 0 0 7 14zM8.500 17l-1 3M12.500 17l-1 3M16.500 17l-1 3',
  neu: 'M7 13h10a3.500 3.500 0 0 0 .4-7A5.500 5.500 0 0 0 7 7.500 2.800 2.800 0 0 0 7 13zM8 17v.1M12 17v.1M16 17v.1M10 20.500v.1M14 20.500v.1',
  tempesta: 'M7 13h10a3.500 3.500 0 0 0 .4-7A5.500 5.500 0 0 0 7 7.500 2.800 2.800 0 0 0 7 13zM12.500 14l-2.500 4h4l-2.500 4',
  trofeu: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5c0 3 1 4.500 3 5M16 6h3c0 3-1 4.500-3 5M12 14v4M8.500 20h7M10 18h4',
  capes: 'M12 4l9 5-9 5-9-5zM3 13.500l9 5 9-5',
  llista: 'M8 6.500h12M8 12h12M8 17.500h12M4 6.500h.1M4 12h.1M4 17.500h.1',
  bola: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 8.500h.1M13 7.500h.1M11 11.500h.1M15 10.500h.1M8.500 13h.1',
} as const;
export type NomIcona = keyof typeof P;
export function Icona({ nom, mida = 24, ple = false }: { nom: NomIcona; mida?: number; ple?: boolean }) {
  return (
    <svg width={mida} height={mida} viewBox="0 0 24 24" fill={ple ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[nom]} />
    </svg>
  );
}
