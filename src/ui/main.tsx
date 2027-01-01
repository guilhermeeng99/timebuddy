import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBoardStore, isBoardKey } from '../board/board-store';
import { createPreferencesStore } from '../preferences/preferences-store';
import { readSharedHash } from '../share/link';
import { KEYS, openStorage } from '../storage/storage';
import { createAccount } from '../sync/account';
import { text } from '../text/app';
import { deviceZone } from '../time/browser';
import { createClock } from '../time/clock';
import { zones } from '../time/zone-table';
import { App } from './App';
import { createMoment } from './moment';
import { type Services, ServicesContext } from './services';
import './theme.css';
import { createView } from './view';

function createServices(): Services {
  const storage = openStorage();
  const clock = createClock();
  const board = createBoardStore(storage, deviceZone());
  const preferences = createPreferencesStore(storage, navigator.language);
  const account = createAccount({ storage, board, preferences });
  return {
    clock,
    board,
    preferences,
    account,
    moment: createMoment(clock),
    view: createView(null),
  };
}

/** Other tabs save to the same place, so this one listens to them. */
function followOtherTabs({ board, preferences }: Services): void {
  addEventListener('storage', ({ key }) => {
    if (isBoardKey(key)) board.reload();
    if (key === null || key === KEYS.preferences) preferences.reload();
  });
}

/** Seconds make the clock tick sixty times more, so it does only when they are shown. */
function followSeconds({ clock, preferences }: Services): void {
  const apply = () => clock.setSeconds(preferences.getState().showSeconds);
  apply();
  preferences.subscribe(apply);
}

/**
 * The shapes of the board in the person's own colours, only for who asks their system for
 * them. The screen waits for it, or the hours would appear without their bars.
 */
async function followContrast(): Promise<void> {
  const contrast = matchMedia('(forced-colors: active)');
  const load = async () => {
    // Without it the clocks and the words are still right.
    if (contrast.matches) await import('./forced-colors.css').catch(() => undefined);
  };
  contrast.addEventListener('change', load);
  await load();
}

const clearAddress = () => history.replaceState(null, '', location.pathname + location.search);

/**
 * Opens what the address asks for: a shared board, or the settings, which is where a
 * bookmark of the Flutter app may point. A shared address stays while its board is on
 * the screen, so reloading shows it again.
 */
function openAddress({ view, moment }: Services): void {
  const shared = readSharedHash(location.hash, zones);
  if (shared) {
    view.setState({ preview: shared, visitor: null, panel: null });
    moment.choose(shared.utcInstant);
    return;
  }
  if (location.hash === '#/settings') view.setState({ panel: { kind: 'settings' } });
  if (location.hash.startsWith('#c=')) view.setState({ notice: { text: text.notice.brokenLink } });
  if (location.hash) clearAddress();
}

function followAddress(services: Services): void {
  openAddress(services);
  addEventListener('hashchange', () => openAddress(services));
  services.view.subscribe(({ preview }, before) => {
    if (before.preview && !preview) clearAddress();
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('app/index.html has no #root');

const services = createServices();
followOtherTabs(services);
followSeconds(services);
followAddress(services);
services.account.start();

// Not with an await at the top of the file, which would cut it into more files to download.
followContrast().then(() =>
  createRoot(root).render(
    <StrictMode>
      <ServicesContext value={services}>
        <App />
      </ServicesContext>
    </StrictMode>,
  ),
);
