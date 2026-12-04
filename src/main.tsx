import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';

import './index.css';

// Sample data (dev server, VITE_DEMO=true builds): a normal production build never loads src/demo.
if (import.meta.env.DEV || import.meta.env.VITE_DEMO === 'true') (await import('@/demo')).installDemo();

const root = document.getElementById('root');
if (root === null) throw new Error('#root missing');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
