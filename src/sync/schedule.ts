import type { Page } from './page';

/** Long enough to join a drag or a few quick taps into one write. */
const QUIET = 1_500;
/** How old the last look may be when the person comes back to the tab. */
const FRESH = 60_000;

export interface ScheduleOptions {
  /** Never rejects. Answers whether it worked. */
  sync: (pull: boolean) => Promise<boolean>;
  isUnsent: () => boolean;
  page: Page;
  /** Milliseconds from any starting point: only the difference matters. */
  now: () => number;
}

/**
 * Decides when to sync: a moment after a change, when the tab is hidden, shown again
 * or back online. There is no repeating timer: nobody pays for a board nobody sees.
 */
export function createSchedule({ sync, isUnsent, page, now }: ScheduleOptions) {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  let next: { pull: boolean } | null = null;
  let lastLook = Number.NEGATIVE_INFINITY;

  async function work(): Promise<void> {
    while (next) {
      const { pull } = next;
      next = null;
      const worked = await sync(pull);
      if (pull) lastLook = worked ? now() : Number.NEGATIVE_INFINITY;
    }
    // Together with the last look at `next`, so no request falls in between.
    running = null;
  }

  /** One at a time: a request made meanwhile runs right after. */
  function run(pull: boolean): Promise<void> {
    clearTimeout(quiet);
    next = { pull: pull || next?.pull === true };
    running ??= work();
    return running;
  }

  const sendChanges = () => (isUnsent() ? run(false) : Promise.resolve());

  const stops = [
    page.on('hidden', () => void sendChanges()),
    page.on('visible', () => {
      if (now() - lastLook > FRESH) void run(true);
    }),
    page.on('online', () => void run(true)),
  ];

  return {
    run,
    sendChanges,
    changed(): void {
      clearTimeout(quiet);
      quiet = setTimeout(() => void sendChanges(), QUIET);
    },
    /** Ends when what was already on its way has landed or failed. */
    stop(): Promise<void> {
      clearTimeout(quiet);
      next = null;
      for (const stop of stops) stop();
      return running ?? Promise.resolve();
    },
  };
}
