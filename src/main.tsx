import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import { EnvBanner } from './components/EnvBanner';
import './index.css';

// Deep links on GitHub Pages arrive through public/404.html as ?p=<path>; restore the real path.
const redirected = new URLSearchParams(window.location.search).get('p');
if (redirected !== null) window.history.replaceState(null, '', import.meta.env.BASE_URL + redirected);

// '/budget-app/' or '/budget-app/dev/' on GitHub Pages, '/' locally.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EnvBanner />
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
