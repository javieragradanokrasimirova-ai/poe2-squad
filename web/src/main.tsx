import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { TooltipProvider } from './components/shared/ItemTooltip';
import '@fontsource-variable/cinzel';
import '@fontsource-variable/source-sans-3';
import './styles.css';
import './dashboard.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><TooltipProvider><App /></TooltipProvider></React.StrictMode>);
