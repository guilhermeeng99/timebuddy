import type { Fields } from '../../storage/storage';
import {
  nextDocument,
  type Remote,
  type RemoteDocument,
  RemoteError,
  type RemoteUser,
  readWrites,
  type Write,
  type WriteAnswer,
} from '../remote';

/** Copies through JSON, as the network does: nothing is shared by reference. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const ana: RemoteUser = {
  uid: 'ana',
  name: 'Ana',
  email: 'ana@example.com',
  photoUrl: null,
};
export const bruno: RemoteUser = {
  uid: 'bruno',
  name: 'Bruno',
  email: 'bruno@example.com',
  photoUrl: 'https://example.com/bruno.png',
};

/** The server that several devices share. */
export function createCloud() {
  const documents = new Map<string, Fields>();
  const logins = new Set<string>(['ana', 'bruno']);
  const path = (uid: string, name: string) => `users/${uid}/settings/${name}`;
  return {
    documents,
    logins,
    path,
    put: (uid: string, name: string, document: Fields) =>
      void documents.set(path(uid, name), copy(document)),
    get: (uid: string, name: string) => documents.get(path(uid, name)) ?? null,
    device: (user: RemoteUser | null = null) => createDevice(documents, logins, path, user),
  };
}
export type Cloud = ReturnType<typeof createCloud>;
export type Device = ReturnType<typeof createDevice>;

function createDevice(
  documents: Map<string, Fields>,
  logins: Set<string>,
  path: (uid: string, name: string) => string,
  signedIn: RemoteUser | null,
) {
  /** What the test decides about this browser. Every request is written in `log`. */
  const wire = {
    offline: false,
    user: signedIn,
    /** Who chooses an account in Google's window, or why it fails. */
    window: ana as RemoteUser | RemoteError['code'],
    /** Runs while Google's window is open. */
    onWindow: null as (() => Promise<void>) | null,
    recentLogin: true,
    log: [] as string[],
    /** Runs when a request arrives at the server, before it is answered. */
    onRequest: null as ((request: string) => void | Promise<void>) | null,
    /** Runs when the answer is ready, to hold it until it is old news. */
    onAnswer: null as ((request: string) => void | Promise<void>) | null,
    /** The server did the work, but the answer never came back. */
    loseAnswer: false,
    /** The next write is given up on the server, with nothing changed there. */
    refuseNextWrite: false,
    /** The next write gets stuck on its way, until the test lets it land. */
    holdNextWrite(): { land: () => void } {
      const stuck = { land: () => {} };
      held = stuck;
      return stuck;
    },
  };
  let held: { land: () => void } | null = null;

  async function request<T>(name: string, work: () => T): Promise<T> {
    wire.log.push(name);
    await Promise.resolve();
    if (wire.offline) throw new RemoteError('offline');
    await wire.onRequest?.(name);
    const answer = work();
    await wire.onAnswer?.(name);
    if (wire.loseAnswer) throw new RemoteError('offline');
    return answer;
  }

  /** Same check as firestore.rules: each person reaches only what is theirs. */
  function mustBe(uid: string): void {
    if (wire.user?.uid !== uid) throw new RemoteError('unauthorized');
  }

  function openWindow(): RemoteUser {
    if (typeof wire.window === 'string') throw new RemoteError(wire.window);
    return wire.window;
  }

  function find(uid: string, name: string): RemoteDocument | null {
    mustBe(uid);
    const found = documents.get(path(uid, name));
    if (!found) return null;
    const version = typeof found.version === 'number' ? found.version : 0;
    return { version, value: copy(found.value), writes: readWrites(found.writes) };
  }

  function save(uid: string, name: string, write: Write): WriteAnswer {
    const found = find(uid, name);
    if ((found?.version ?? 0) !== write.version) return { saved: false, found };
    const next = nextDocument(found, write);
    documents.set(path(uid, name), copy({ ...next, updatedAt: 'now' }));
    return { saved: true, version: next.version };
  }

  function sendWrite(uid: string, name: string, write: Write): WriteAnswer {
    if (wire.refuseNextWrite) {
      wire.refuseNextWrite = false;
      return { saved: false, found: find(uid, name) };
    }
    if (!held) return save(uid, name, write);
    held.land = () => void save(uid, name, write);
    held = null;
    throw new RemoteError('offline');
  }

  function mustExist(): RemoteUser {
    if (!wire.user || !logins.has(wire.user.uid)) throw new RemoteError('signed-out');
    return wire.user;
  }

  const remote: Remote = {
    async session() {
      wire.log.push('session');
      if (!wire.offline && wire.user && !logins.has(wire.user.uid)) wire.user = null;
      const answer = wire.user;
      await wire.onAnswer?.('session');
      return answer;
    },
    async signIn() {
      wire.log.push('window');
      const chosen = openWindow();
      await wire.onWindow?.();
      wire.user = chosen;
      logins.add(wire.user.uid);
      return wire.user;
    },
    async reauthenticate() {
      wire.log.push('window');
      openWindow();
      await wire.onWindow?.();
      wire.recentLogin = true;
    },
    async signOut() {
      wire.log.push('sign-out');
      wire.user = null;
    },
    checkLogin: () => request('check-login', () => void mustExist()),
    read: (uid, name) => request(`read ${name}`, () => find(uid, name)),
    readOld: (uid, name) =>
      request(`read ${name}`, () => {
        mustBe(uid);
        return copy(documents.get(path(uid, name)) ?? null);
      }),
    write: (uid, name, write) => {
      const sent = copy(write);
      return request(`write ${name}`, () => sendWrite(uid, name, sent));
    },
    deleteDocuments: (uid) =>
      request('delete-documents', () => {
        mustBe(uid);
        for (const key of [...documents.keys()]) {
          if (key.startsWith(`users/${uid}/`) || key === `users/${uid}`) documents.delete(key);
        }
      }),
    deleteLogin: (uid) =>
      request('delete-login', () => {
        if (mustExist().uid !== uid) throw new RemoteError('unknown');
        if (!wire.recentLogin) throw new RemoteError('needs-recent-login');
        logins.delete(uid);
        wire.user = null;
      }),
  };
  return { remote, wire };
}
