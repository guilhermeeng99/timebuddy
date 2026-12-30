import { en, type Messages } from '../i18n/en';
import type { Language } from '../i18n/language';
import { type PanelMessages, panelsEn } from '../i18n/panels.en';
import { panelsPtBR } from '../i18n/panels.pt-BR';
import { ptBR } from '../i18n/pt-BR';
import { useLanguage } from './services';

const messages: Record<Language, Messages & PanelMessages> = {
  en: { ...en, ...panelsEn },
  'pt-BR': { ...ptBR, ...panelsPtBR },
};

/** Every text, for what loads after the board. The board itself uses `useText`. */
export const usePanelText = (): Messages & PanelMessages => messages[useLanguage()];
