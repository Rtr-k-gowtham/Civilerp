import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { AuthProvider } from './contexts/AuthContext';
import { ModulesProvider } from './contexts/ModulesContext';
import AppRouter from './app/router';
import './index.css';

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <ModulesProvider>
        <AppRouter />
      </ModulesProvider>
    </AuthProvider>
  </React.StrictMode>
);
