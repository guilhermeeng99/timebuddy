import { en, type Messages } from './en';
import { ptBR } from './pt-BR';

export type Language = 'en' | 'pt-BR';

export const messages: Record<Language, Messages> = { en, 'pt-BR': ptBR };

/**
 * Picks the app's language from the browser's list, which is in order of
 * preference. Any Portuguese gets pt-BR, and a list with neither language gets
 * English.
 *
 * ```ts
 * pickLanguage(['fr-FR', 'pt-PT', 'en-US']); // 'pt-BR'
 * ```
 */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'pt') return 'pt-BR';
    if (base === 'en') return 'en';
  }
  return 'en';
}
