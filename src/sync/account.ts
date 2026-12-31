import { createStore } from 'zustand/vanilla';
import type { BoardStore } from '../board/board-store';
import { mayHaveFlutterSession } from '../board/flutter';
import type { PreferencesStore } from '../preferences/preferences-store';
import { forgetEverything, KEYS, type KeyValueStore } from '../storage/storage';
import { type AccountState, isSignedOut, problemOf, shownUser, signedOut } from './account-state';
import { deleteEverything } from './delete-account';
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
import { type Remote, RemoteError, type RemoteUser } from './remote';
import type { openSession, Session } from './session';

export type { AccountState, AccountUser, Problem, SyncState } from './account-state';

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
  const leftovers = createLeftovers(storage, board, (cities) => show({ leftovers: cities }));
  let started = false;
  let remote: Remote | null = null;
  let startSession: typeof openSession | null = null;
  let loading: Promise<Remote> | null = null;
  let session: Session | null = null;
  let signedInAt = Number.NEGATIVE_INFINITY;
  /** Goes up when somebody comes or goes, so an older answer knows it is late. */
  let turn = 0;

  /** Shows something new, which may also be the answer to what the screen is asking. */
  function show(news: Partial<AccountState>): void {
    store.setState(news);
    if (store.getState().leaving !== 'asking' || wouldLose()) return;
    store.setState({ leaving: null });
  }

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
    board.startOver();
    preferences.startOver();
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
      onSync: (sync) => show({ sync }),
      onEnd: loginEnded,
    });
  }

  /** The board here is of somebody else, and this browser may be the only one with it. */
  function askNewcomer(user: RemoteUser): void {
    // Nobody is here until they answer, and if the tab closes the login ends.
    writeAccount(storage, 'leaving');
    store.setState({ ...signedOut, newcomer: user });
  }

  async function welcome(from: Remote, user: RemoteUser, isReplacing = false): Promise<void> {
    closeSession();
    const owner = boardOwner(storage);
    // The login of somebody else ended without a sign-out. Their board must not go up
    // to this account.
    if (owner && !isSamePerson(owner, user)) {
      const isEmpty = board.getState().untouched && !readLeftovers(storage).length;
      if (!isReplacing && !isEmpty) return askNewcomer(user);
      forgetEverything(storage);
      showEmptiedBrowser();
    }
    writeAccount(storage, user);
    if (signedInUid(storage) !== user.uid || !claimBoard(storage, user)) {
      // No room to write down who is here, so nothing would sync and nobody would know.
      writeAccount(storage, 'nobody');
      store.setState(signedOut);
      await from.signOut();
      throw new RemoteError('no-room');
    }
    store.setState({ ...signedOut, status: 'signed-in', user: shownUser(user) });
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
      // Another tab has just written this person down, so it is not mine to deny it, nor
      // to write somebody else: the two tabs would go on correcting each other.
      else if (expected && user?.uid !== expected) store.setState(signedOut);
      else if (user) await welcome(from, user);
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
      // While a newcomer has not answered, `look` would end their login.
      const { newcomer } = store.getState();
      if (!session && !newcomer && isSettled()) void look();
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
      if (!user) return;
      await refuseSecondPerson(from, user);
      if (mine !== turn && signedInUid(storage) !== null) return;
      signedInAt = now();
      await welcome(from, user);
    });
    if (mine === turn && store.getState().status === 'checking') await look();
  }

  /**
   * A window forgotten in one tab may end after somebody came in through another. Firebase
   * then has one person and this browser another, and nobody can tell who should be here.
   */
  async function refuseSecondPerson(from: Remote, user: RemoteUser): Promise<void> {
    const uid = signedInUid(storage);
    if (uid === null || uid === user.uid) return;
    await from.signOut();
    loginEnded();
    throw new RemoteError('unknown');
  }

  /** The newcomer's answer: their own board takes the place of the one that is here. */
  async function replaceBoard(): Promise<void> {
    const { newcomer } = store.getState();
    if (!newcomer) return;
    await attempt(async () => {
      const from = remote ?? (await load());
      // Another tab may have ended this login since, and then the board here would be
      // erased for nobody.
      if ((await from.session())?.uid !== newcomer.uid) {
        store.setState(signedOut);
        throw new RemoteError('unknown');
      }
      await welcome(from, newcomer, true);
    });
  }

  /** The other answer: the board stays where it is, and the newcomer leaves. */
  async function keepBoard(): Promise<void> {
    if (!store.getState().newcomer) return;
    store.setState(signedOut);
    await endLogin();
  }

  const hasUnsentChanges = (): boolean =>
    session?.isUnsent() ?? store.getState().status === 'signed-in';

  /** Whether emptying this browser now would lose something for good. */
  const wouldLose = (): boolean => hasUnsentChanges() || readLeftovers(storage).length > 0;

  async function signOut({ losingChanges = false } = {}): Promise<boolean> {
    const { status, leaving } = store.getState();
    // The board of somebody without an account is only here: there is no leaving it.
    if (status === 'signed-out') return true;
    if (leaving === 'sending' || leaving === 'deleting') return false;
    const current = session;
    store.setState({ problem: null, leaving: 'sending' });
    if (current?.isUnsent()) await Promise.race([current.sendChanges(), wait(LAST_SYNC)]);
    // They left meanwhile, in another tab. Whoever is here by now did not ask for this.
    if (session !== current) return true;
    if (wouldLose() && !losingChanges) {
      store.setState({ leaving: 'asking' });
      return false;
    }
    forgetHere('leaving');
    await endLogin();
    return true;
  }

  /** For a browser that is already clean. If it fails, the next start ends the login. */
  async function endLogin(): Promise<void> {
    const mine = turn;
    try {
      await (await load()).signOut();
      if (mine === turn) writeAccount(storage, 'nobody');
    } catch {
      // It says `leaving` in the storage, so nobody takes this person for signed in.
    }
  }

  async function askGoogle(from: Remote): Promise<void> {
    // The next click, if this window is blocked, has to open it before all else.
    signedInAt = Number.NEGATIVE_INFINITY;
    await from.reauthenticate();
    signedInAt = now();
  }

  /**
   * Google's window opens first, inside the click, and only then anything is deleted.
   * Asking later could find the window blocked, with the data gone and the login left.
   */
  async function deleteAccount(): Promise<void> {
    const { leaving } = store.getState();
    if (leaving === 'sending' || leaving === 'deleting') return;
    await attempt(async () => {
      const from = remote ?? (await load());
      if (!session) await look();
      const current = session;
      if (!current) throw new RemoteError(page.isOnline() ? 'unknown' : 'offline');
      store.setState({ leaving: 'deleting' });
      try {
        if (now() - signedInAt > RECENT_LOGIN) await askGoogle(from);
        await finishDeleting(from, current);
      } finally {
        store.setState({ leaving: null });
      }
    });
  }

  async function finishDeleting(from: Remote, current: Session): Promise<void> {
    const isHere = () => session === current;
    const ask = () => askGoogle(from);
    try {
      await deleteEverything({ remote: from, session: current, isHere, askGoogle: ask });
    } catch (error) {
      if (isHere() && !isSignedOut(error)) {
        session = open(from, current.uid);
        store.setState({ sync: session.isUnsent() ? 'only-here' : 'idle' });
      }
      // Already deleted on another device: only this browser is left to clean.
      if (!isHere() || !isSignedOut(error)) throw error;
    }
    // Whoever came in meanwhile did not ask to erase anything.
    if (isHere()) forgetHere('nobody');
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
    replaceBoard,
    keepBoard,
    /**
     * Empties this browser. False when something could not reach the account in time, or
     * still waits to be added to the board: nothing was erased then, and only
     * `losingChanges` goes ahead without it.
     */
    signOut,
    /** The answer to `asking` when the person would rather stay. */
    stay(): void {
      if (store.getState().leaving === 'asking') store.setState({ leaving: null });
    },
    deleteAccount,
    /** Whether signing out now could lose something the account does not have yet. */
    hasUnsentChanges,
    /** Adds the ones that fit, and keeps offering the others. */
    addLeftovers: leftovers.addAll,
    dismissLeftovers: leftovers.dismiss,
    clearProblem: () => store.setState({ problem: null }),
  };
}
