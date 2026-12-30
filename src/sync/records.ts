import { readSavedCity, type SavedCity } from '../board/board';
import {
  asFields,
  asList,
  asText,
  KEYS,
  type KeyValueStore,
  readJson,
  writeJson,
} from '../storage/storage';
import type { RemoteUser } from './remote';

/** What this browser knows about the account without asking anybody. */
export type AccountRecord =
  /** Nobody looked yet, so the Flutter app may have left a session. */
  | { kind: 'never-looked' }
  | { kind: 'nobody' }
  /** Signed out here, but Firebase could not be loaded to forget its session. */
  | { kind: 'leaving' }
  | { kind: 'somebody'; user: RemoteUser };

export function readAccount(storage: KeyValueStore): AccountRecord {
  const fields = asFields(readJson(storage, KEYS.account));
  if (!fields) return { kind: 'never-looked' };
  const uid = asText(fields.uid);
  if (!uid) return { kind: fields.leaving === true ? 'leaving' : 'nobody' };
  const email = asText(fields.email) ?? '';
  const user = {
    uid,
    name: asText(fields.name) ?? email,
    email,
    photoUrl: asText(fields.photoUrl),
  };
  return { kind: 'somebody', user };
}

export function writeAccount(storage: KeyValueStore, who: RemoteUser | 'nobody' | 'leaving'): void {
  const record = typeof who === 'string' ? { uid: null, leaving: who === 'leaving' } : who;
  writeJson(storage, KEYS.account, record);
}

/** The person signed in here, or null. */
export function signedInUid(storage: KeyValueStore): string | null {
  const record = readAccount(storage);
  return record.kind === 'somebody' ? record.user.uid : null;
}

/** Whose board this browser holds, even when the login has ended since. */
export const boardOwner = (storage: KeyValueStore): string | null =>
  asText(asFields(readJson(storage, KEYS.synced))?.uid);

export const readLeftovers = (storage: KeyValueStore): SavedCity[] =>
  asList(readJson(storage, KEYS.leftovers))
    .map(readSavedCity)
    .filter((city) => city !== null);

/** False when the browser refused them. */
export function writeLeftovers(storage: KeyValueStore, cities: SavedCity[]): boolean {
  if (cities.length) return writeJson(storage, KEYS.leftovers, cities);
  storage.removeItem(KEYS.leftovers);
  return true;
}
