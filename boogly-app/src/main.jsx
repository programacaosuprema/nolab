
import { createRoot } from 'react-dom/client';

import './index.css';

import AppRouter from './App.jsx';

import { AuthProvider } from './autenticator/AuthProvider';
import { AppProvider } from './app_configuration/AppProvider';
import { ThemeProvider } from './theme/ThemeProvider.jsx';
import { ErrorProvider } from './error/ErrorProvider.jsx';
import ErrorBoundary from './error/components/ErrorBoundary.jsx';
import ErrorFallback from './error/components/ErrorFallback.jsx';
import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import 'blockly/javascript';
import * as PtBr from 'blockly/msg/pt-br';

Blockly.setLocale(PtBr.default ?? PtBr);

console.log('Idioma Blockly:', Blockly.Msg.DUPLICATE_BLOCK);

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <ErrorProvider>
      <AppProvider>
        <AuthProvider>
          <ErrorBoundary fallback={<ErrorFallback />}>
            <AppRouter />
          </ErrorBoundary>
        </AuthProvider>
      </AppProvider>
    </ErrorProvider>
  </ThemeProvider>
);
