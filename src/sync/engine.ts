import {
  asFields,
  asList,
  asText,
  KEYS,
  type KeyValueStore,
  readJson,
  writeJson,
} from '../storage/storage';
import { type Remote, type RemoteDocument, RemoteError } from './remote';
import { type Side, same } from './sides';

/** A write whose answer never came: the account may or may not have it. */
interface Attempt<T> {
  id: string;
  value: T;
}

/** What this browser and the account last agreed on, for one document. */
interface Agreement<T> {
  /** Null when the account had nothing, and neither had this browser. */
  value: T | null;
  /** Zero while the account has no document. */
  version: number;
  /** Writes that started from this version. At most one of them can have landed. */
  sent: Attempt<T>[];
  /** The account has no copy of `value`, so it needs one even if nothing changed here. */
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
  /**
   * The person has just emptied the account. What is here stays here, and only goes up
   * again if they change it.
   */
  accountWasEmptied(): void;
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
  accountWasEmptied: () => {
    for (const engine of engines) engine.accountWasEmptied();
  },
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
    if (!saved || typeof saved.version !== 'number') return null;
    const value = side.read(saved.value);
    if (value === null && saved.value !== null) return null;
    const { version, missing } = saved;
    return { value, version, sent: readAttempts(saved.sent), ...(missing === true && { missing }) };
  }

  const readAttempts = (saved: unknown): Attempt<T>[] =>
    asList(saved).flatMap((item) => {
      const fields = asFields(item);
      const id = asText(fields?.id);
      const value = side.read(fields?.value);
      return id !== null && value !== null ? [{ id, value }] : [];
    });

  /**
   * Refuses while the browser does not save what is here, or the agreement itself. One
   * without the other, and on the next visit what one side has and the other lacks
   * would look removed by this person, or added.
   */
  function agree(agreement: Agreement<T>): void {
    const all = asFields(readJson(storage, KEYS.synced));
    const others = all?.uid === uid ? all : {};
    const next = { ...others, uid, [side.name]: agreement };
    const isKept = side.here().isKept && writeJson(storage, KEYS.synced, next);
    if (!isKept) throw new RemoteError('unknown');
  }

  /** The agreement as it is now, unless another tab reached a newer one meanwhile. */
  function stillAt(version: number): Agreement<T> | null {
    const base = agreed();
    return base?.version === version ? base : null;
  }

  /** Waits for the account, and stops if the person left in the meantime. */
  async function ask<Answer>(question: Promise<Answer>): Promise<Answer> {
    const answer = await question;
    if (!isCurrent()) throw new NobodyThere();
    return answer;
  }

  /** What to tell the account. Nobody touched it, so there is no news. */
  function mine(base: Agreement<T>): T | null {
    const { value, chosen } = side.here();
    return chosen ? value : base.value;
  }

  function isUnsent(): boolean {
    const base = agreed();
    if (!base) return side.here().chosen;
    const value = mine(base);
    if (value === null) return false;
    // A write that may still be on its way is only settled by a newer one.
    return base.missing === true || base.sent.length > 0 || !same(value, base.value);
  }

  /**
   * The first meeting of this browser and this account. What the account has wins:
   * its new document, or else the Flutter one. With neither they agree on nothing, and
   * what is here goes up, unless nobody touched it: another device may have something
   * to say.
   */
  async function meet(): Promise<void> {
    const found = await ask(remote.read(uid, side.document));
    // Another tab met the account first, and both share the same agreement.
    if (agreed()) return;
    const version = found?.version ?? 0;
    const theirs = found && side.read(found.value);
    if (theirs) {
      side.adopt(theirs);
      return agree({ value: theirs, version, sent: [] });
    }
    const old = side.importOld(await ask(remote.readOld(uid, side.name)));
    if (agreed()) return;
    if (!old) return agree({ value: null, version, sent: [] });
    side.adopt(old);
    agree({ value: old, version, sent: [], missing: true });
  }

  async function receive({ version }: Agreement<T>): Promise<void> {
    const found = await ask(remote.read(uid, side.document));
    const base = stillAt(version);
    if (base && (found?.version ?? 0) !== version) take(base, found);
  }

  async function send({ version }: Agreement<T>): Promise<void> {
    // With no document, either nobody wrote one yet or the login was deleted on another
    // device, and then writing would bring back data that the person deleted.
    if (version === 0) await ask(remote.checkLogin());
    const attempt = prepare(version);
    if (!attempt) return;
    const answer = await ask(remote.write(uid, side.document, { version, ...attempt }));
    const base = stillAt(version);
    if (!base) return;
    // Something may have changed here while it travelled. It still differs from what
    // was sent, so the next round sends it too.
    if (answer.saved) agree({ value: attempt.value, version: answer.version, sent: [] });
    else take(base, answer.found);
  }

  /** Writes down what is about to be sent, in case the answer never comes. */
  function prepare(version: number): Attempt<T> | null {
    const base = stillAt(version);
    const value = base && mine(base);
    if (!base || value === null) return null;
    const again = base.sent.find((attempt) => same(attempt.value, value));
    if (again) return again;
    const attempt = { id: crypto.randomUUID(), value };
    agree({ ...base, sent: [...base.sent, attempt] });
    return attempt;
  }

  /** The account moved on: redo here, on top of it, what was done here since. */
  function take(base: Agreement<T>, found: RemoteDocument | null): void {
    const theirs = found && side.read(found.value);
    if (!found || !theirs) {
      const { value } = base;
      const version = found?.version ?? 0;
      agree({ value, version, sent: [], ...(value !== null && { missing: true }) });
      return;
    }
    // My own write arrived and only its answer was lost. Without this, a city removed
    // here since then would look like a city that the account has just added.
    const landed = base.sent.find(({ id }) => found.writes.includes(id));
    side.join(landed ? landed.value : base.value, theirs);
    // After `join`, never before: closing the tab in between must not make the
    // account's news look like something this person removed.
    agree({ value: theirs, version: found.version, sent: [] });
  }

  async function sync(pull: boolean): Promise<void> {
    let look = pull;
    for (let round = 0; round < ROUNDS; round++) {
      const base = agreed();
      if (!base) await meet();
      else if (look) await receive(base);
      else if (isUnsent()) await send(base);
      else return;
      look = false;
    }
    throw new RemoteError('unknown');
  }

  function accountWasEmptied(): void {
    const { value, chosen } = side.here();
    try {
      agree({ value: chosen ? value : null, version: 0, sent: [] });
    } catch {
      // No room to remember it. The deletion is worth more, so it goes on.
    }
  }

  return { sync, isUnsent, accountWasEmptied };
}
