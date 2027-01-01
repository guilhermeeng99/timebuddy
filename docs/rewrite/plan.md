# Plan: TimeBuddy for the web only

Written on 30 December 2026, before the new app existed, and finished the next day. It stays as a record of why each decision was taken: "today", here, is the Flutter app. What each part does now is in [docs/specs/](../specs/).

*31 December 2026: two decisions were reversed after the switch, and a dated note stands beside each place that mentions them. Portuguese was dropped, so everything is in English only: the screen, the box, the city names, the landing page and the documents, this one included, which was written in Portuguese. And the sentence at the top of the app was removed.*

*1 January 2027: the look in section 6 was replaced by another one, and section 6 says so.*

The Flutter app (Android and web) becomes a fast, light, lilac site, made in React. Android ends. The address, the accounts and the saved cities go on working. In this document, "board" is the list of cities a person saved.

## 1. What changes

| | Today | After |
|---|---|---|
| Technology | Flutter, drawn on a canvas | React 19 + TypeScript + Vite, real HTML |
| First download of the app, compressed | 3.4 MB of code, plus the icon fonts | 160 KB at most |
| Platforms | Android and web | web, on computers and on phones |
| Screens | separate grid, clocks and converter | a single screen that does all three |
| Look | indigo, 20 palettes | lilac and plum, light by default, with a dark theme |
| Time zones | table tied to the version of the package | our own table, checked every day |
| Account | Google + Firestore | the same, loaded only for whoever signs in |
| Cost | US$ 0 | US$ 0 |

### Why it is worth redoing

- **Weight.** To show a table of hours, the browser downloads Flutter's graphics engine.
- **Text that is not text.** The screen is a drawing: nobody can select it, search the page or read it well with a screen reader.
- **Wrong hours today.** The app uses the time zone rules of 2025. Morocco, Cuba and part of Canada changed in 2026, and nine cities appear one hour off: Casablanca, El Aaiún, Vancouver, Calgary, Edmonton, Yellowknife, Winnipeg, Inuvik and Havana. Vostok, in Antarctica, is wrong too, because of an old mistake in the catalog.
- **Publishing is stuck.** A test made to warn about that change is past its deadline. A push to `main` now fails before it publishes.

The wrong hours do not have to wait for the change of technology: stage 0 fixes eight of the nine cities in the current app. Havana and Vostok are left for the new one.

## 2. Technology

| Part | Choice | Reason |
|---|---|---|
| Interface | React 19.3 with the React Compiler | `breathbar` already uses React 19.3; the compiler is new here. With it, moving the cursor over a full grid, 20 cities by 48 hours, was as smooth as with the lightest options. Besides, moving the cursor does not draw the cells again, so that smoothness does not depend on the compiler alone |
| Build | Vite 8, two pages (site and app) in one build | 66 packages, against 295 with Astro, and no warning in `npm audit` |
| Language | TypeScript 7 | |
| Styles | Tailwind 4.3, colours in CSS variables | Already used in `site/` |
| State | zustand 5 | Small, and the rules stay out of the components |
| Components | native HTML, no library | A whole library would double the weight. The city search was going to use Base UI and ended up made by hand, with the same behaviour |
| Icons | Lucide, as SVG | Ends the problem of icon fonts with glyphs cut out |
| Texts | TypeScript dictionaries, pt-BR and en | A missing key becomes a compile error, as slang does today |
| Tests | Vitest and Playwright, with an accessibility check | The same as the portfolio |
| Formatting | Biome | The same as the portfolio |

*31 December 2026: the texts are in English only, in `src/text/`.*

**What came second.** Svelte 5 is some 50 KB lighter and would appear a little sooner on a slow connection. It loses for being one more ecosystem to look after.

