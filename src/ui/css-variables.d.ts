import 'react';

/** React's types know every CSS property but the ones a page names itself. */
declare module 'react' {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
