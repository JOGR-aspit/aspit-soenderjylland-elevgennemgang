import '@fontsource-variable/figtree';
import './styles/tokens.css';
import './styles/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initialTheme } from './api';
import { App } from './App';

// Before the first render, so the first frame is already in the right theme.
document.documentElement.dataset.theme = initialTheme();

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
