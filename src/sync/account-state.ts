import type { SavedCity } from '../board/board';
import { type Problem, RemoteError, type RemoteUser } from './remote';
import type { SyncState } from './session';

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
  /**
   * How leaving is going. `asking` is for the person: something would be lost, and only
   * they can say that it does not matter.
   */
  leaving: null | 'sending' | 'asking' | 'deleting';
  /**
   * Somebody who has just signed in and found the board of another person, whose login
   * ended without a sign-out. Nothing is erased before they say so.
   */
  newcomer: RemoteUser | null;
}

export const signedOut = {
  status: 'signed-out',
  user: null,
  sync: 'idle',
  problem: null,
  leaving: null,
  newcomer: null,
} as const;

export const isSignedOut = (error: unknown) =>
  error instanceof RemoteError && error.code === 'signed-out';

export const problemOf = (error: unknown): Problem => {
  if (!(error instanceof RemoteError)) return 'unknown';
  return error.code === 'signed-out' ? 'needs-recent-login' : error.code;
};

export const shownUser = ({ name, email, photoUrl }: RemoteUser): AccountUser => ({
  name,
  email,
  photoUrl,
});