**Why not Astro, which the portfolio uses.** Astro delivers finished pages, with almost no JavaScript, and so it serves a content site well. TimeBuddy is the opposite: a single screen in which everything moves. Inside Astro, that screen would still be made in React, and Astro would take care only of the landing page. The cost would be 295 packages instead of 66, and TypeScript stuck at version 6.

It becomes worthwhile if one day the plan includes many pages made to show up on Google, such as "what time is it in Lisbon". The product research does not recommend that now: the large sites already hold those searches. If that changes, the React screen goes whole into an Astro project.

Replacing React with something else in the future stays cheap, because time zones, board and sync are in plain TypeScript.

### Folders

```
index.html            landing site, JavaScript not required
app/index.html        the app
src/
  site/               styles and live grid of the landing site
  time/               table, resolver, hour bands, formats (the only place that knows time zones)
  cities/             catalog and search
  board/              saved cities: rules, storage, import from the old app
  preferences/        theme, language, 12h/24h, working hours
  sync/               account and Firestore, loaded on demand
  share/              link, copy as text, calendar
  ui/                 the screen
  i18n/               pt-BR.ts and en.ts
scripts/              generate the time zone table, generate the catalog
docs/specs/           the current specs, revised
```

*31 December 2026: `i18n/` became `text/`, with English only, and the language is no longer a preference.*

## 3. Time zones

This is the part with the highest risk, and the one that is already proven.

- **Our own table**, generated from the official files of IANA, the organisation that keeps the time zone rules. It goes from 10 years back to 20 years ahead and takes 5.3 KB for all 597 zone names.
- **The calculation fits in 56 lines** (the "resolver"): it takes a zone and an instant and returns the local time. Outside the period of the table it gives an error, and never guesses.
- **A daily job on GitHub** checks whether IANA released a new version, builds the table again, tests it and publishes. Even without news, it publishes once a week to renew the date of the check. If the IANA site is down, the last saved table stands.
- **Safety net.** The table keeps the day of the last check. After 30 days, the app compares the cities on the board with the browser and marks the ones that differ. The date can be seen in the settings. This matters because GitHub turns off scheduled jobs after 60 days without activity in the repository.
- **On the screen**, the zone abbreviation and the daylight saving badge go away. The difference, "+3h", stays, and "the clock changes in 12 days" is new. Touching the city shows its difference from UTC and the date of the next change.

**Why not use only the browser:** even up to date, Chrome spent 39 days of 2026 with some city wrong, and it does not say which version of the rules it has.

**What was already tested** (today these cases run in `src/time/`):

- 3,770 comparisons with answers generated by the suite of the current app: no difference. This test uses a longer table, which starts in 2010, because there are cases from 2011.
- From 2016 to 2046, the 597 names against Chrome 159 and 593 against the engine of Safari, which does not accept the other four: no difference. This test was made separately and is not in the folder.
- The Vostok mistake: the city is stored in `cities.json` with the zone of Urumqi and shows one hour too many. The new app fixes the catalog and the boards that already have that city.

### Rules that go on

The time rules of `CLAUDE.md` stay the same, with four adjustments:

- A day can have from 21 to 27 hours, or not exist at all, like 30 December 2011 in Samoa. The current code stops at 26 hours; that limit goes away.
- The aliases of a zone come from the IANA files, not from a list kept by hand.
- A city whose zone the table does not know is never erased: it stays in its place, marked, with the option of changing the zone.
- The browser may return the old name of a zone (`Asia/Calcutta`). Every name is checked against the table and saved as it came; spellings are only joined when comparing, through the alias pairs from IANA. The table's own grouping does not serve for that: in it, Berlin becomes Ceuta, and London and Lisbon become the same city.

## 4. Account and saved data

**Hosting:** it stays on GitHub Pages, at the same address. That way, whoever uses it without an account does not lose the board, and whoever signed in with Google should stay signed in, which can only be confirmed after the switch. If there is ever a domain of its own, the recommended hosting is Cloudflare, and the old address needs a page that carries the data along.

