# TimeBuddy

World clock and time zone comparison for the web. See what time it is in every
city you care about, and find an hour that works for all of them.

**<https://guilhermeeng99.github.io/timebuddy/>**

> **This branch is a rewrite in progress.** The app online today is the Flutter
> one, on `main`. Here it is being replaced by a lighter one in React, for the web
> only. The plan, in Portuguese, is in
> [docs/rewrite/plano.md](docs/rewrite/plano.md); the stage it is at is in
> [CLAUDE.md](CLAUDE.md).

## Running it

Needs Node 24 or newer.

```bash
npm ci
npm run dev
```

The landing page opens at <http://localhost:5173/> and the app at
<http://localhost:5173/app/>.

Before a commit, `npm run verify` runs everything the CI runs: types, lint, rules
and browser tests. The first time, install the browser it uses:

```bash
npx playwright install chromium
```

## Where things are

- [CLAUDE.md](CLAUDE.md): conventions, layout and the rules for time zones.
- [docs/specs/](docs/specs/): what each feature must do.
- [docs/firebase_setup.md](docs/firebase_setup.md): the backend. It still covers
  the Flutter setup, and changes when accounts arrive in the new app.
