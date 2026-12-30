import { createStore } from 'zustand/vanilla';
import type { SavedCity } from '../board/board';
import type { BoardStore } from '../board/board-store';
import { mayHaveFlutterSession } from '../board/flutter';
import type { PreferencesStore } from '../preferences/preferences-store';
import { forgetEverything, KEYS, type KeyValueStore } from '../storage/storage';
import { createLeftovers } from './leftovers';
import { browserPage, type Page } from './page';
import {
  boardOwner,
  claimBoard,
  isSamePerson,
  readAccount,
  readLeftovers,
  signedInUid,
  writeAccount,
} from './records';
import { type Problem, type Remote, RemoteError, type RemoteUser } from './remote';
import type { openSession, Session, SyncState } from './session';

export type { Problem } from './remote';
export type { SyncState } from './session';

export interface AccountUser {
  name: string;
  email: string;
  photoUrl: string | null;
}

export interface AccountState {
  status: 'signed-out' | 'checking' | 'signed-in';
  /** While checking, whoever was here the last time, or null. */
  user: AccountUser | null;
  /** Offline is not an error: the app works, and the rest goes when it can. */
  sync: SyncState;
  /** Why the last thing the person asked for did not work. */
  problem: Problem | null;
  /** Cities that are not in the account's board, to be offered. */
  leftovers: SavedCity[];
}

export interface AccountOptions {
  storage: KeyValueStore;
  board: BoardStore;
  preferences: PreferencesStore;
  /** Brings Firebase and the engine. Somebody without an account never gets here. */
  loadRemote?: () => Promise<SignedIn>;
  page?: Page;
  /** Milliseconds from any starting point. It measures waits, never tells the time. */
  now?: () => number;
}

export interface SignedIn {
  createRemote: () => Remote;
  openSession: typeof openSession;
}

export type Account = ReturnType<typeof createAccount>;

/** How long signing out waits for the last changes to go up. */
const LAST_SYNC = 3_000;
/** Google asks again after five minutes. One less, for the time it takes to delete. */
const RECENT_LOGIN = 4 * 60_000;

const signedOut = { status: 'signed-out', user: null, sync: 'idle', problem: null } as const;

const isSignedOut = (error: unknown) => error instanceof RemoteError && error.code === 'signed-out';

const problemOf = (error: unknown): Problem => {
  if (!(error instanceof RemoteError)) return 'unknown';
  return error.code === 'signed-out' ? 'needs-recent-login' : error.code;
};

const shownUser = ({ name, email, photoUrl }: RemoteUser): AccountUser => ({
  name,
  email,
  photoUrl,
});

const wait = (ms: number) => new Promise<void>((resolve) => void setTimeout(resolve, ms));

/**
 * The person's account, for the screen. No action ever rejects: what went wrong is in
 * `problem`, and Firebase is only downloaded when there may be somebody signed in.
 *
 * ```ts
 * const account = createAccount({ storage, board, preferences });
 * void account.start();
 * ```
 */
