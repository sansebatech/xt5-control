import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import '@fontsource-variable/oxanium';
import '@fontsource-variable/dm-sans';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles.css';
import './control.css';
import './instrument.css';
import './apk.css';
import App from './App';

const root = createRoot(document.getElementById('root')!);
flushSync(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

const splash = document.getElementById('boot-splash');
if (splash) {
  requestAnimationFrame(() => {
    splash.classList.add('is-hide');
    window.setTimeout(() => splash.remove(), 350);
  });
}
