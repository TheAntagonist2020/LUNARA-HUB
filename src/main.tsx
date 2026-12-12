import {StrictMode, Suspense, lazy} from 'react';
import {createRoot} from 'react-dom/client';

// The Hub's four faces. All are free (SIL Open Font License) and come from
// npm, so the app makes no request to a font CDN and works on a LAN with no
// internet. They are imported here, once.
//
// The public site uses licensed faces. This repo is public: never add them.
//
//   Bebas Neue        labels, tabs, table heads, buttons   (font-label)
//   Instrument Serif  titles, headlines, numerals          (font-display)
//   Newsreader        reading and UI text                  (font-text)
//   JetBrains Mono    code only: env keys, URLs, JSON      (font-mono)
import '@fontsource/bebas-neue/400.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
// Upright Newsreader carries the optical-size axis, so 13px metadata and a
// 40px numeral both get the right cut. The italic is the plain weight axis.
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import '@fontsource-variable/jetbrains-mono/wght.css';

import App from './App.tsx';
import './index.css';

// http://localhost:3000/?specimen shows every UI primitive on one sheet.
// It is a tool for engineers. It loads only on that address.
const showSpecimen = new URLSearchParams(window.location.search).has('specimen');
const Specimen = lazy(() => import('./components/ui/Specimen'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showSpecimen ? (
      <Suspense fallback={null}>
        <Specimen />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
