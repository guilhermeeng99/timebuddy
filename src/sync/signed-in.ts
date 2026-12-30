/**
 * What only somebody with an account needs: Firebase and the sync engine. One file, so
 * it is one download, and only ever through `import()`.
 */
export { createRemote } from './firebase';
export { openSession } from './session';
