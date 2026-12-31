import { type Remote, RemoteError } from './remote';
import type { Session } from './session';

export interface Deletion {
  remote: Remote;
  session: Session;
  /** False once the person left meanwhile, maybe in another tab. */
  isHere: () => boolean;
  /** Google's window, asking who is there. */
  askGoogle: () => Promise<void>;
}

/**
 * Removes the documents, all of them or none, and only then the login: whatever fails,
 * no data stays behind a login that is gone. It stops as soon as the person leaves,
 * because Firebase deletes whoever is signed in by then.
 */
export async function deleteEverything(deletion: Deletion): Promise<void> {
  const { remote, session, isHere, askGoogle } = deletion;
  const { uid } = session;
  const stopIfGone = () => {
    if (!isHere()) throw new RemoteError('signed-out');
  };
  async function deleteDocuments(): Promise<void> {
    await remote.deleteDocuments(uid);
    stopIfGone();
  }

  // A write still on its way would land after the deletion and bring data back.
  await session.close();
  stopIfGone();
  // Before, and not after: the answer may be lost with the documents gone.
  session.holdBack();
  await deleteDocuments();
  try {
    await remote.deleteLogin(uid);
  } catch (error) {
    if (!(error instanceof RemoteError) || error.code !== 'needs-recent-login') throw error;
    await askGoogle();
    stopIfGone();
    // Another device may have sent its copy while the window was open.
    await deleteDocuments();
    await remote.deleteLogin(uid);
  }
}
