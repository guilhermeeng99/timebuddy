# TimeBuddy

World clock and time zone comparison for the web. See what time it is in every
city you care about, and find an hour that works for all of them.

**<https://guilhermeeng99.github.io/timebuddy/>**

- Type "3pm in Lisbon" and see that moment in every city.
- The day of every city is a row of bars. The taller an hour, the better it is to call, and
  green marks the ones that work for everyone.
- One button goes to the best hour of the day for all of them.
- Your own city leads the board, and the others go wherever you drag them.
- Time zone rules come from the IANA files and are checked every day.
- No account needed. With one, your cities follow you to other devices.

## Running it

Needs Node 24 or newer.

```bash
npm ci
npm run dev
```

The landing page opens at <http://localhost:5173/> and the app at
<http://localhost:5173/app/>.

Before a commit, `npm run verify` runs types, lint, rules and browser tests. The CI runs
the same and also the [account tests](docs/firebase_setup.md), which need the Firebase
emulators. The first time, install the browser it uses:

```bash
npx playwright install chromium
```

## Where things are

- [CLAUDE.md](CLAUDE.md): conventions, layout and the rules for time zones.
- [docs/specs/](docs/specs/): what each feature must do.
- [docs/firebase_setup.md](docs/firebase_setup.md): accounts, and how to test them.
- [docs/roadmap.md](docs/roadmap.md): what was done and what may come.
