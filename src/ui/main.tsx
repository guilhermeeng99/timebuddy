import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { messages, pickLanguage } from '../i18n/language';
import { App } from './App';
import './theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('app/index.html has no #root');

const language = pickLanguage(navigator.languages);
document.documentElement.lang = language;

createRoot(root).render(
  <StrictMode>
    <App text={messages[language]} />
  </StrictMode>,
);
