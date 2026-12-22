import { useEffect, useRef, useState } from 'react';
import type { Perfil } from '../tipus';
import { canviaPerfil } from '../lib/bd';
import { esborraTot, exporta, importa, validaCopia } from '../lib/copia';
import { avuiISO, dataHora, llegeixHandicap, plural } from '../lib/format';
import { comparteixFitxer, instalada } from '../lib/ganxos';
import { Avis, Fila, FilaInterruptor, FilaText, FilaTria, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { COLORS_TEE } from './PrimerUs';

const textHandicap = (h: number | null) => (h === null ? '' : (h < 0 ? '+' : '') + String(Math.abs(h)).replace('.', ','));
export function Ajustos({ perfil }: { perfil: Perfil }) {
  const { pregunta, torrada } = useAvisos();
  const fitxer = useRef<HTMLInputElement>(null);
  const [nom, setNom] = useState(perfil.nom);
  const [hi, setHi] = useState(() => textHandicap(perfil.hi));
  const [err, setErr] = useState('');
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const h = llegeixHandicap(hi);
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersistent); }, []);

  const fesCopia = async () => {
    setErr('');
    try {
      const c = await exporta();
      const r = await comparteixFitxer(new File([JSON.stringify(c)], `albatros-${avuiISO()}.json`, { type: 'application/json' }), "Còpia d'Albatros", () => pregunta({ titol: 'La còpia és a punt', accepta: 'Comparteix' }));
      if (r === 'cancel·lat') return;
      await canviaPerfil({ rondesDesDeCopia: 0, ultimaCopia: new Date().toISOString() });
      torrada('Còpia feta');
    } catch { setErr("No s'ha pogut fer la còpia. Torna-ho a provar."); }
  };
  const recupera = async (f: File) => {
    setErr('');
    try {
      const c = validaCopia(await f.text());
      const d = c.dades;
      if (!(await pregunta({ titol: 'Substituir totes les dades?', text: `La còpia és del ${dataHora(c.creada)} i té ${plural(d.rondes.length, 'ronda', 'rondes')} i ${plural(d.pals.length, 'pal', 'pals')}.\n\nTot el que tens ara al telèfon se substituirà.`, accepta: 'Substitueix', perill: true }))) return;
      await importa(c);
      torrada('Dades recuperades');
      setNom(d.perfil[0].nom);
      setHi(textHandicap(d.perfil[0].hi));
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Pantalla titol="Ajustos" enrereA="/">
      <Grup titol="Perfil">
        <FilaText titol="Nom" valor={nom} onCanvi={(v) => { setNom(v); void canviaPerfil({ nom: v.trim() }); }} lloc="El teu nom" />
        <FilaText titol="Hàndicap index" valor={hi} onCanvi={(v) => { setHi(v); const x = llegeixHandicap(v); if (!Number.isNaN(x)) void canviaPerfil({ hi: x }); }} lloc="Opcional" error={Number.isNaN(h) ? 'Escriu un número entre +10 i 54, amb coma decimal.' : null} />
        <FilaTria titol="Tee habitual" valor={perfil.teeColor} onCanvi={(teeColor) => void canviaPerfil({ teeColor })} opcions={COLORS_TEE} />
        <div className="fila"><span className="fila-cos"><Segment etiqueta="Valoració del tee" opcions={[{ v: 'home', t: 'Homes' }, { v: 'dona', t: 'Dones' }]} valor={perfil.genere} onCanvi={(genere) => void canviaPerfil({ genere })} /></span></div>
      </Grup>
      <Grup titol="Aparença i unitats">
        <div className="fila"><span className="fila-cos"><Segment etiqueta="Tema" opcions={[{ v: 'auto', t: 'Automàtic' }, { v: 'clar', t: 'Clar' }, { v: 'fosc', t: 'Fosc' }]} valor={perfil.tema} onCanvi={(tema) => void canviaPerfil({ tema })} /></span></div>
        <div className="fila"><span className="fila-cos"><Segment etiqueta="Unitat" opcions={[{ v: 'm', t: 'Metres' }, { v: 'yd', t: 'Iardes' }]} valor={perfil.unitat} onCanvi={(unitat) => void canviaPerfil({ unitat })} /></span></div>
      </Grup>
      <Grup titol="Joc" peu="El mode competició amaga la recomanació de pal, els consells i el vent. Deixa la targeta i les distàncies. Consulta sempre les regles locals de la prova.">
        <FilaInterruptor titol="Mode competició" detall="Per a les rondes noves" valor={perfil.competicio} onCanvi={(competicio) => void canviaPerfil({ competicio })} />
        <FilaInterruptor titol="Pantalla encesa durant la ronda" valor={perfil.pantallaEncesa} onCanvi={(pantallaEncesa) => void canviaPerfil({ pantallaEncesa })} />
      </Grup>
      <Grup titol="Còpia de seguretat" peu={<>{perfil.ultimaCopia ? `Última còpia: ${dataHora(perfil.ultimaCopia)}.` : 'Encara no has fet cap còpia.'} Desa-la a Fitxers o envia-te-la. Les dades només són en aquest telèfon.</>}>
        <Fila icona="puja" titol="Exporta totes les dades" onClick={fesCopia} />
        <Fila icona="baixa" titol="Importa una còpia" onClick={() => fitxer.current?.click()} />
      </Grup>
      <input ref={fitxer} type="file" accept=".json,application/json" hidden data-testid="importa" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void recupera(f); }} />
      {err && <Avis to="mal">{err}</Avis>}
      <Grup titol="Aplicació">
        <Fila titol="Versió" valor={__VERSIO__} />
        <Fila titol="Emmagatzematge" detall={persistent === false ? "El navegador el podria esborrar si falta espai. Fes còpies sovint." : undefined} valor={persistent === null ? 'No se sap' : persistent ? 'Protegit' : 'Sense garantia'} />
        <Fila titol="Instal·lada" valor={instalada() ? 'Sí' : 'No'} />
        <Fila titol="Fonts i llicències" a="/ajustos/fonts" />
      </Grup>
      <button className="boto perill" onClick={async () => {
        if (!(await pregunta({ titol: 'Esborrar totes les dades?', text: 'Rondes, pals, camps propis i correccions. Si no tens cap còpia, no es podran recuperar.', accepta: 'Continua', perill: true }))) return;
        if (!(await pregunta({ titol: "N'estàs segur del tot?", text: "Aquesta és l'última confirmació.", accepta: 'Esborra-ho tot', perill: true }))) return;
        await esborraTot();
        try { localStorage.clear(); } catch { /* mode privat */ }
        location.hash = '#/'; location.reload();
      }}>Esborra totes les dades</button>
    </Pantalla>
  );
}

