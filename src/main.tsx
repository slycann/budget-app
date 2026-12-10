import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import { EnvBanner } from './components/EnvBanner';
import { OfflineBanner } from './components/OfflineBanner';
import { UpdateBanner } from './components/UpdateBanner';
import './index.css';
import { listenForInstallPrompt } from './lib/install';

listenForInstallPrompt();

// Deep links on GitHub Pages arrive through public/404.html as ?p=<path>; restore the real path.
const redirected = new URLSearchParams(window.location.search).get('p');
if (redirected !== null) window.history.replaceState(null, '', import.meta.env.BASE_URL + redirected);

// '/budget-app/' or '/budget-app/dev/' on GitHub Pages, '/' locally.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Exactly the screen's height: banners on top, and the page below scrolls inside its own box,
        so the dashboard's two swipeable pages can each fill what's left. */}
    <div className="flex h-dvh flex-col pt-[env(safe-area-inset-top)]">
      <EnvBanner />
      <UpdateBanner />
      <OfflineBanner />
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <BrowserRouter basename={basename}>
          <App />
        </BrowserRouter>
      </div>
    </div>
  </StrictMode>,
);
