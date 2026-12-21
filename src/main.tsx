import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && !(window as { __aaWm?: boolean }).__aaWm) {
  (window as { __aaWm?: boolean }).__aaWm = true;
  console.log(
    '%cMade by Tanishq Gohil',
    'font-family: Georgia, serif; font-size: 16px; color: #F5F1EA; background: #120F0D; padding: 8px 16px; border-radius: 6px; border: 1px solid rgba(245,241,234,0.22); letter-spacing: 0.04em;'
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
