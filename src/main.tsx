import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles.css';
import { App } from './App';
import { StoreProvider } from './lib/store';
import { ToastHost } from './components/ui';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ToastHost>
        <App />
      </ToastHost>
    </StoreProvider>
  </StrictMode>,
);