export function createAccount({
  storage,
  board,
  preferences,
  loadRemote = () => import('./signed-in'),
  page = browserPage(),
  now = () => performance.now(),
}: AccountOptions) {
  const store = createStore<AccountState>(() => ({
    ...signedOut,
    leftovers: readLeftovers(storage),
  }));
  const leftovers = createLeftovers(storage, board, (cities) =>
    store.setState({ leftovers: cities }),
  );
  let started = false;
  let remote: Remote | null = null;
  let startSession: typeof openSession | null = null;
  let loading: Promise<Remote> | null = null;
  let session: Session | null = null;
  let signedInAt = Number.NEGATIVE_INFINITY;
  /** Goes up when somebody comes or goes, so an older answer knows it is late. */
  let turn = 0;

  function load(): Promise<Remote> {
    loading ??= loadRemote()
      .then((signedIn) => {
        startSession = signedIn.openSession;
        remote = signedIn.createRemote();
        return remote;
      })
      .catch((cause) => {
        loading = null;
        throw new RemoteError(page.isOnline() ? 'unknown' : 'offline', cause);
      });
    return loading;
  }

  /** Runs what the person asked for, and turns a failure into `problem`. */
  async function attempt(action: () => Promise<void>): Promise<void> {
    store.setState({ problem: null });
    try {
      await action();
    } catch (error) {
      store.setState({ problem: problemOf(error) });
    }
  }

  function closeSession(): void {
    turn++;
    void session?.close();
    session = null;
  }

  function showEmptiedBrowser(): void {
    // First of all, or the cities of whoever left would be saved again when the
    // board changes.
    leftovers.reload();
    board.reload();
    preferences.reload();
    store.setState(signedOut);
  }

  /** Erases the person from this browser. `leaving` until Firebase forgets them too. */
  function forgetHere(who: 'nobody' | 'leaving'): void {
    closeSession();
    signedInAt = Number.NEGATIVE_INFINITY;
    forgetEverything(storage);
    writeAccount(storage, who);
    showEmptiedBrowser();
  }

  /**
   * The login ended by itself: it was revoked, or the account was deleted on another
   * device. The board stays, because nobody asked to erase this browser.
   */
  function loginEnded(): void {
    closeSession();
    writeAccount(storage, 'nobody');
    store.setState(signedOut);
  }

  function open(from: Remote, uid: string): Session {
    // Nobody has a `Remote` before `load` brought both.
    if (!startSession) throw new RemoteError('unknown');
    return startSession({
      uid,
      remote: from,
      storage,
      board,
      preferences,
      page,
      now,
      offer: leftovers.offer,
      isSignedIn: () => signedInUid(storage) === uid,
      onSync: (sync) => store.setState({ sync }),
      onEnd: loginEnded,
    });
  }

  async function welcome(from: Remote, user: RemoteUser): Promise<void> {
    closeSession();
    const owner = boardOwner(storage);
    // The login of somebody else ended without a sign-out. Their board must not be
    // seen by this person, nor go up to this account.
    if (owner && !isSamePerson(owner, user)) {
      forgetEverything(storage);
      showEmptiedBrowser();
    }
    writeAccount(storage, user);
    if (signedInUid(storage) !== user.uid || !claimBoard(storage, user)) {
      // No room to write down who is here, so nothing would sync and nobody would know.
      writeAccount(storage, 'nobody');
      await from.signOut();
      throw new RemoteError('unknown');
    }
    store.setState({ status: 'signed-in', user: shownUser(user), sync: 'idle', problem: null });
    session = open(from, user.uid);
    await session.sync();
  }

  /** Finds out who is here, when there may be somebody. */
  async function look(expected?: string): Promise<void> {
    const record = readAccount(storage);
    if (record.kind === 'nobody') return;
    if (record.kind === 'never-looked' && !mayHaveFlutterSession(storage)) return;
    const mine = ++turn;
    const known = record.kind === 'somebody' ? record.user : null;
    store.setState({ status: 'checking', user: known && shownUser(known) });
    try {
      const from = await load();
      if (record.kind === 'leaving') await from.signOut();
      const user = record.kind === 'leaving' ? null : await from.session(expected);
      if (mine !== turn) return;
      if (signedInUid(storage) !== (known?.uid ?? null)) await followOtherTabs();
      else if (user) await welcome(from, user);
      // Another tab has just written this person down, so it is not mine to deny it.
      else if (expected) store.setState(signedOut);
      else loginEnded();
    } catch (error) {
      if (mine === turn) couldNotLook(known, error);
    }
  }

  function couldNotLook(known: RemoteUser | null, error: unknown): void {
    const sync = problemOf(error) === 'offline' ? 'offline' : 'failed';
    store.setState(known ? { status: 'signed-in', user: shownUser(known), sync } : signedOut);
  }

  /** Another tab signed in or out, maybe while this one was asleep. */
  async function followOtherTabs(): Promise<void> {
    const uid = signedInUid(storage);
    const { status } = store.getState();
    if (uid !== null && uid === session?.uid) return;
    if (uid === null && status === 'signed-out') return;
    // Nobody new: this tab opened offline and has not confirmed the login yet.
    if (uid !== null && !session && status === 'signed-in') return look();
    if (uid === null || session) {
      closeSession();
      showEmptiedBrowser();
    }
    if (uid !== null) await look(uid);
  }

  function listen(): void {
    // While checking, `look` compares notes with the other tabs when it finishes.
    const isSettled = () => store.getState().status !== 'checking';
    page.onStorage((key) => {
      if ((key === null || key === KEYS.account) && isSettled()) void followOtherTabs();
      if (key === KEYS.leftovers) leftovers.reload();
    });
    page.on('visible', () => {
      leftovers.reload();
      if (isSettled()) void followOtherTabs();
    });
    page.on('online', () => {
      if (!session && isSettled()) void look();
    });
    board.subscribe(leftovers.settle);
  }

  async function signIn(): Promise<void> {
    if (session) return;
    const mine = ++turn;
    await attempt(async () => {
      // No await before the window opens when `prepare` already ran: browsers only
      // allow it right after the click.
      const from = remote ?? (await load());
      const user = await from.signIn().catch((error: unknown) => {
        // A second click closes the first window. Only the last one has news.
        if (mine === turn) throw error;
        return null;
      });
      if (!user || mine !== turn) return;
      signedInAt = now();
      await welcome(from, user);
    });
    if (mine === turn && store.getState().status === 'checking') await look();
  }

  const hasUnsentChanges = (): boolean =>
    session?.isUnsent() ?? store.getState().status === 'signed-in';

  async function signOut({ losingChanges = false } = {}): Promise<boolean> {
    // The board of somebody without an account is only here: there is no leaving it.
    if (store.getState().status === 'signed-out') return true;
    store.setState({ problem: null });
    if (session?.isUnsent()) await Promise.race([session.sendChanges(), wait(LAST_SYNC)]);
    if (hasUnsentChanges() && !losingChanges) return false;
    forgetHere('leaving');
    const mine = turn;
    try {
      await (await load()).signOut();
      if (mine === turn) writeAccount(storage, 'nobody');
    } catch {
      // This browser is already clean, and the next start ends the login.
    }
    return true;
  }

  /**
   * Google's window opens first, inside the click, and only then anything is deleted.
   * Asking later could find the window blocked, with the data gone and the login left.
   */
  async function deleteAccount(): Promise<void> {
    await attempt(async () => {
      const from = remote ?? (await load());
      if (!session) await look();
      const current = session;
      if (!current) throw new RemoteError(page.isOnline() ? 'unknown' : 'offline');
      if (now() - signedInAt > RECENT_LOGIN) await from.reauthenticate();
      signedInAt = now();
      if (session !== current) return;
      // A write still on its way would land after the deletion and bring data back.
      await current.close();
      await deleteEverything(from, current);
      forgetHere('nobody');
    });
  }

  async function deleteEverything(from: Remote, current: Session): Promise<void> {
    const { uid } = current;
    try {
      await from.deleteDocuments(uid);
      // If the login stays behind, what is here must not go up to it again.
      current.accountWasEmptied();
      await deleteLogin(from);
    } catch (error) {
      // Already deleted on another device: only this browser is left to clean.
      if (isSignedOut(error)) return;
      session = open(from, uid);
      store.setState({ sync: 'idle' });
      throw error;
    }
  }

  async function deleteLogin(from: Remote): Promise<void> {
    try {
      await from.deleteLogin();
    } catch (error) {
      if (!(error instanceof RemoteError) || error.code !== 'needs-recent-login') throw error;
      // The next click, if this window is blocked, has to open it before all else.
      signedInAt = Number.NEGATIVE_INFINITY;
      await from.reauthenticate();
      signedInAt = now();
      await from.deleteLogin();
    }
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    /** Called when the app opens. Only the first call counts. */
    async start(): Promise<void> {
      if (started) return;
      started = true;
      listen();
      await look();
    },
    /** Brings Firebase before the click, so the browser lets its window open. */
    async prepare(): Promise<void> {
      await load().catch(() => {});
    },
    signIn,
    /**
     * Empties this browser. False when something could not reach the account in time:
     * nothing was erased then, and only `losingChanges` goes ahead without it.
     */
    signOut,
    deleteAccount,
    /** Whether signing out now could lose something the account does not have yet. */
    hasUnsentChanges,
    /** Adds the ones that fit, and keeps offering the others. */
    addLeftovers: leftovers.addAll,
    dismissLeftovers: leftovers.dismiss,
    clearProblem: () => store.setState({ problem: null }),
  };
}