**Whoever uses it without an account** never downloads Firebase. The board opens at once, from the browser itself.

### The new app reads the old data, but does not touch it

It erases that data only when the person signs out or deletes the account. Other than that, it keeps everything in places of its own: new keys in the browser and two new documents in Firestore, beside the current ones. This solves three problems at once:

- **A Flutter app still open erases nothing of the new one.** Today it writes the whole document again without checking whether it changed. The same goes for an Android app that somebody still has installed.
- **It is possible to go back.** The old data stays as it was at the switch, and what was done in the new app is still stored for when it returns.
- **The Firestore rules do not change.** The current ones already let each person write any document of their own.

The price: after the switch, what somebody does in an old tab does not show up by itself in the new app.

### Import

The first time it opens, the new app reads what Flutter left in the browser and, for whoever has an account, the two old documents.

| Old key | Content |
|---|---|
| `flutter.timebuddy.board.v1` | board |
| `flutter.timebuddy.preferences.v1` | preferences |
| `flutter.timebuddy.guest.v1` | mark of somebody who uses it without an account; without it, the app looks for a Google session |
| `flutter.timebuddy.dirty.board`, `flutter.timebuddy.dirty.preferences` | marks of something waiting to be sent |
| `flutter.timebuddy.auth.webRedirect.v1` | mark of a Google sign-in left halfway |

The values need two `JSON.parse`. The rules:

- **The import stays for good.** Somebody may come back months later.
- **No city disappears in silence.** On signing in, the board of the account wins. If the browser has cities that the account does not, the app shows which ones and offers to add them. Today they are discarded without a warning.
- **Names are updated.** Each saved city is linked to the new catalog and appears in the person's language from then on: "London" becomes "Londres". With no match, the saved text stays. *31 December 2026: names are in English only, so "London" stays "London".*
- **On signing out**, the new and the old keys are erased by name, never with `localStorage.clear()`: the space is shared with other projects at the same address. For the same reason, every new key starts with `timebuddy.`; the portfolio, for example, already uses one called `theme`.

### Two devices changing the same board

Today the last write erases the other. In the new app, each document has a number that goes up with every write, and sending checks that number on the server. If it changed, the app reads the board from there and does again on top of it what the person did here: added, removed, moved. For the preferences, the last choice wins.

### Other defects of today that do not come along

- The "Delete account" button does nothing. The new one deletes the documents, new and old, and the login.
- Signing in by redirect fails in browsers that block third-party cookies. Only Google's window stays, with a clear message if it is blocked.

## 5. Product

### A single screen

Each line is a city, with its time standing out and the day beside it.

- **Touching nothing**, it is the world clock.
- **Choosing an hour on the grid**, it is the comparison.
- **Typing "3pm in Lisbon"**, it is the converter.

A "Back to now" button undoes the last two. Settings and account open in a panel on top.

The rules of the screen:

- **Your home city is always the first line**, even when it is not among the saved ones. It does not count towards the limit of 20.
- **Dragging scrolls the hours**, as you asked in August. To choose an hour, tap it, drag the handle of the cursor or use the arrows.
- **The chosen hour is precise to the minute.** "3pm in Mumbai" is 6:30 in São Paulo, and every line shows the exact time.
- **Typing a city that is not on the board** shows a temporary line, with the option to add it. Nothing is saved by itself.
- **The text box is a shortcut.** The buttons for the previous and the next day stay, and so does the browser's own date field. The "Today" button became "Back to now", and the hour is chosen on the board or by typing. The limit is still ten years to each side, with a message.
- **Whoever arrives for the first time** lands straight on the screen, with their own time and the search ready. The three-step introduction goes away, and the account only appears in the panel.

### At the switch

Everything the app does today, except the palettes, the introduction, the zone abbreviation, the daylight saving badge and the "Week starts on" setting, which changes nothing anywhere. The rest stays: up to 20 cities, home city, reordering, undoing a removal, half-hour zones, hours that repeat or do not exist, 12h/24h, working hours, seconds, pt-BR and English, use without an account and sync. *31 December 2026: pt-BR left too.*

