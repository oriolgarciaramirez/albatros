import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { carregaIdioma, idiomaDesat } from './lib/i18n';
import { activaResposta } from './lib/resposta';
import './estils.css';

// Si el fitxer de l'idioma no es pot llegir, l'app s'obre en català en lloc de quedar en blanc
await carregaIdioma(idiomaDesat(), false).catch(() => {});
activaResposta();
// Models del golfista de les versions 2.11 a 2.15: ja no es fan servir i ocupen espai al telèfon
if ('caches' in globalThis) void caches.delete('golfista').catch(() => {});
createRoot(document.getElementById('arrel')!).render(<StrictMode><App /></StrictMode>);
