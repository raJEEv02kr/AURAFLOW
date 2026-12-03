import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  const isCapacitor =
    Boolean(win.Capacitor?.isNativePlatform?.()) || window.location.protocol === 'capacitor:';

  if (!isCapacitor) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore service worker registration errors in restricted sandboxes
      });
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
