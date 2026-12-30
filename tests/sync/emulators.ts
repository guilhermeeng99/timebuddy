import { readFileSync } from 'node:fs';
import { asFields } from '../../src/storage/storage';

/** The `demo-` prefix makes Firebase refuse to reach any real project. */
export const PROJECT = 'demo-timebuddy';

function readAddress(name: 'auth' | 'firestore'): string {
  const text = readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8');
  const { host, port } = asFields(asFields(asFields(JSON.parse(text))?.emulators)?.[name]) ?? {};
  return `${host}:${port}`;
}

export const AUTH = readAddress('auth');
export const FIRESTORE = readAddress('firestore');

const DOCUMENTS = `http://${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
/** The emulators let this one through every rule, to prepare and to check. */
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

async function call(url: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(url, { ...init, headers: owner });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status} ${url}: ${await response.text()}`);
  return response.json();
}

type Plain = string | number | boolean | null | Plain[] | { [key: string]: Plain };

/** Firestore's REST API wants every value with the name of its type. */
function encode(value: Plain): object {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: encodeFields(value) } };
}

const encodeFields = (fields: { [key: string]: Plain }) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, encode(value)]));

/** Writes a document as the Flutter app would have left it. */
export const put = (path: string, fields: { [key: string]: Plain }) =>
  call(`${DOCUMENTS}/${path}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(fields) }),
  });

/** The document as the server keeps it, or null. */
export const get = async (path: string) =>
  asFields(asFields(await call(`${DOCUMENTS}/${path}`))?.fields);

/** The uids of everybody who has a login. */
export async function logins(): Promise<unknown[]> {
  const url = `http://${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`;
  const found = asFields(await call(url, { method: 'POST', body: '{}' }));
  const people = Array.isArray(found?.userInfo) ? found.userInfo : [];
  return people.map((person) => asFields(person)?.localId);
}
