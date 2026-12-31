import { expect, type Page } from '@playwright/test';

/** What every test of the app starts from. */
export const line = (key: string, zoneId: string, label: string) => ({ key, zoneId, label });
export const SAO_PAULO = line('sao-paulo', 'America/Sao_Paulo', 'São Paulo');
export const LISBON = line('lisbon', 'Europe/Lisbon', 'Lisbon');
export const MUMBAI = line('mumbai', 'Asia/Kolkata', 'Mumbai');
export const TOKYO = line('tokyo', 'Asia/Tokyo', 'Tokyo');
export const LONDON = line('london', 'Europe/London', 'London');
export const NEW_YORK = line('new-york', 'America/New_York', 'New York');
export const SYDNEY = line('sydney', 'Australia/Sydney', 'Sydney');
export const NOWHERE = line('Mars/Olympus|Olympus', 'Mars/Olympus', 'Olympus');

/** Twenty more besides the home city: no room for another. */
export const FULL_BOARD = [
  SAO_PAULO,
  ...Array.from({ length: 20 }, (_, i) => line(`zone-${i}`, 'Asia/Tokyo', `Filial ${i}`)),
];

/** A Wednesday, 10:20 in São Paulo. */
const NOW = '2026-12-30T13:20:00Z';

interface Setup {
  cities?: (ReturnType<typeof line> & { nickname?: string })[];
  storage?: Record<string, string>;
  now?: string;
  hash?: string;
}

export async function openApp(
  page: Page,
  { cities, storage = {}, now = NOW, hash = '' }: Setup = {},
) {
  const [home = SAO_PAULO, ...others] = cities ?? [];
  const board = JSON.stringify({ version: 1, home, cities: others });
  const saved = cities ? { ...storage, 'timebuddy.board': board } : storage;
  await page.clock.install({ time: new Date(now) });
  await page.addInitScript((values) => {
    // Only the first time: reloading must find what the app itself saved.
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1');
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, saved);
  await page.goto(`app/${hash}`);
  await expect(page.locator('.board')).toBeVisible();
}

export const row = (page: Page, name: string) =>
  page.locator('.board-row').filter({ has: page.getByRole('button', { name }) });
export const clockOf = (page: Page, name: string) =>
  row(page, name).locator('.tabular-nums').first();
export const handle = (page: Page) => page.getByRole('slider');
export const box = (page: Page) => page.getByRole('combobox');

export async function ask(page: Page, text: string) {
  await box(page).fill(text);
  await box(page).press('Enter');
}

/** The id of what has the focus. Empty when it fell to the page itself. */
export const focused = (page: Page) => page.evaluate(() => document.activeElement?.id);
/** What a notice says, whatever is in it. */
export const notice = (page: Page) => page.getByRole('status').last();
