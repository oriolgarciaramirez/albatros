import { useEffect, useRef, useState } from 'react';
import type { Perfil } from '../tipus';
import { canviaPerfil } from '../lib/bd';
import { comptesActius, TEXT_ESTAT, useEstatSinc } from '../lib/compte';
import { esborraTot, exporta, importa, validaCopia } from '../lib/copia';
import { avuiISO, dataHora, llegeixHandicap, nombre, plural } from '../lib/format';
import { comparteixFitxer, instalada } from '../lib/ganxos';
import { carregaIdioma, idioma, IDIOMES, tr, type Idioma } from '../lib/i18n';
import { useRetrat } from '../lib/retrats';
import { sessio } from '../lib/sessio';
import { Avis, Fila, FilaInterruptor, FilaText, FilaTria, Foto, Grup, Pantalla, Segment, useAvisos } from '../ui/components';
import { COLORS_TEE } from './PrimerUs';

const textHandicap = (h: number | null) => (h === null ? '' : (h < 0 ? '+' : '') + nombre(Math.abs(h), 1));
/** Foto quadrada i petita: es desa amb el perfil i ha de cabre a la sincronització. */
async function redueix(f: File): Promise<string> {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode();
    const m = Math.min(i.naturalWidth, i.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 240;
    c.getContext('2d')!.drawImage(i, (i.naturalWidth - m) / 2, (i.naturalHeight - m) / 2, m, m, 0, 0, 240, 240);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(u); }
}

