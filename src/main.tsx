import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/bricolage-grotesque';
import './styles.css';
import { App } from './App';
import { StoreProvider } from './lib/store';
import { ToastHost } from './components/ui';
import { QuickCapture } from './components/QuickCapture';

const root = createRoot(document.getElementById('root')!);
if (location.hash === '#capture') root.render(<QuickCapture />);
else root.render(
  <StrictMode>
    <StoreProvider>
      <ToastHost>
        <App />
      </ToastHost>
    </StoreProvider>
  </StrictMode>,
);
