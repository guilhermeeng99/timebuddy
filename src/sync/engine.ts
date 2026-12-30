import { asFields, KEYS, type KeyValueStore, readJson, writeJson } from '../storage/storage';
import { type Remote, type RemoteDocument, RemoteError } from './remote';
import { type Side, same } from './sides';

/** What this browser and the account last agreed on, for one document. */
interface Agreement<T> {
  value: T;
  /** Zero while the account has nothing: they agreed that nobody chose anything. */
  version: number;
  /** Sent, but the answer never came: the account may or may not have it. */
  sent?: T;
  /** The account lost its copy, so it needs this one even if nothing changed here. */
  missing?: true;
}

export interface Visit {
  uid: string;
  remote: Remote;
  storage: KeyValueStore;
  /** False once the person signed out, here or in another tab. */
  isCurrent: () => boolean;
}

export interface Engine {
  /** With `pull`, it also asks for what other devices did. */
  sync(pull: boolean): Promise<void>;
  /** Whether something here has not reached the account yet. */
  isUnsent(): boolean;
}

/** Thrown to abandon work for somebody who has left. Nothing is wrong. */
export class NobodyThere extends Error {}

/** Two devices in a dispute settle in two or three rounds. The rest is a safety net. */
const ROUNDS = 8;

/** Several engines as one. A document that fails does not stop the others. */
export const together = (...engines: Engine[]): Engine => ({
  async sync(pull) {
    const results = await Promise.allSettled(engines.map((engine) => engine.sync(pull)));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  },
  isUnsent: () => engines.some((engine) => engine.isUnsent()),
});

/**
 * Keeps one document equal here and in the account. What changed here is whatever
 * differs from the last agreement, so there are no flags to lose and no clocks to
 * compare.
 */
export function createEngine<T>({ uid, remote, storage, isCurrent }: Visit, side: Side<T>): Engine {
  /** Read from storage each time, because another tab may have synced meanwhile. */
  function agreed(): Agreement<T> | null {
    const all = asFields(readJson(storage, KEYS.synced));
    const saved = all?.uid === uid ? asFields(all[side.name]) : null;
    const value = saved && side.read(saved.value);
    if (!saved || !value || typeof saved.version !== 'number') return null;
    const sent = side.read(saved.sent);
    return {
      value,
      version: saved.version,
      ...(sent && { sent }),
      ...(saved.missing === true && { missing: true }),
    };
  }

  /**
   * Refuses while the browser does not save what is here. The agreement would outlive
   * it, and on the next visit everything unsaved would look removed by this person.
   */
  function agree(agreement: Agreement<T>): void {
    if (!side.here().isKept) throw new RemoteError('unknown');
    const all = asFields(readJson(storage, KEYS.synced));
    const others = all?.uid === uid ? all : {};
    writeJson(storage, KEYS.synced, { ...others, uid, [side.name]: agreement });
  }

  /** Whether another tab reached a newer agreement while this one was waiting. */
  const isStale = (base: Agreement<T>) => agreed()?.version !== base.version;

  /** Waits for the account, and stops if the person left in the meantime. */
  async function ask<Answer>(question: Promise<Answer>): Promise<Answer> {
    const answer = await question;
    if (!isCurrent()) throw new NobodyThere();
    return answer;
  }

  /** What to tell the account. Nobody touched it, so there is no news. */
  function mine(base: Agreement<T>): T {
    const { value, chosen } = side.here();
    return chosen ? value : base.value;
  }

  function isUnsent(): boolean {
    const base = agreed();
    if (!base) return side.here().chosen;
    return base.missing === true || base.sent !== undefined || !same(mine(base), base.value);
  }

  /**
   * The first meeting of this browser and this account. What the account has wins:
   * its new document, or else the Flutter one. With neither, what is here goes up,
   * unless nobody touched it: another device may have something to say.
   */
  async function meet(): Promise<void> {
    const found = await ask(remote.read(uid, side.document));
    // Another tab met the account first, and both share the same agreement.
    if (agreed()) return;
    const theirs = found && side.read(found.value);
    if (found && theirs) {
      side.adopt(theirs);
      agree({ value: theirs, version: found.version });
      return;
    }
    const old = side.importOld(await ask(remote.readOld(uid, side.name)));
    const { value, chosen } = side.here();
    const first = old ?? value;
    const version = found?.version ?? 0;
    if (!old && !chosen) return agree({ value, version });
    const answer = await ask(remote.write(uid, side.document, version, first));
    // Not saved means that another device got here first: the next round finds it.
    if (!answer.saved || agreed()) return;
    if (old) side.adopt(old);
    agree({ value: first, version: answer.version });
  }

  async function receive(base: Agreement<T>): Promise<void> {
    const found = await ask(remote.read(uid, side.document));
    if (isStale(base)) return;
    const { value, version } = base;
    if ((found?.version ?? 0) === version && !base.missing) agree({ value, version });
    else await take(base, found);
  }

  async function send(base: Agreement<T>): Promise<void> {
    const sent = mine(base);
    agree({ ...base, sent });
    const answer = await ask(remote.write(uid, side.document, base.version, sent));
    if (isStale(base)) return;
    // Something may have changed here while it travelled. It still differs from what
    // was sent, so the next round sends it too.
    if (answer.saved) agree({ value: sent, version: answer.version });
    else await take({ ...base, sent }, answer.found);
  }

  /** The account moved on: redo here, on top of it, what was done here since. */
  async function take(base: Agreement<T>, found: RemoteDocument | null): Promise<void> {
    const theirs = found && side.read(found.value);
    if (!found || !theirs) {
      // Either the login was deleted on another device, and writing would bring back
      // data the person deleted, or only the document is gone.
      await ask(remote.checkLogin());
      agree({ value: base.value, version: found?.version ?? 0, missing: true });
      return;
    }
    // My own write arrived and only its answer was lost. Without this, a city removed
    // here since then would look like a city that the account has just added.
    const arrived = base.sent && same(base.sent, theirs);
    const hadBase = base.version > 0 || base.missing === true;
    if (arrived) side.join(theirs, theirs, true);
    else side.join(base.value, theirs, hadBase);
    // After `join`, never before: closing the tab in between must not make the
    // account's news look like something this person removed.
    agree({ value: theirs, version: found.version });
  }

  async function sync(pull: boolean): Promise<void> {
    let look = pull;
    for (let round = 0; round < ROUNDS; round++) {
      const base = agreed();
      if (!base) {
        look = false;
        await meet();
      } else if (look || base.sent) {
        look = false;
        await receive(base);
      } else if (isUnsent()) await send(base);
      else return;
    }
    throw new RemoteError('unknown');
  }

  return { sync, isUnsent };
}