export function Ajustos({ perfil }: { perfil: Perfil }) {
  const { pregunta, torrada } = useAvisos();
  const fitxer = useRef<HTMLInputElement>(null), foto = useRef<HTMLInputElement>(null);
  const cara = useRetrat('cara', perfil), img = perfil.foto ?? cara;
  const [nom, setNom] = useState(perfil.nom);
  const [hi, setHi] = useState(() => textHandicap(perfil.hi));
  const [err, setErr] = useState('');
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const sinc = useEstatSinc();
  const h = llegeixHandicap(hi);
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersistent); }, []);

  const fesCopia = async () => {
    setErr('');
    try {
      const c = await exporta();
      const r = await comparteixFitxer(new File([JSON.stringify(c)], `rius-golf-${avuiISO()}.json`, { type: 'application/json' }), tr`Còpia de Riu's Golf`, () => pregunta({ titol: tr`La còpia és a punt`, accepta: tr`Comparteix` }));
      if (r === 'cancel·lat') return;
      await canviaPerfil({ rondesDesDeCopia: 0, ultimaCopia: new Date().toISOString() });
      torrada(tr`Còpia feta`);
    } catch { setErr(tr`No s'ha pogut fer la còpia. Torna-ho a provar.`); }
  };
  const recupera = async (f: File) => {
    setErr('');
    try {
      const c = validaCopia(await f.text()), d = c.dades;
      const text = tr`La còpia és del ${dataHora(c.creada)} i té ${plural(d.rondes.length, tr`ronda`, tr`rondes`)} i ${plural(d.pals.length, tr`pal`, tr`pals`)}.` + '\n\n' + (sessio ? tr`Tot el que hi ha al compte se substituirà, també als altres aparells.` : tr`Tot el que tens ara al telèfon se substituirà.`);
      if (!(await pregunta({ titol: tr`Substituir totes les dades?`, text, accepta: tr`Substitueix`, perill: true }))) return;
      await importa(c);
      torrada(tr`Dades recuperades`);
      setNom(d.perfil[0].nom); setHi(textHandicap(d.perfil[0].hi));
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Pantalla titol={tr`Ajustos`} enrereA="/">
      <Grup>
        <Fila inici={<Foto foto={img} nom={perfil.nom} />} titol={sessio ? sessio.correu : tr`Convidat`} detall={sessio ? TEXT_ESTAT(sinc.e) : comptesActius ? tr`Crea un compte o entra` : tr`Les dades només són en aquest telèfon.`} a="/ajustos/compte" />
      </Grup>
      <Grup titol={tr`Perfil`}>
        <div className="fila"><Foto foto={img} nom={perfil.nom} gran /><span className="fila-cos" style={{ display: 'grid', gap: 4 }}>
          <button className="boto petit suau" onClick={() => foto.current?.click()}>{perfil.foto ? tr`Canvia la foto` : tr`Tria una foto`}</button>
          {perfil.foto && <button className="boto petit enllac" onClick={() => void canviaPerfil({ foto: null })}>{tr`Treu-la`}</button>}
        </span></div>
        <Fila icona="persona" titol={tr`El meu golfista`} detall={tr`Cara, cabell, roba i figura`} a="/golfista" />
        <FilaText titol={tr`Nom`} valor={nom} onCanvi={(v) => { setNom(v); void canviaPerfil({ nom: v.trim() }); }} lloc={tr`El teu nom`} />
        <FilaText titol={tr`Hàndicap index`} valor={hi} onCanvi={(v) => { setHi(v); const x = llegeixHandicap(v); if (!Number.isNaN(x)) void canviaPerfil({ hi: x }); }} lloc={tr`Opcional`} error={Number.isNaN(h) ? tr`Escriu un número entre +10 i 54.` : null} />
        <FilaTria titol={tr`Tee habitual`} valor={perfil.teeColor} onCanvi={(teeColor) => void canviaPerfil({ teeColor })} opcions={COLORS_TEE()} />
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Valoració del tee`} opcions={[{ v: 'home', t: tr`Homes` }, { v: 'dona', t: tr`Dones` }]} valor={perfil.genere} onCanvi={(genere) => void canviaPerfil({ genere })} /></span></div>
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Costat de joc`} opcions={[{ v: 'dreta', t: tr`Dretà` }, { v: 'esquerra', t: tr`Esquerrà` }]} valor={perfil.esquerra ? 'esquerra' : 'dreta'} onCanvi={(v) => void canviaPerfil({ esquerra: v === 'esquerra' })} /></span></div>
      </Grup>
      <input ref={foto} type="file" accept="image/*" hidden data-testid="foto" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) redueix(f).then((x) => canviaPerfil({ foto: x }), () => setErr(tr`No s'ha pogut llegir aquesta imatge.`)); }} />
      <Grup titol={tr`App`}>
        <FilaTria titol={tr`Idioma`} valor={idioma()} onCanvi={(i) => void carregaIdioma(i as Idioma).then(() => dispatchEvent(new Event('idioma')))} opcions={IDIOMES} />
        <div className="fila"><span className="fila-cos"><Segment etiqueta={tr`Unitat`} opcions={[{ v: 'm', t: tr`Metres` }, { v: 'yd', t: tr`Iardes` }]} valor={perfil.unitat} onCanvi={(unitat) => void canviaPerfil({ unitat })} /></span></div>
        <Fila icona="ajustos" titol={tr`Personalitza`} detall={tr`Tema, color, inici, estadístiques i què s'apunta`} a="/ajustos/personalitza" />
        <Fila icona="persones" titol={tr`Jugadors habituals`} a="/jugadors" />
      </Grup>
      <Grup titol={tr`Joc`} peu={tr`El mode competició amaga la recomanació de pal, els consells i el vent. Deixa la targeta i les distàncies. Consulta sempre les regles locals de la prova.`}>
        <FilaInterruptor titol={tr`Mode competició`} detall={tr`Per a les rondes noves`} valor={perfil.competicio} onCanvi={(competicio) => void canviaPerfil({ competicio })} />
        <FilaInterruptor titol={tr`Pantalla encesa durant la ronda`} valor={perfil.pantallaEncesa} onCanvi={(pantallaEncesa) => void canviaPerfil({ pantallaEncesa })} />
        <FilaInterruptor titol={tr`Avisos durant la partida`} detall={tr`Tempesta, pluja, posta de sol i forats sense apuntar`} valor={perfil.avisos} onCanvi={(avisos) => void canviaPerfil({ avisos })} />
      </Grup>
      <Grup titol={tr`Còpia de seguretat`} peu={<>{perfil.ultimaCopia ? tr`Última còpia: ${dataHora(perfil.ultimaCopia)}.` : tr`Encara no has fet cap còpia.`} {tr`Desa-la a Fitxers o envia-te-la.`} {!sessio && tr`Les dades només són en aquest telèfon.`}</>}>
        <Fila icona="puja" titol={tr`Exporta totes les dades`} onClick={fesCopia} />
        <Fila icona="baixa" titol={tr`Importa una còpia`} onClick={() => fitxer.current?.click()} />
      </Grup>
      <input ref={fitxer} type="file" accept=".json,application/json" hidden data-testid="importa" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void recupera(f); }} />
      {err && <Avis to="mal">{err}</Avis>}
      <Grup titol={tr`Informació`}>
        <Fila titol={tr`Ajuda i instal·lació`} a="/ajustos/ajuda" />
        <Fila titol={tr`Privacitat`} a="/privacitat" />
        <Fila titol={tr`Crèdits`} a="/ajustos/credits" />
        <Fila titol={tr`Versió`} valor={__VERSIO__} />
        <Fila titol={tr`Emmagatzematge`} detall={persistent === false ? tr`El navegador el podria esborrar si falta espai. Fes còpies sovint.` : undefined} valor={persistent === null ? tr`No se sap` : persistent ? tr`Protegit` : tr`Sense garantia`} />
        <Fila titol={tr`Instal·lada`} valor={instalada() ? tr`Sí` : tr`No`} />
      </Grup>
      <button className="boto perill" onClick={async () => {
        if (!(await pregunta({ titol: tr`Esborrar totes les dades?`, text: sessio ? tr`Rondes, pals, camps propis i notes, també als altres aparells. Si no tens cap còpia, no es podran recuperar.` : tr`Rondes, pals, camps propis i notes. Si no tens cap còpia, no es podran recuperar.`, accepta: tr`Continua`, perill: true }))) return;
        if (!(await pregunta({ titol: tr`N'estàs segur del tot?`, text: tr`Aquesta és l'última confirmació.`, accepta: tr`Esborra-ho tot`, perill: true }))) return;
        await esborraTot();
        location.hash = '#/'; location.reload();
      }}>{tr`Esborra totes les dades`}</button>
    </Pantalla>
  );
}
