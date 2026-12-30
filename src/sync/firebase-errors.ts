import { asFields, asText } from '../storage/storage';
import { RemoteError } from './remote';

/** Firebase's codes, by what the person can do about them. The others are `unknown`. */
const CODES = new Map<string, RemoteError['code']>([
  ['auth/popup-blocked', 'popup-blocked'],
  ['auth/operation-not-supported-in-this-environment', 'popup-blocked'],
  // The browser refuses the storage that Google's window needs.
  ['auth/web-storage-unsupported', 'popup-blocked'],
  ['auth/popup-closed-by-user', 'popup-closed'],
  ['auth/cancelled-popup-request', 'popup-closed'],
  ['auth/user-cancelled', 'popup-closed'],
  ['auth/network-request-failed', 'offline'],
  ['auth/timeout', 'offline'],
  ['unavailable', 'offline'],
  ['deadline-exceeded', 'offline'],
  // What firestore/lite says when a request never got an answer: its codes come from
  // the HTTP status, and there is none.
  ['unknown', 'offline'],
  ['auth/unauthorized-domain', 'unauthorized'],
  ['auth/operation-not-allowed', 'unauthorized'],
  ['auth/user-disabled', 'unauthorized'],
  ['permission-denied', 'unauthorized'],
  ['unauthenticated', 'unauthorized'],
  ['auth/requires-recent-login', 'needs-recent-login'],
  // Somebody else was chosen in the window that asked who is there.
  ['auth/user-mismatch', 'needs-recent-login'],
  ['auth/user-token-expired', 'signed-out'],
  ['auth/invalid-user-token', 'signed-out'],
  ['auth/user-not-found', 'signed-out'],
  ['auth/invalid-refresh-token', 'signed-out'],
  ['auth/null-user', 'signed-out'],
]);

/** The `code` that Firebase puts in its errors. */
export function codeOf(error: unknown): string | null {
  // Not `asFields` on the error itself: it copies, and an error's fields may be hidden.
  const holder = error instanceof Error && 'code' in error ? { code: error.code } : error;
  return asText(asFields(holder)?.code);
}

/** Turns whatever Firebase threw into something the engine understands. */
export function asRemoteError(error: unknown): RemoteError {
  if (error instanceof RemoteError) return error;
  return new RemoteError(CODES.get(codeOf(error) ?? '') ?? 'unknown', error);
}

/** Another write landed between the reading and the writing of a transaction. */
export const wasBeaten = (error: unknown): boolean =>
  ['aborted', 'failed-precondition', 'already-exists'].includes(codeOf(error) ?? '');
