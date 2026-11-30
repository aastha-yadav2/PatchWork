import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PatchworkGame } from './game/PatchworkGame';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PatchworkGame />
  </StrictMode>
);
