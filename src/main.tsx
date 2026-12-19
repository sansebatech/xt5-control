import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/oxanium';
import '@fontsource-variable/dm-sans';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles.css';
import './control.css';
import './instrument.css';
import './apk.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
