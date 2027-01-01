/** The dots of the clock in icon.svg, from the one at noon around to the smallest, at midnight. */
const DOTS = [
  [32, 51, 6.5],
  [18.6, 45.4, 5.8],
  [45.4, 45.4, 5.8],
  [13, 32, 4.3],
  [51, 32, 4.3],
  [18.6, 18.6, 2.7],
  [45.4, 18.6, 2.7],
  [32, 13, 2],
] as const;

/** The mark of the app: a clock whose dots grow towards noon. */
export const Mark = () => (
  <svg viewBox="0 0 64 64" aria-hidden className="sky-mark">
    {DOTS.map(([x, y, r]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />
    ))}
    <path d="M32 32L41 21" />
  </svg>
);