export function Fonts() {
  const f = (titol: string, detall: string, href: string) => <Fila titol={titol} detall={detall} href={href} cap />;
  return (
    <Pantalla titol="Fonts i llicències" enrereA="/ajustos">
      <Grup titol="Camps" peu="Són dades factuals recollides el 22/12/2026. Cada fitxa enllaça la seva font. Albatros no té cap relació amb les federacions ni amb els clubs.">
        {f('Federació Catalana de Golf', 'Directori de camps, contacte i coordenades', 'https://www.catgolf.com/ca/camps')}
        {f('Federació Catalana de Pitch and Putt', 'Directori de camps i coordenades', 'https://www.pitch.cat/camps/index.php')}
        {f('Reial Federació Espanyola de Golf', 'Par, hàndicap, metres, course rating i slope', 'https://rfegolf.es/jugar-golf/clubes-golf-espana')}
        {f('Webs dels clubs', 'Preus i horaris, enllaçats a cada fitxa', 'https://www.catgolf.com/ca/camps')}
      </Grup>
      <Grup titol="Mapes" peu="Les posicions de tees, greens, búnquers i aigua deriven d'OpenStreetMap i es distribueixen amb la mateixa llicència, ODbL 1.0.">
        {f('© OpenStreetMap', 'Dades sota llicència ODbL 1.0', 'https://www.openstreetmap.org/copyright')}
        {f('Institut Cartogràfic i Geològic de Catalunya', 'Mapa topogràfic i ortofoto, CC BY 4.0', 'https://www.icgc.cat')}
      </Grup>
      <Grup titol="Temps">{f('Open-Meteo', 'Previsió meteorològica, CC BY 4.0', 'https://open-meteo.com/')}</Grup>
      <Grup titol="Càlculs" peu="Sempre són una estimació no oficial. L'hàndicap oficial només el dona la federació.">{f("Regles del Sistema d'Hàndicap", 'World Handicap System, edició 2024 de la RFEG', 'https://media.rfegolf.es/ArticulosDocumentos/REGLAS/Reglas%202024/2024%20Reglas%20del%20Sistema%20de%20HANDICAPS.pdf')}</Grup>
      <Grup titol="Programari lliure">{f('React', 'Llicència MIT', 'https://react.dev')}{f('Dexie', 'Llicència Apache 2.0', 'https://dexie.org')}{f('MapLibre GL JS', 'Llicència BSD de 3 clàusules', 'https://maplibre.org')}{f('Workbox', 'Llicència MIT', 'https://developer.chrome.com/docs/workbox')}</Grup>
    </Pantalla>
  );
}
