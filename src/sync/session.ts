import type { SavedCity } from '../board/board';
import type { BoardStore } from '../board/board-store';
import type { PreferencesStore } from '../preferences/preferences-store';
import type { KeyValueStore } from '../storage/storage';
import { createEngine, NobodyThere, together } from './engine';
import type { Page } from './page';
import { type Remote, RemoteError } from './remote';
import { createSchedule } from './schedule';
import { boardSide, preferencesSide } from './sides';

export type SyncState =
  | 'idle'
  | 'syncing'
  | 'offline'
  /** A deletion stopped halfway: the account may be empty, and nothing goes up by itself. */
  | 'only-here'
  /** This browser refuses to save. */
  | 'no-room'
  | 'failed';

export interface SessionOptions {
  uid: string;
  remote: Remote;
  storage: KeyValueStore;
  board: BoardStore;
  preferences: PreferencesStore;
  page: Page;
  now: () => number;
  offer: (cities: SavedCity[]) => void;
  /** Whether this browser still says that this person is signed in. */
  isSignedIn: () => boolean;
  onSync: (state: SyncState) => void;
  /** The login ended without anybody here asking. */
  onEnd: () => void;
}

export type Session = ReturnType<typeof openSession>;

/** One person signed in on this tab, from the moment they arrive until they leave. */
export function openSession(options: SessionOptions) {
  const { uid, remote, storage, board, preferences, page, now, offer, isSignedIn } = options;
  let open = true;
  let isQuiet = false;
  function quietly(work: () => void): void {
    isQuiet = true;
    try {
      work();
    } finally {
      isQuiet = false;
    }
  }
  const visit = { uid, remote, storage, quietly, isCurrent: () => open && isSignedIn() };
  const engine = together(
    createEngine(visit, boardSide({ storage, board, offer })),
    createEngine(visit, preferencesSide(storage, preferences)),
  );

  async function sync(pull: boolean): Promise<boolean> {
    if (!open) return false;
    options.onSync('syncing');
    try {
      await engine.sync(pull);
      if (open) options.onSync(engine.isHeldBack() ? 'only-here' : 'idle');
      return true;
    } catch (error) {
      if (open) report(error);
      return false;
    }
  }

  function report(error: unknown): void {
    const code = error instanceof RemoteError ? error.code : 'unknown';
    if (code === 'signed-out') options.onEnd();
    else if (error instanceof NobodyThere) options.onSync('idle');
    else if (board.getState().unsaved || preferences.isUnsaved()) options.onSync('no-room');
    else options.onSync(code === 'offline' || code === 'no-room' ? code : 'failed');
  }

  const hasNews = () => visit.isCurrent() && engine.hasNews();
  const schedule = createSchedule({ sync, hasNews, page, now });
  // Taking the account's news and giving them up for lack of room would otherwise count
  // as changes to send, and start all over again every other second.
  const changed = () => {
    if (!isQuiet) schedule.changed();
  };
  const stops = [board.subscribe(changed), preferences.subscribe(changed)];

  return {
    uid,
    /** Whether erasing this browser now would lose something. */
    isUnsent: () => hasNews() || (visit.isCurrent() && engine.isHeldBack()),
    sync: () => schedule.run(true),
    /** Sends what the account does not have yet, if there is anything. */
    sendChanges: schedule.sendChanges,
    /** Before deleting the documents, so nothing here brings them back by itself. */
    holdBack: engine.holdBack,
    /** Resolves when nothing of this person is on its way any more. */
    close(): Promise<void> {
      open = false;
      for (const stop of stops) stop();
      return schedule.stop();
    },
  };
}
