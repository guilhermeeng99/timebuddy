/// <reference types="vite/client" />
import { addCity, allCities, removeCity, saveCity } from '../../src/board/board';
import { createBoardStore } from '../../src/board/board-store';
import { cityByCode } from '../../src/cities/catalog';
import { createPreferencesStore } from '../../src/preferences/preferences-store';
import { openStorage } from '../../src/storage/storage';
import { createAccount } from '../../src/sync/account';
import type { Remote } from '../../src/sync/remote';

/** The account with the real Firebase SDK, in a real browser, and no screen on top. */
function openApp() {
  const storage = openStorage();
  const board = createBoardStore(storage, 'America/Sao_Paulo');
  const preferences = createPreferencesStore(storage, 'pt-BR');
  let remote: Remote | null = null;
  const account = createAccount({
    storage,
    board,
    preferences,
    async loadRemote() {
      const { createRemote, openSession } = await import('../../src/sync/signed-in');
      return {
        createRemote() {
          remote = createRemote();
          return remote;
        },
        openSession,
      };
    },
  });
  const cityOf = (code: string) => {
    const city = cityByCode(code);
    if (!city) throw new Error(`no city ${code}`);
    return saveCity(city);
  };
  return {
    account,
    preferences,
    state: account.getState,
    cities: () => allCities(board.getState().board).map(({ key }) => key),
    add: (code: string) => board.change((shown) => addCity(shown, cityOf(code))),
    remove: (code: string) => board.change((shown) => removeCity(shown, code)),
    /** What the account answers when asked directly, or the code of its refusal. */
    async ask(question: (remote: Remote) => Promise<unknown>): Promise<unknown> {
      if (!remote) throw new Error('Firebase was not loaded');
      try {
        return await question(remote);
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
  };
}

declare global {
  interface Window {
    app: ReturnType<typeof openApp>;
  }
}

window.app = openApp();
document.getElementById('sign-in')?.addEventListener('click', () => window.app.account.signIn());
document
  .getElementById('delete')
  ?.addEventListener('click', () => window.app.account.deleteAccount());
void window.app.account.start();
