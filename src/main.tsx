import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App';

// Protección contra Clickjacking / embedding en iframes no autorizados
if (window.top && window.top !== window.self) {
  try {
    window.top.location.replace(window.self.location.href);
  } catch {
    document.documentElement.innerHTML = '';
  }
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Silencioso si el navegador restringe Service Workers
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
