import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for offline use and cross-OS installability.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW() {
      // Ready for offline usage across desktop and mobile OSes
    },
    onRegisterError() {
      // Gracefully ignore in restricted iframes or unsupported browsers
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
