import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HubApp } from './HubApp';
import './styles.css';

declare global {
  interface Window {
    __auradrawMounted?: boolean;
  }
}

window.__auradrawMounted = true;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HubApp />
  </StrictMode>
);
