import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../assets/style.css';
import { SessionProvider } from './session.jsx';
import App from './App.jsx';
import { AuthModalProvider } from './components/AuthModal.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SessionProvider>
      <AuthModalProvider>
        <App />
      </AuthModalProvider>
    </SessionProvider>
  </StrictMode>,
);
