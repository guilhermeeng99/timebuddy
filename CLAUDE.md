# TimeBuddy: Project Conventions

World clock and time zone comparison for the web, on desktop and on phones.
React and TypeScript, served as static files from GitHub Pages.

Every push to `main` publishes, so what is on `main` is what people use.

It replaced a Flutter app on 31 December 2026. That one is the tag `flutter-final`:
it is where to look for old behaviour, and the way back if the site ever has to
return to it.

```bash
git show flutter-final:lib/core/time/hour_band.dart
```

### What to believe when two sources disagree

1. [docs/specs/](docs/specs/): what each feature does. A change of behaviour changes
   its spec in the same commit.
2. [docs/rewrite/plan.md](docs/rewrite/plan.md): why things are the way they are. It is
   a record of the decisions, not a list of work.

---

## Layout

```
index.html            landing page, readable without JavaScript
app/index.html        the app
public/               files copied as they are: icons, share image, and the page that
                      sends the old address /pt/ to the landing page
src/
  site/               landing page: its HTML, styles and the live board
  time/               the only folder that knows about time zones
  cities/             city catalog and search
  board/              saved cities: rules, storage, import from the Flutter app
  preferences/        theme, 12h/24h, working hours
  storage/            the browser's storage: key names and safe reading
  ask/                reads what is typed in the box: "3pm in Lisbon"
  sync/               account and Firestore, loaded on demand
  share/              link, copy as text, calendar
  ui/                 the screen, and the design tokens in tokens.css
  text/               every sentence people read: app.ts, panels.ts for what loads
                      after the board, and site.ts for the landing page
scripts/              builds the zone table from the IANA files
tests/e2e/            Playwright, against the built site
tests/sync/           two browsers and one account, against the Firebase emulators
docs/specs/           one contract per feature
```

### Dependencies between folders

* **Only `src/ui/` may import React.** Every other folder is plain TypeScript, so the
  interface can be replaced without touching a rule. They never import from `src/ui/`
  either, and a store in them comes from `zustand/vanilla`: plain `zustand` brings
  React along. Biome fails the build on all three.
* **Only `src/sync/` may import Firebase**, and only through a dynamic
  `import()`: someone without an account never downloads it.
* **Only `src/time/` may do time zone maths.** Everything else asks it and shows
  the answer. Zone logic spread across components is how an app ends up an hour
  wrong twice a year.

---

## Stack

| Aspect | Choice |
| ------ | ------ |
| Interface | React 19 with the React Compiler |
| Build | Vite 8, two pages (landing and app) in one build |
| Language | TypeScript 7, strict |
| Styles | Tailwind 4, colours as CSS variables |
| Fonts | Dela Gothic One for clocks and titles, Figtree for the rest, served by the site itself |
| Tests | Vitest for rules, Playwright with axe for screens |
| Lint and format | Biome |
| Packages | npm; `package-lock.json` is committed |
| Hosting | GitHub Pages |

Also zustand for the stores, Lucide for the icons and Firebase for accounts.

* **Native HTML first.** `<dialog>`, `<input type="date">`, `popover` and
  `<details>` before a component library. A whole one would double the
  weight of the app.
* **Do not hand-memoise.** The compiler does it. Even so, moving the hour must
  not draw the bars again: the clock (`time/clock.ts`) and the chosen moment
  (`ui/moment.ts`) live outside the components that draw them, and movement plays over the
  bars without changing them. A browser test watches for it.
* **Budget: 160 KB compressed** for the first load of the app, fonts included. A
  browser test measures it. What the board does not need loads after it, through
  `ui/panels.ts`, `ui/reorder.ts`, `ask/answer.ts` and `src/sync/`.
* A new dependency needs a reason that native HTML or thirty lines cannot meet.

---

## Time rules

The highest-risk area of the project. Each rule exists because the naive version
silently shows a wrong hour to somebody, some month of the year. Code comments
cite them by number, so do not renumber them.

1. **Store and pass instants as UTC.** Convert to a zone only to display, or
   inside `src/time/`.
2. **Never store or cache an offset.** It belongs to `(zone, instant)`, not to a
   zone. São Paulo is `-03:00` today and may not be for a meeting three months
   away. Resolve it for the instant in question.
3. **Never add hours to a local time.** 24 hours across a clock change is not the
   same time tomorrow. Build the target from its calendar fields and resolve it.
4. **Never read the wall clock outside `src/time/`.** No `Date.now()` and no bare
   `new Date()` in rules or components: the current instant is passed in, so a
   test can choose it.
5. **A zone id that does not resolve is kept and flagged**, never dropped and
   never replaced by another zone. The person is offered the choice of a new one.
   A plausible clock that belongs to somewhere else is the worst answer possible.
6. **Offsets are not whole hours.** India is `+05:30`, Nepal `+05:45`, Chatham
   `+12:45`. A layout that assumes whole-hour columns is wrong.
7. **A day is not always 24 hours.** It can have 21 to 27, or not exist at all,
   like 30 December 2011 in Samoa. Ask for the hours of the day; never count to
   24.
8. **Zone rules come from our own table, never from `Intl`.** Even up to date,
   Chrome spent 39 days of 2026 with some city wrong, and it does not say which
   version of the rules it has. The table is generated from the IANA files and
   refuses instants outside its range instead of guessing. The browser is used
   only to name the visitor's zone and, when the table is older than 30 days, to
   cross-check it.
9. **Save a zone id as it came, once the table knows it.** Browsers still return
   old names (`Asia/Calcutta`), so resolve spellings only when comparing, and only
   through the link pairs in the IANA files, never a list kept by hand. Never save
   or compare by the table's own grouping: it joins
   zones that merely behave alike, which turns Berlin into Ceuta and makes London
   and Lisbon one city, and the groups change with every release.

