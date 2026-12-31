# Firebase

The app uses the project `timebuddy-app-2026` for two things: signing in with Google
and keeping two small documents per person. What they mean is in
[specs/sync.md](specs/sync.md). The site itself is on GitHub Pages, so `firebase.json`
has no `hosting` block and should not get one: two copies of the site would disagree.

| File | What it is |
|---|---|
| `src/sync/firebase.ts` | The only code that talks to Firebase, with the project's public settings |
| `firestore.rules` | Who may read and write what: each person, only what is theirs |
| `firestore.indexes.json` | Empty, and it stays so: the app reads by id and never queries |
| `firebase.json` | Where the rules are, and the ports of the emulators |

The web API key in the code is public by design. It names the project and opens
nothing: the rules protect the data.

## What the owner sets in the console

* **Authentication, Sign-in method:** Google only.
* **Authentication, Settings, Authorised domains:** `guilhermeeng99.github.io`, without
  `https://` and without a path. `localhost` is there from the start, so a missing
  domain only fails on the published site, as "unauthorized".
* **Firestore:** the rules in force are the ones in the console, not the ones in the
  repository. After changing `firestore.rules`:

  ```bash
  firebase deploy --only firestore:rules
  ```

To use a project of your own, change `.firebaserc` and the settings at the top of
`src/sync/firebase.ts`.

## Testing against the emulators

They need Java, the Firebase CLI (`npm install -g firebase-tools`) and Chromium
(`npx playwright install chromium`). The first run downloads the Firestore emulator,
about 137 MB, into `~/.cache/firebase`.

```bash
npm run e2e:sync
```

It should take less than a minute, and covers signing in through the window, two devices
writing at once, the Flutter documents, the rules, and deleting the account. The
window needs the internet, because Firebase loads a script of Google's for it. GitHub
runs it on every push to `main` and every pull request, and nothing is published when it
fails.

**Never leave `--project demo-timebuddy` out of that script.** The `demo-` prefix makes
the emulators refuse to reach a real project.

The tests point the app at the emulators with `VITE_FIREBASE_EMULATORS`, written as
`project,auth host:port,firestore host:port`. A build without that variable, which is
every published one, does not contain the code that reads it.

## When something fails

| What you see | Look at |
|---|---|
| Signing in works on localhost and says "unauthorized" on the site | Authorised domains |
| Sync says it failed for everybody | The rules in the console |
| "Unauthorized" for one person | Their login is disabled in Authentication |
