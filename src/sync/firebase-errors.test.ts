import { expect, it } from 'vitest';
import { asRemoteError, codeOf, wasBeaten } from './firebase-errors';
import { RemoteError } from './remote';

const firebase = (code: string) => Object.assign(new Error('Firebase: Error'), { code });

it.each([
  ['auth/popup-blocked', 'popup-blocked'],
  ['auth/web-storage-unsupported', 'popup-blocked'],
  ['auth/popup-closed-by-user', 'popup-closed'],
  ['auth/cancelled-popup-request', 'popup-closed'],
  ['auth/network-request-failed', 'offline'],
  ['unavailable', 'offline'],
  ['unknown', 'offline'],
  ['auth/unauthorized-domain', 'unauthorized'],
  ['permission-denied', 'unauthorized'],
  ['auth/requires-recent-login', 'needs-recent-login'],
  ['auth/user-mismatch', 'needs-recent-login'],
  ['auth/user-token-expired', 'signed-out'],
  ['auth/something-new', 'unknown'],
  ['invalid-argument', 'unknown'],
])('reads %s as %s', (theirs, ours) => {
  expect(asRemoteError(firebase(theirs)).code).toBe(ours);
});

it('survives what is not a Firebase error', () => {
  expect(asRemoteError(new TypeError('x is not a function')).code).toBe('unknown');
  expect(asRemoteError(undefined).code).toBe('unknown');
  expect(codeOf({ code: 7 })).toBeNull();
  const ours = new RemoteError('offline');
  expect(asRemoteError(ours)).toBe(ours);
});

it('tells a write that lost the race from one that failed', () => {
  expect(wasBeaten(firebase('aborted'))).toBe(true);
  expect(wasBeaten(firebase('failed-precondition'))).toBe(true);
  expect(wasBeaten(firebase('permission-denied'))).toBe(false);
});
