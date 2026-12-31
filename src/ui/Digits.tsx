import { useLayoutEffect, useRef } from 'react';
import { play } from './motion';

/**
 * A time whose digits roll in as they change. Apart from each other, a screen reader would
 * spell them, so it gets the time in one piece.
 */
export function Digits({ time }: { time: string }) {
  return (
    <>
      <span className="sr-only">{time}</span>
      <span aria-hidden className="tabular-nums">
        {[...time].map((digit, place) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the place is what a digit is, and a new one there has to be a new element
          <Digit key={`${place}${digit}`}>{digit}</Digit>
        ))}
      </span>
    </>
  );
}

function Digit({ children }: { children: string }) {
  const digit = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!digit.current) return;
    play(digit.current, [{ opacity: 0, translate: '0 0.42em' }, {}], { duration: 380 });
  }, []);
  return (
    <span ref={digit} className="inline-block">
      {children}
    </span>
  );
}
