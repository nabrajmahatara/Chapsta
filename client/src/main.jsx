import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './index.css';

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(
      new CustomEvent('chapsta:notice', {
        detail: {
          title: 'Chapsta Ready Offline',
          body: 'App assets are cached. You can now open Chapsta anytime, even offline.',
        },
      })
    );
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
