import { asList, type Fields } from '../storage/storage';

/** Why an action did not work. The screen turns each one into words. */
export type Problem =
  'popup-blocked' | 'popup-closed' | 'offline' | 'unauthorized' | 'needs-recent-login' | 'unknown';

/** What a `Remote` throws. `signed-out` is a login that ended or no longer exists. */
export class RemoteError extends Error {
  readonly code: Problem | 'signed-out';

  constructor(code: Problem | 'signed-out', cause?: unknown) {
    super(code, { cause });
    this.name = 'RemoteError';
    this.code = code;
  }
}

export interface RemoteUser {
  uid: string;
  name: string;
  email: string;
  photoUrl: string | null;
}

/**
 * The documents of the Flutter app. They have a type of their own so that no write
 * can name them: a Flutter tab still open would answer by rewriting them whole.
 */
export type OldDocument = 'board' | 'preferences';
export type NewDocument = 'board-web' | 'preferences-web';

export interface RemoteDocument {
  /** Goes up by one on every write. Zero for a document that makes no sense. */
  version: number;
  value: unknown;
  /** The last writes that made it here, whichever device they came from. */
  writes: string[];
}

export interface Write {
  /** Where it starts from, 0 being "no document yet". It fails if the account moved on. */
  version: number;
  value: unknown;
  /** Kept with the document, so a device that never heard back can tell it arrived. */
  id: string;
}

/** Far more than the devices of one person can send while one of them waits. */
const REMEMBERED = 20;

export const readWrites = (value: unknown): string[] => asList(value).filter(isText);

export const rememberWrite = (found: RemoteDocument | null, id: string): string[] =>
  [...(found?.writes ?? []), id].slice(-REMEMBERED);

const isText = (value: unknown) => typeof value === 'string';

export type WriteAnswer =
  | { saved: true; version: number }
  /** The account moved on. `found` is what it has now, null when it has nothing. */
  | { saved: false; found: RemoteDocument | null };

/**
 * The account, as the sync engine sees it. `firebase.ts` is the real one, and the
 * tests use one in memory. Every method rejects with a `RemoteError`.
 */
export interface Remote {
  /**
   * Who is signed in on this browser. With `expected`, it waits a moment for that
   * person, because a sign-in made in another tab takes a while to be seen here.
   */
  session(expected?: string): Promise<RemoteUser | null>;
  /** Opens Google's window, so it has to be called right inside the click. */
  signIn(): Promise<RemoteUser>;
  /** Proves again who is there. Also opens the window. */
  reauthenticate(): Promise<void>;
  /** Works without a connection. */
  signOut(): Promise<void>;
  /** Rejects with `signed-out` when the login ended or was deleted elsewhere. */
  checkLogin(): Promise<void>;
  read(uid: string, name: NewDocument): Promise<RemoteDocument | null>;
  readOld(uid: string, name: OldDocument): Promise<Fields | null>;
  write(uid: string, name: NewDocument, write: Write): Promise<WriteAnswer>;
  /** Removes every document of the person, new and old, all of them or none. */
  deleteDocuments(uid: string): Promise<void>;
  deleteLogin(): Promise<void>;
}
