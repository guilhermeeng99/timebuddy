import { afterEach, describe, expect, it, vi } from 'vitest';
import { asText, KEYS, openStorage, readJson, writeJson } from './storage';

const refuse = () => {
  throw new DOMException('no', 'QuotaExceededError');
};

afterEach(() => vi.unstubAllGlobals());

describe("the browser's storage", () => {
  it('still shows what it holds when there is no room for more', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{"version":1}', setItem: refuse });
    const storage = openStorage();
    expect(readJson(storage, KEYS.board)).toEqual({ version: 1 });
    expect(writeJson(storage, KEYS.board, {})).toBe(false);
    expect(storage.isTemporary).toBeFalsy();
  });

  it('gives way to one that says it is temporary when it is blocked', () => {
    vi.stubGlobal('localStorage', { getItem: refuse });
    const storage = openStorage();
    expect(writeJson(storage, KEYS.board, { version: 1 })).toBe(true);
    expect(readJson(storage, KEYS.board)).toEqual({ version: 1 });
    expect(storage.isTemporary).toBe(true);
  });
});

it('repairs a text that was cut in the middle of an emoji', () => {
  expect(asText('Ana 🌎'.slice(0, 5))).toBe('Ana \uFFFD');
});