Name the time you mean: `utcInstant`, `localHour`, `zoneId`. A bare `time` or
`date` is a bug waiting to happen here.

---

## Saved data

People already have boards saved by the Flutter app, in the browser and in
Firestore. Losing one silently is the failure this section prevents.

* **The old data is read, never written, and deleted only when the person signs
  out or deletes the account.** Then it goes together with the new keys, or the
  import would bring the previous person's board back. Browser keys start with
  `flutter.timebuddy.`; the Firestore documents are `users/{uid}/settings/board`
  and `users/{uid}/settings/preferences`. A Flutter tab left open rewrites them
  whole, so anything new stored there can vanish.
* **Every new browser key starts with `timebuddy.`** The address is shared with
  the owner's other projects: the portfolio already uses a key named `theme`.
* **Never call `localStorage.clear()`.** Remove keys by name.
* **The import stays for good.** Someone may come back a year from now.
* **Read stored data defensively.** One bad field costs that field, not the
  board. Never cast parsed JSON with `as`.
* **No city disappears in silence.** When two boards meet, say what is different
  and offer to keep it.

---

## Interface

* **The direction is Tall hours**: the better an hour is to call, the taller its bar. No faces,
  no sun and no drawings that only decorate: the owner did not want them. Colours, sizes and behaviour are in
  [design_system.md](docs/specs/design_system.md). Section 6 of the plan is the look before it.
* **Light is the default** and is designed first. Dark is a choice, set through
  `data-theme="dark"` on `<html>`.
* **Sky blue `#A2D8FF` is the brand**, with petrol ink `#002535` on it: white on it cannot be
  read. It fills large areas, with a little grain.
* **Colours come from the tokens** in `src/ui/tokens.css`, never as a hex value in
  a component. Green means only "works for everyone" and apricot only "now", which is also
  the hand of the mark.
* **A band is never told by colour alone.** Height and fill carry it too.
* Text contrast is at least 4.5:1, in both themes. A bar or mark without text
  reaches 3:1; a filled shape that carries text is measured by that text.
  `src/ui/theme.test.ts` measures the pairs; add the pair when you add a token.
* Everything works by keyboard and by touch, and nothing scrolls sideways at 320 px: all of
  the day is always in sight.
* **Everything a person touches answers**, and nothing makes them wait for it. The rules are
  in "Motion" of [design_system.md](docs/specs/design_system.md); the code goes through
  `src/ui/motion.ts`, or a class of `motion.css`. A new control has its press, its arrival
  and its leaving from the start.
* Honour `prefers-reduced-motion`. `play()` already does.

### Text

* Every visible string lives in `src/text/`, in English, the only language there is.
  Components import the object: nothing is chosen at run time.
* City names come from the catalog, never from the zone id. `America/Sao_Paulo`
  is an identifier; "São Paulo" is a name.
* Short, plain sentences. Say what happened and what the person can do.

---

## Code style

* Functions of 5 to 25 lines, files under about 400. One responsibility each. Two may be
  longer: a component that is mostly markup, and a `create…` whose functions share state.
* Names say what the thing is and can be searched for. Avoid `data`, `manager`,
  `handler`, `utils`.
* Early returns over nesting, two levels at most.
* No `any`, no non-null `!` without a reason beside it, no `// biome-ignore`
  without a reason on the same line.
* Everything is in English: code, comments, documents, commit messages and what people
  read on the screen.

### Comments

* Explain **why**, not what. Keep the ones that record a decision.
* An exported function outside `src/ui/` says what it is for, with an example
  when the call is not obvious.

---

## Commands

```bash
npm ci               # install exactly what the lockfile says
npm run dev          # http://localhost:5173/ is the landing page, /app/ the app
npm run typecheck
npm run lint         # Biome, check only
npm run format       # Biome, writes the fixes
npm test             # rules, with Vitest
npm run e2e          # builds, then opens it in a real browser
npm run verify       # types, lint, rules and browser tests, in that order
npm run e2e:sync     # accounts, on the Firebase emulators; CI runs it too
```

Node 24 or newer. The first `npm run e2e` on a machine needs
`npx playwright install chromium`.

## After every change

1. `npm run verify` passes, with no warning left behind.
2. The spec in `docs/specs/` matches the new behaviour.
3. A screen that changed was looked at in the browser, light and dark, wide and
   narrow.

---

## Specs and tests

A feature has its rules written in `docs/specs/<feature>.md` before the code. The
tests follow the spec, and the code follows the tests.

* Rules are tested beside the file they cover: `band.ts` and `band.test.ts`.
* Every bug fix comes with a test that fails without it.
* Every time rule has at least one test on a **real** clock change, past or
  scheduled, never on an invented zone.
* No test reads the real clock, the network or another test's leftovers.
* Playwright covers what only a browser can answer: that a page opens, works by
  keyboard, has no serious accessibility problem and does not overflow.

---

## Publishing

`.github/workflows/deploy-pages.yml` runs every check on pushes to `main` and on pull
requests. A push to `main` that passes **publishes**, and it replaces the whole
site.

The site lives at `/timebuddy/`, not at the root of the domain. The build uses
relative addresses, so it works wherever it is served from: link to pages with `./app/`, never with `/app/`.

Bookmarks from before the landing page look like `/timebuddy/#/settings`. The
landing page forwards any hash starting with `#/` to the app, so its own anchors
never use that slash.

## Firebase

The project `timebuddy-app-2026` stays, with Google as the only way in.
`firestore.rules` lets each person read and write only what is under their own
`users/{uid}`, by document id, with no queries. That already covers the new
documents, next to the old ones, so the rules are the same as in the Flutter days.
