import { initializeApp } from 'firebase/app';
import {
  type Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  deleteUser,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  type DocumentSnapshot,
  doc,
  type Firestore,
  getDoc,
  getFirestore,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore/lite';
import { asFields, type Fields } from '../storage/storage';
import { asRemoteError, wasBeaten } from './firebase-errors';
import {
  type NewDocument,
  nextDocument,
  type OldDocument,
  type Remote,
  type RemoteDocument,
  RemoteError,
  type RemoteUser,
  readWrites,
  type Write,
  type WriteAnswer,
} from './remote';

/** Public on purpose: it names the project. `firestore.rules` protects the data. */
const CONFIG = {
  apiKey: 'AIzaSyChkzUDdZNQc2hb2FdgjpWkR5LFPCrWI1Q',
  appId: '1:193230138114:web:11de9da875695762d5701b',
  messagingSenderId: '193230138114',
  projectId: 'timebuddy-app-2026',
  authDomain: 'timebuddy-app-2026.firebaseapp.com',
  storageBucket: 'timebuddy-app-2026.firebasestorage.app',
};

/** Firestore has no limit of its own, and one lost request would stop the sync. */
const PATIENCE = 15_000;
/** Firebase notices a login made in another tab within a second. */
const OTHER_TAB = 3_000;

const SETTINGS = ['board-web', 'preferences-web', 'board', 'preferences'] as const;

/**
 * Only the tests set this, as `project,auth host:port,firestore host:port`. Written out
 * in full at each use, so that a build without it drops the emulators altogether. See
 * docs/firebase_setup.md.
 */
function connect(): { auth: Auth; db: Firestore } {
  const [project = '', authHost, dbHost] = String(
    import.meta.env.VITE_FIREBASE_EMULATORS ?? '',
  ).split(',');
  // The default app name, so the session the Flutter app left here is found.
  const app = initializeApp(project ? { ...CONFIG, projectId: project } : CONFIG);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const db = getFirestore(app);
  if (import.meta.env.VITE_FIREBASE_EMULATORS) {
    connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
    const { hostname, port } = new URL(`http://${dbHost}`);
    connectFirestoreEmulator(db, hostname, Number(port));
  }
  return { auth, db };
}

const asRemoteUser = ({ uid, displayName, email, photoURL }: User): RemoteUser => ({
  uid,
  name: displayName ?? email ?? '',
  email: email ?? '',
  photoUrl: photoURL,
});

function asRemoteDocument(snapshot: DocumentSnapshot): RemoteDocument | null {
  if (!snapshot.exists()) return null;
  const { version, value, writes } = snapshot.data();
  return {
    version: Number.isInteger(version) && version > 0 ? version : 0,
    value,
    writes: readWrites(writes),
  };
}

async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RemoteError('offline')), ms);
  });
  try {
    return await Promise.race([work, late]);
  } catch (error) {
    throw asRemoteError(error);
  } finally {
    clearTimeout(timer);
  }
}

/** The login, as Firebase Auth keeps it in this browser. */
function createLogin(auth: Auth) {
  function current(): User {
    if (!auth.currentUser) throw new RemoteError('signed-out');
    return auth.currentUser;
  }

  function google(parameters: Record<string, string>): GoogleAuthProvider {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters(parameters);
    return provider;
  }

  /** Resolves when `uid` is the one signed in, or when it is time to give up. */
  function arrival(uid: string): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, OTHER_TAB);
      const stop = onAuthStateChanged(auth, (user) => user?.uid === uid && done());
      function done(): void {
        clearTimeout(timer);
        // Firebase never calls back before returning, so `stop` is already there.
        stop();
        resolve();
      }
    });
  }

  async function tidy<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw asRemoteError(error);
    }
  }

  return {
    session: (expected?: string) =>
      tidy(async () => {
        await auth.authStateReady();
        if (expected && auth.currentUser?.uid !== expected) await arrival(expected);
        return auth.currentUser && asRemoteUser(auth.currentUser);
      }),
    signIn: () =>
      tidy(async () => {
        const { user } = await signInWithPopup(auth, google({ prompt: 'select_account' }));
        return asRemoteUser(user);
      }),
    reauthenticate: () =>
      tidy(async () => {
        const user = current();
        await reauthenticateWithPopup(user, google({ login_hint: user.email ?? '' }));
      }),
    signOut: () => tidy(() => signOut(auth)),
    checkLogin: () =>
      tidy(async () => {
        await current().getIdToken(true);
      }),
    deleteLogin: (uid: string) =>
      tidy(async () => {
        const user = current();
        // Another tab may have let somebody else in since, and theirs is not to be deleted.
        if (user.uid !== uid) throw new RemoteError('unknown');
        await deleteUser(user);
      }),
  };
}

/** The person's documents. Always read by id, never by a query. */
function createDocuments(db: Firestore) {
  const settings = (uid: string, name: NewDocument | OldDocument) =>
    doc(db, 'users', uid, 'settings', name);

  async function readOld(uid: string, name: OldDocument): Promise<Fields | null> {
    return asFields((await getDoc(settings(uid, name))).data());
  }

  const read = async (uid: string, name: NewDocument) =>
    asRemoteDocument(await getDoc(settings(uid, name)));

  async function send(uid: string, name: NewDocument, write: Write): Promise<WriteAnswer> {
    const place = settings(uid, name);
    const attempt = runTransaction<WriteAnswer>(
      db,
      async (transaction) => {
        const found = asRemoteDocument(await transaction.get(place));
        if ((found?.version ?? 0) !== write.version) return { saved: false, found };
        const next = nextDocument(found, write);
        transaction.set(place, { ...next, updatedAt: serverTimestamp() });
        return { saved: true, version: next.version };
      },
      // The engine decides what to do when somebody else wrote first, and trying five
      // times without a connection would only take ten seconds to say so.
      { maxAttempts: 1 },
    );
    try {
      return await attempt;
    } catch (error) {
      if (!wasBeaten(error)) throw error;
      return { saved: false, found: await read(uid, name) };
    }
  }

  async function deleteDocuments(uid: string): Promise<void> {
    const batch = writeBatch(db);
    for (const name of SETTINGS) batch.delete(settings(uid, name));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  }

  return {
    read: (uid: string, name: NewDocument) => within(PATIENCE, read(uid, name)),
    readOld: (uid: string, name: OldDocument) => within(PATIENCE, readOld(uid, name)),
    write: (...sent: Parameters<typeof send>) => within(PATIENCE, send(...sent)),
    deleteDocuments: (uid: string) => within(PATIENCE, deleteDocuments(uid)),
  };
}

/** The account at Firebase. This file is only ever loaded through `import()`. */
export function createRemote(): Remote {
  const { auth, db } = connect();
  return { ...createLogin(auth), ...createDocuments(db) };
}
