import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estils.css';

createRoot(document.getElementById('arrel')!).render(<StrictMode><App /></StrictMode>);