And more:

1. **Names in Portuguese.** Today the search does not find "Londres". *31 December 2026: dropped. The catalog keeps English names, and as an alias the name that a place has in its own language, such as "Lisboa".*
2. **One box** that adds a city, converts a time and jumps to a date.
3. **Notice of a clock change** on the line of the city.
4. **Hour bands that do not depend on colour alone.**
5. **Keyboard:** `/` searches, arrows move the cursor, `Esc` on the cursor goes back to now.
6. **Yellow on the hours that work for everyone**, on the grid itself, with a sentence: "Everyone can talk from 10:00 to 12:00". They are the hours in which every city is at work or one hour away from it. This is not the planner coming back: it has no page, mode or button. *31 December 2026: the sentence at the top was removed. The yellow stays.*

It also fixes these: the grid does not turn the day at midnight, dates appear without the month, and there is no way to jump to a distant date.

### Right after the switch

1. **A link with the cities and the time.** It opens as a preview, with "Save to my board". It never erases the board of whoever receives it.
2. **Copy the times** as text, for WhatsApp and Slack.
3. **A nickname on the line:** "Ana, Lisbon".
4. **Google Calendar and an .ics file** from the chosen hour.

### Left for later

Installing it and using it offline, the time in the title of the tab, groups of cities. Offline use has to survive losing the stored files: until the end of 2027, the portfolio clears the ones of the whole address in browsers that still have its old version.

### Not going in

A planner page or mode (it already left twice), polls, stopwatches, thousands of automatic pages, ads, a required login.

## 6. Look

