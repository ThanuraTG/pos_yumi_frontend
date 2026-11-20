import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initGlobalAlertOverride } from './stores/useToastStore';

// Suppress harmless React DevTools development notification in console (chunk-WERSD76P.js:21551)
const origConsoleInfo = console.info;
console.info = (...args: any[]) => {
  if (
    typeof args[0] === 'string' &&
    args[0].includes('Download the React DevTools')
  ) {
    return;
  }
  origConsoleInfo.apply(console, args);
};

// Initialize global alert replacement for beautiful UI popups
initGlobalAlertOverride();

// Initialize Dark Mode from localStorage
if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

