import { ArrowRight, Send } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { text } from '../text/app';
import { isReachable } from '../time/band';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { Button } from './controls';
import { afresh } from './heard';
import { play } from './motion';
import { useGridName, useGridZone, useNow, usePreferences, useServices } from './services';
import { type Talk as TalkState, useTalk } from './use-talk';

type Best = NonNullable<TalkState['best']>;

/** How many can talk, and the way to the hour when the most of them can. */
export function Talk() {
  const talk = useTalk();
  const { bands, ready } = talk;
  const isAll = ready === bands.length;
  const card = useCheer(isAll);
  // One city always agrees with itself, which is no news.
  if (bands.length < 2) return null;
  return (
    <section ref={card} aria-label={text.talk.label} className={`talk ${isAll ? 'talk-all' : ''}`}>
      <p className="talk-count">
        {isAll ? (
          <span className="font-display">
            {bands.length === 2 ? text.talk.both : text.talk.all}
          </span>
        ) : (
          <>
            <b className="font-display">{ready}</b> {text.talk.some(bands.length)}
          </>
        )}
      </p>
      <div aria-hidden className="talk-bar">
        {bands.map((band, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: each place is a line of the board, whatever city is on it
          <i key={i} className={isReachable(band) ? 'is-ready' : ''} />
        ))}
      </div>
      <TalkButton talk={talk} />
    </section>
  );
}

function TalkButton({ talk: { best, bands, isBest } }: { talk: TalkState }) {
  const { view } = useServices();
  const go = useGoToBest();
  const showTime = useShowTime();
  if (isBest || !best) {
    return (
      <Button
        look="solid"
        className="talk-go talk-send"
        // The second click of a double one was still for the button that was here before.
        onClick={({ detail }) => detail > 1 || view.setState({ panel: { kind: 'share' } })}
      >
        {text.talk.send}
        <Send size={18} aria-hidden />
      </Button>
    );
  }
  return (
    <Button look="solid" className="talk-go press-right" onClick={() => go(best, bands.length)}>
      <span>{nameOf(best, bands.length)}</span>{' '}
      <span className="talk-when">
        {showTime(best)}
        <ArrowRight size={18} aria-hidden />
      </span>
    </Button>
  );
}

function nameOf({ count }: Best, total: number): string {
  if (count === total) return text.talk.best;
  return count > 1 ? text.talk.bestFor(count, total) : text.talk.kindest;
}

/** The best began before this minute, and goes on. */
const isNow = ({ from, until }: Best, now: number) => from <= now && now < until;

/** "11:00 AM", "tomorrow, 9:00 AM", or "now". */
function useShowTime(): (best: Best) => string {
  const now = useNow();
  const gridZone = useGridZone();
  const { clock } = usePreferences();
  return (best) => {
    if (isNow(best, now)) return text.board.now;
    const time = formatClock(zones.localAt(gridZone, best.from), clock);
    return best.isTomorrow ? text.talk.atTomorrow(time) : time;
  };
}

function useGoToBest() {
  const { moment, view } = useServices();
  const now = useNow();
  const gridZone = useGridZone();
  const gridName = useGridName();
  const { clock } = usePreferences();
  return (best: Best, total: number) => {
    const at = isNow(best, now) ? null : best.from;
    moment.choose(at);
    // The button under the finger says something else by now, and nobody reads that aloud.
    const time = formatClock(zones.localAt(gridZone, at ?? now), clock);
    const said = text.talk.chosen(time, gridName, best.count, total);
    view.setState(({ heard }) => ({ heard: afresh(said, heard) }));
  };
}

/** The card jumps for joy as the last one of them wakes up. */
function useCheer(isAll: boolean) {
  const card = useRef<HTMLElement>(null);
  const before = useRef(isAll);
  useEffect(() => {
    if (isAll && !before.current && card.current) {
      play(card.current, [{}, { scale: 1.035, rotate: '-0.8deg', offset: 0.3 }, {}]);
    }
    before.current = isAll;
  }, [isAll]);
  return card;
}
