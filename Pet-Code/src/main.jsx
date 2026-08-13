import React from 'react';
import { createRoot } from 'react-dom/client';
import CodePetApp from './CodePetApp.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <CodePetApp />
  </React.StrictMode>
);
