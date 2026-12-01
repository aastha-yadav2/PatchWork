import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './game/ErrorBoundary';
import { PatchworkGame } from './game/PatchworkGame';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PatchworkGame />
    </ErrorBoundary>
  </StrictMode>
);
