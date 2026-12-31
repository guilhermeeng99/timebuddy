import {
  asFields,
  asList,
  asText,
  KEYS,
  type KeyValueStore,
  readJson,
  writeJson,
} from '../storage/storage';
import { newId, type Remote, type RemoteDocument, RemoteError } from './remote';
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
  missing?: true | undefined;
  /**
   * What was here when the person deleted the account and it stopped halfway. The account
   * may be empty by now, and this only goes up again if they change it.
   */
  emptied?: T | undefined;
}

export interface Visit {
  uid: string;
  remote: Remote;
  storage: KeyValueStore;
  /** False once the person signed out, here or in another tab. */
  isCurrent: () => boolean;
  /** Runs what changes this browser without the person having done anything. */
  quietly: (work: () => void) => void;
}

export interface Engine {
  /** With `pull`, it also asks for what other devices did. */
  sync(pull: boolean): Promise<void>;
  /** Whether something here is waiting to go up. */
  hasNews(): boolean;
  /** Whether it stays only here until the person changes it, after a deletion. */
  isHeldBack(): boolean;
  /** To be called before the person empties the account, in case it stops halfway. */
  holdBack(): void;
}

/** Thrown to abandon work for somebody who has left. Nothing is wrong. */
export class NobodyThere extends Error {}

/** Two devices in a dispute settle in two or three rounds. The rest is a safety net. */
const ROUNDS = 8;

/**
 * Each unanswered write holds a whole board, and they must not fill the browser. More
 * than these wait for a connection, and then the oldest makes room.
 */
const MOST_ATTEMPTS = 10;

/** Several engines as one. A document that fails does not stop the others. */
export const together = (...engines: Engine[]): Engine => ({
  async sync(pull) {
    const results = await Promise.allSettled(engines.map((engine) => engine.sync(pull)));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  },
  hasNews: () => engines.some((engine) => engine.hasNews()),
  isHeldBack: () => engines.some((engine) => engine.isHeldBack()),
  holdBack: () => {
    for (const engine of engines) engine.holdBack();
  },
});

/**
 * Keeps one document equal here and in the account. What changed here is whatever
 * differs from the last agreement, so there are no flags to lose and no clocks to
 * compare.
 */
export function createEngine<T>(visit: Visit, side: Side<T>): Engine {
  const { uid, remote, storage, isCurrent, quietly } = visit;

  /** Read from storage each time, because another tab may have synced meanwhile. */
  function agreed(): Agreement<T> | null {
    const all = asFields(readJson(storage, KEYS.synced));
    const saved = all?.uid === uid ? asFields(all[side.name]) : null;
    if (!saved || typeof saved.version !== 'number') return null;
    const value = side.read(saved.value);
    if (value === null && saved.value !== null) return null;
    const emptied = side.read(saved.emptied);
    return {
      value,
      version: saved.version,
      sent: readAttempts(saved.sent),
      ...(saved.missing === true && { missing: true }),
      ...(emptied !== null && { emptied }),
    };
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
    if (!isKept) throw new RemoteError('no-room');
  }

  /**
   * Takes the account's news and agrees on them, or does neither. News without the
   * agreement would look, on the next visit, like something this person did.
   */
  function agreeOn(agreement: Agreement<T>, takeNews: () => void): void {
    const before = side.here();
    if (!before.isKept) throw new RemoteError('no-room');
    quietly(() => {
      try {
        takeNews();
        agree(agreement);
      } catch (error) {
        side.restore(before);
        throw error;
      }
    });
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

  function hasNews(): boolean {
    const base = agreed();
    if (!base) return side.here().chosen;
    const value = mine(base);
    if (value === null || isHeld(base)) return false;
    // A write that may still be on its way is only settled by a newer one.
    return base.missing === true || base.sent.length > 0 || !same(value, base.value);
  }

  const isHeld = ({ emptied }: Agreement<T>) =>
    emptied !== undefined && same(side.here().value, emptied);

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
      return agreeOn({ value: theirs, version, sent: [] }, () => side.adopt(theirs));
    }
    const old = side.importOld(await ask(remote.readOld(uid, side.name)));
    if (agreed()) return;
    if (!old) return agree({ value: null, version, sent: [] });
    agreeOn({ value: old, version, sent: [], missing: true }, () => side.adopt(old));
  }

  async function receive({ version, emptied }: Agreement<T>): Promise<void> {
    const found = await ask(remote.read(uid, side.document));
    // The deletion that stopped here may have been finished on another device.
    if (!found && emptied) await ask(remote.checkLogin());
    const base = stillAt(version);
    if (!base) return;
    if ((found?.version ?? 0) !== version) take(base, found);
    // The deletion did not even begin.
    else if (found && base.emptied) agree({ ...base, emptied: undefined });
  }

  async function send(agreement: Agreement<T>): Promise<void> {
    const { version, sent } = agreement;
    // Offline it stops here. Online it learns whether one of them landed.
    if (sent.length >= MOST_ATTEMPTS) await receive(agreement);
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
    // Beaten by a write that did not land either: the next round tries again.
    else if ((answer.found?.version ?? 0) !== version) take(base, answer.found);
  }

  /** Writes down what is about to be sent, in case the answer never comes. */
  function prepare(version: number): Attempt<T> | null {
    const base = stillAt(version);
    const value = base && mine(base);
    if (!base || value === null) return null;
    const again = base.sent.find((attempt) => same(attempt.value, value));
    if (again) return again;
    const browser = asText(asFields(readJson(storage, KEYS.synced))?.browser) ?? newId();
    const attempt = { id: `${browser}/${newId()}`, value };
    agree({ ...base, sent: [...base.sent, attempt].slice(-MOST_ATTEMPTS) });
    return attempt;
  }

  /** The account moved on: redo here, on top of it, what was done here since. */
  function take(base: Agreement<T>, found: RemoteDocument | null): void {
    const { emptied } = base;
    // After a deletion there is nothing in common any more, and nobody removed anything.
    const value = emptied === undefined ? base.value : null;
    const theirs = found && side.read(found.value);
    if (!found || !theirs) {
      const missing = value === null ? undefined : true;
      agree({ value, version: found?.version ?? 0, sent: [], missing, emptied });
      return;
    }
    // My own write arrived and only its answer was lost. Without this, a city removed
    // here since then would look like a city that the account has just added.
    const landed = base.sent.find(({ id }) => found.writes.includes(id));
    agreeOn({ value: theirs, version: found.version, sent: [] }, () =>
      side.join(landed ? landed.value : value, theirs),
    );
  }

  async function sync(pull: boolean): Promise<void> {
    let look = pull;
    for (let round = 0; round < ROUNDS; round++) {
      const base = agreed();
      if (!base) await meet();
      else if (look) await receive(base);
      else if (hasNews()) await send(base);
      else return;
      look = false;
    }
    throw new RemoteError('unknown');
  }

  function holdBack(): void {
    const { value, chosen } = side.here();
    if (!chosen) return;
    try {
      agree({ ...(agreed() ?? { value: null, version: 0, sent: [] }), emptied: value });
    } catch {
      // No room to remember it. The deletion is worth more, so it goes on.
    }
  }

  const isHeldBack = (): boolean => {
    const base = agreed();
    return base !== null && isHeld(base);
  };

  return { sync, hasNews, isHeldBack, holdBack };
}
