import { expect, it } from 'vitest';
import { isSamePerson } from './records';
import { nextDocument, type RemoteDocument } from './remote';

const document = (writes: string[], version = 7): RemoteDocument => ({ version, value: 1, writes });

it('keeps the last write of each browser, however many there were', () => {
  let found = document(['phone/a']);
  for (let i = 0; i < 100; i++) {
    found = nextDocument(found, { version: found.version, value: i, id: `desk/${i}` });
  }
  expect(found).toEqual({ version: 107, value: 99, writes: ['phone/a', 'desk/99'] });
});

it('forgets the browsers that wrote longest ago', () => {
  const found = document(Array.from({ length: 50 }, (_, i) => `${i}/a`));
  const { writes } = nextDocument(found, { version: 7, value: 1, id: 'new/a' });
  expect(writes).toHaveLength(50);
  expect(writes).not.toContain('0/a');
  expect(writes.at(-1)).toBe('new/a');
});

it('does not repeat the number of a document that was deleted', () => {
  const versions = Array.from(
    { length: 20 },
    () => nextDocument(null, { version: 0, value: 1, id: 'a/a' }).version,
  );
  expect(new Set(versions).size).toBe(20);
  expect(versions.every((version) => Number.isSafeInteger(version) && version > 0)).toBe(true);
});

it('knows a person by the id, or by the address when there is one', () => {
  const ana = { uid: 'a', email: 'ana@example.com' };
  expect(isSamePerson(ana, { uid: 'a', email: '' })).toBe(true);
  expect(isSamePerson(ana, { uid: 'b', email: 'ana@example.com' })).toBe(true);
  expect(isSamePerson(ana, { uid: 'b', email: 'bruno@example.com' })).toBe(false);
  // Two people without an address are still two people.
  expect(isSamePerson({ uid: 'a', email: '' }, { uid: 'b', email: '' })).toBe(false);
});
