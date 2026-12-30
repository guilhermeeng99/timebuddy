# TimeBuddy: Project Conventions

World clock and time zone comparison for the web, on desktop and on phones.
React and TypeScript, served as static files from GitHub Pages.

The project is being rewritten from Flutter, on `main`. **Until the new app is
complete, commit but do not push**: every push to `main` replaces the site online,
which is still the Flutter app, built from the tag `flutter-final`.

---

## Where the rewrite stands

| Stage | What it brings | State |
| ----- | -------------- | ----- |
| 0 | On `main`: newer zone rules in the Flutter app, then the tag `flutter-final` | done |
| 1 | Project, landing page moved in, empty app, checks | done |
| 2 | `src/time/`: zone table, resolver, hour bands, formats | done |
| 3 | `src/cities/`, `src/board/`, `src/preferences/`, import of old data | next |
| 4 | `src/ui/`: the screen | |
| 5 | `src/sync/`: account and Firestore | |
| 6 | Landing page in Painel, icons, old bookmarks, then the switch | |
| 7 | `src/share/`: link, copy as text, calendar | |

Update this table in the commit that finishes a stage.

### What to believe when two sources disagree

1. [docs/rewrite/plano.md](docs/rewrite/plano.md): what is being built and why.
   Each stage has a "Pronto quando" line, and that line is the definition of done.
2. [docs/specs/](docs/specs/): the business rules. They were written for the
   Flutter app, so read them for the **rules** and ignore the Dart contracts,
   cubits and widget names. The stage that touches a rule updates its spec.
3. The Flutter code, for behaviour neither document settles:

   ```bash
   git show flutter-final:lib/core/time/hour_band.dart
   git grep -n "clamped" flutter-final -- lib test
   ```

`docs/roadmap.md` and `docs/firebase_setup.md` still describe the Flutter app.
Stage 6 rewrites the first and stage 5 the second.

---

## Layout

```
index.html            landing page, readable without JavaScript
app/index.html        the app
public/               files copied as they are (icons, share image)
src/
  site/               landing page: styles and the live grid
  time/               the only folder that knows about time zones
  cities/             city catalog and search
  board/              saved cities: rules, storage, import from the Flutter app
  preferences/        theme, language, 12h/24h, working hours
  storage/            the browser's storage: key names and safe reading
  ask/                reads what is typed in the box: "3pm in Lisbon"
  sync/               account and Firestore, loaded on demand
  share/              link, copy as text, calendar
  ui/                 the screen, and the design tokens in tokens.css
  i18n/               en.ts and pt-BR.ts
scripts/              builds the zone table from the IANA files
tests/e2e/            Playwright, against the built site
docs/specs/           one contract per feature
```

A folder appears when its stage starts. Do not create it empty.

`index.html` and `src/site/` came over unchanged from the Flutter days. Until
stage 6 redraws them they are exempt from the time, colour, font and text rules
below, so do not copy from them.

### Dependencies between folders

* **Only `src/ui/` may import React.** Every other folder is plain TypeScript, so the interface can be replaced
  without touching a rule. They never import from `src/ui/` either, and a store in
  them comes from `zustand/vanilla`: plain `zustand` brings React along. Biome
  fails the build on all three.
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
| Font | Hanken Grotesk, served by the site itself |
| Tests | Vitest for rules, Playwright with axe for screens |
| Lint and format | Biome |
| Packages | npm; `package-lock.json` is committed |
| Hosting | GitHub Pages |

Decided, and added only when their stage needs them: zustand (3), Lucide icons
and Base UI for the city search only (4), Firebase (5).

* **Native HTML first.** `<dialog>`, `<input type="date">`, `popover` and
  `<details>` before a component library. The whole Base UI would double the
  weight of the app.
* **Do not hand-memoise.** The compiler does it. Even so, moving the cursor must
  not re-render the hour cells: keep cursor and clock state out of the component
  that draws them, so smoothness does not depend on the compiler alone.
* **Budget: 160 KB compressed** for the first load of the app, fonts included.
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

* **The direction is Painel**: hours are dots that swell inside working hours.
  Colours, sizes and behaviour are in section 6 of the plan, and the reference
  drawing is [docs/rewrite/prototipos/visual.html](docs/rewrite/prototipos/visual.html).
* **Light is the default** and is designed first. Dark is a choice, set through
  `data-theme="dark"` on `<html>`.
* **Lilac `#CAB4F2` is the brand, never green.** It fills large areas and always
  carries dark plum text: white on it cannot be read.
* **Colours come from the tokens** in `src/ui/tokens.css`, never as a hex value in
  a component. Yellow means only "works for everyone" and red only "now".
* **A band is never told by colour alone.** Size and fill carry it too.
* Text contrast is at least 4.5:1, in both themes. A dot or mark without text
  reaches 3:1; a filled shape that carries text is measured by that text.
  `src/ui/theme.test.ts` measures the pairs; add the pair when you add a token.
* Everything works by keyboard and by touch, and nothing scrolls sideways at
  320 px except the hours themselves.
* Honour `prefers-reduced-motion`.

### Text

* Every visible string lives in `src/i18n/`, in both languages. `en.ts` defines
  the shape, so a key missing from `pt-BR.ts` does not compile.
* City names come from the catalog, never from the zone id. `America/Sao_Paulo`
  is an identifier; "São Paulo" is a name.
* Short, plain sentences. Say what happened and what the person can do.

---

## Code style

* Functions of 5 to 25 lines, files under about 400. One responsibility each.
* Names say what the thing is and can be searched for. Avoid `data`, `manager`,
  `handler`, `utils`.
* Early returns over nesting, two levels at most.
* No `any`, no non-null `!` without a reason beside it, no `// biome-ignore`
  without a reason on the same line.
* Code, comments, specs and commit messages are in English. `docs/rewrite/` is in
  Portuguese.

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
npm run verify       # everything above, in order; what CI runs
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
documents, so the rewrite does not change the rules.