*1 January 2027: everything in this section was replaced. The owner did not like the lilac, the dots or how the screen was laid out, kept the movement, and chose the identity of [Bikee](https://www.behance.net/gallery/210577629/Bikee-Lapplication-des-entreprises-engages) as the reference. The brand is now sky blue, green is "works for everyone", and hours are bars that are taller the better they are. The icon of this section stayed, in the new colours. What counts is [docs/specs/design_system.md](../specs/design_system.md); the rest of this section is only the record of what was there on 31 December 2026.*

**Lilac `#CAB4F2` is the colour of the brand.** It fills large areas, such as the top and the icon. The text on it is always dark plum: white on lilac cannot be read.

The light theme is the default. The settings still offer light, dark and the system's. Whoever chose light or dark stays as they are. "System", though, may not have been a choice, because the current app writes that value by itself on the first use. So whoever is on "system" and never changed any setting moves to light; whoever has changed any setting goes on following the system.

| Use | Light | Dark |
|---|---|---|
| Brand | `#CAB4F2` | `#CAB4F2` |
| Background | `#F1EBFC` | `#140E20` |
| Surface | `#FFFFFF` | `#1E162E` |
| Text | `#24163F` | `#F2ECFC` |
| Secondary text | `#574874` | `#B7AACF` |
| Outline of a control | `#7E6C9E` | `#8A7AAB` |
| Action | `#5E3FB0` | `#CAB4F2` |
| Hours that work for everyone | `#FFD24A` | `#FFD75E` |
| Now | `#C8234A` | `#FF7088` |

Yellow and red have one use each, the ones in the table.

### The direction: Painel (panel)

Chosen on 30 December 2026. The hours are dots that grow inside working hours and shrink at night, like on a desk clock. The reference drawing is [`prototypes/visual.html`](prototypes/visual.html), which opens in the browser and still has the two directions that were not chosen, Claraboia (skylight) and Partidas (departures).

| Band | Shape | Light | Dark |
|---|---|---|---|
| Working hours | 38 px disc, with the hour | `#5E3FB0` | `#CAB4F2` |
| On the edge, one hour before or after | 28 px disc, with the hour | `#A78DE0` | `#7F69B4` |
| Off hours | 9 px solid dot | `#8F78C4` | `#7563A3` |
| Late night | 9 px empty ring | `#7E6C9E` | `#8A7AAB` |

- **Hidden numbers.** The small dots do not show the hour. It appears at the current hour, at the chosen hour and, on a computer, under the mouse. A screen reader reads the hour and the band of every one.
- **12 hours.** The ruler and the dots follow the format of the clock. With AM/PM, the ruler has the letters under each number and the dot only the number, from 1 to 12: inside it the letters would be 8 px. Until 31 December 2026 the dots always went from 0 to 23, and the board said "3:00 PM" at the top and "15" below.
- **Half an hour.** Each dot takes the whole hour of that city. In India, the whole line sits half a step to the side, and the disc still has two digits.
- **Yellow** only on the ruler of hours, at the top of the grid.
- **Typeface:** Hanken Grotesk, 36 KB, served by the site itself.
- **Shape:** rounded buttons and fields. On a computer the grid sits in a white card; on a phone, straight on the background.
- **Icon:** a lilac square with plum dots that grow around a red hand. There are two drawings: the full one and one with four dots, for 32 px or less.

The contrast of text is at least 4.5:1, and that of the small dots 3:1. The bands are told apart by size and fill, without depending on colour.

## 7. Stages

**All of them were done on 30 and 31 December 2026**, on `main`, with the old site up until the switch. What each one delivered is in the specs. Relative size: S, M, L.

### Stage 0. Fix the current app (S)

- On `main`, update the `timezone` package to version 0.11.2 and delete the test that is past its deadline, as the test itself says to.
- In the same commit, delete that risk from `docs/roadmap.md` and correct the version named in `docs/specs/timezone_engine.md`.
- Mark that commit with the tag `flutter-final`. It is the point of return, and has to be a commit that publishes.

I tested the new package in a copy: of the nine cities, only Havana is still wrong. Vostok is too, because its mistake is in the catalog. Of the 303 rule tests, only the three of that alarm fail.

**Done when** the published site shows the right time in Vancouver and Casablanca.

### Stage 1. Prepare (S)

- Rewrite `CLAUDE.md` first, so that the new code does not follow Flutter's rules.
- Delete Flutter and create the new project, with `site/` already inside.
- Replace the publishing workflow: types, formatting, tests, build and upload.

**Done when** the project builds the site and an empty app, with every check green.

### Stage 2. Time zones (M)

- Resolver, table generator with the alias pairs, hour bands and formats.
- Script of the daily job and comparison with the browser.
- Port the cases in `prototypes/`.

**Done when** the 3,770 comparisons pass on CI with the table that starts in 2010, the ten cities that are wrong today show the right time with the app's table and, with an old table and a zone changed on purpose, the city that differs is marked.

### Stage 3. Board and cities (M)

- Rules of the board, preferences and reading that tolerates broken data.
- Corrected catalog, search, names in Portuguese and a short fixed code per city, used in links.
- Import from the old app.

**Done when**, in the tests, data copied from the Flutter app becomes the new board with the same cities in the same order, and the search finds "Londres" and "London". The tests include a board with an unknown zone, one with Vostok and one whose home city is not saved.

*31 December 2026: the Portuguese names were removed from the catalog, and with them "Londres".*

### Stage 4. The screen (L)

- Grid, cursor, text box, city panel, settings, themes, computer and phone.
- Turning the day at midnight, jumping to a date, notice of a clock change, keyboard and screen reader.
- First visit and empty board.

**Done when** everything can be done without a mouse and everything without a keyboard, the hour of any small dot is found with one touch, a half-hour city appears in the right place, the first download is under 160 KB compressed, the accessibility check finds no serious problem and the cursor runs smoothly on a real Android and on an iPhone.

### Stage 5. Account and sync (L)

- Signing in with Google, sending and receiving the board, the first sign-in of somebody who used it without an account, and deleting the account.
- New documents in Firestore and import of the old ones.

**Done when** these cases pass:

- two browsers add different cities, one of them offline, and both cities appear in both;
- a city that exists only in the browser is offered to the account;
- writes to the old documents, like the ones of an open Flutter app, change nothing in the new one;
- "Delete account" deletes every document and the login.

### Stage 6. The switch (M)

- Landing site in the new look, the two drawings of the icon and the share image. The old one had three defects that did not come along: low contrast in some texts, a grid the keyboard could not reach and 8 px too many on 320 px screens.
- Redirect the old addresses (`#/clocks`, `#/converter`, `#/settings` and the others).
- README, specs and roadmap.
- **No rehearsal.** The idea was to publish first at `/timebuddy/next/`, beside the current app. On 30 December 2026 it was decided to do everything at once. In its place, the import is tested with data copied from the Flutter app, the old data stays untouched and the way back is the tag `flutter-final`.

**Done when**, at the final address, an old board opens right, an old bookmark works and the daily job ran and changed the date on the site. GitHub only runs scheduled jobs from `main`, so it cannot be tested before.

### Stage 7. Sharing (M)

- Link, copy as text, nickname on the line and calendar.

**Done when** a link opened on another computer shows the same cities and the same instant, without changing the board of whoever opened it.

The stages follow this order. Stage 7 comes last so that the switch is smaller.

## 8. What goes, what stays

| Goes | Stays |
|---|---|
| `lib/`, `test/`, `android/`, `web/` | `cities.json`, now in `src/cities/`, with Vostok to correct, and the texts in pt-BR and en, in `prototypes/flutter-texts/` |
| `pubspec.*`, `analysis_options.yaml`, `slang.yaml` | `firestore.rules`, `firebase.json` (without the Flutter part) |
| `scripts/check_glyphs.py` and the generators in Dart | `docs/specs/`, revised |
| `docs/android_release.md` | `site/src/live-grid.ts`, now in `src/site/`, as a starting point |
| 20 palettes | The Firebase project and the documents |

*31 December 2026: of those texts only the English ones are still there. The others are in the tag `flutter-final`.*

It is about 24 thousand lines of Dart. Some 4 thousand are pure rules, which become TypeScript almost one by one; almost half is interface, which does not translate: the screen is drawn again. The whole history stays in git.

## 9. Risks

| Risk | What to do |
|---|---|
| The daily job stops and nobody notices | After 30 days, the app marks the cities that differ from the browser. The date of the last check is in the settings |
| An open Flutter app erases new edits | The new app writes to documents of its own |
| Somebody loses the board at the switch | Import tested with data from the Flutter app, and the old data stays untouched |
| The Google session does not carry over to the new app | It worked in Chrome with simulated data. If it fails, the person signs in again and loses nothing |
| Safari or phones behave differently | Not yet tested on a device; it is a criterion of stage 4 |
| Somebody uses the Android app | There is no sign of it on the Play Store; confirm before turning it off |
| The switch goes wrong | Go back to the tag `flutter-final`. People see the board as it was at the switch; what they did in the new app comes back when it does |

## 10. What only you can do

- Confirm, before the switch, that nobody depends on the Android app.
- Sign in with the real Google account after the switch.
- After the switch, remove the Android app and its keys from the Firebase project.

## 11. Open

1. **Address:** the plan assumes the current one. A domain of its own has to be decided before stage 3, because the data saved in the browser does not follow the move. It would take a page at the old address to carry it over, and everybody would sign in to the account again.
2. **Name:** keep it or change it, by stage 6. Changing the name does not force a change of address.
3. **Two cities in the same time zone:** today the board refuses Rio if São Paulo is already there. The plan assumes it starts to accept it in stage 3. At first they are only two lines with the same time; with the nickname of stage 7, they become "Ana, São Paulo" and "Bruno, Rio".
