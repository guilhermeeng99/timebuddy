# Account and sync

The same board and settings in every browser where a person signs in with Google.
Nothing more: no public profile, no list of allowed people, no other kind of login.
Code: `src/sync/`. The project behind it is in
[firebase_setup.md](../firebase_setup.md).

## The account

1. **Signing in is optional.** The whole app works without it, and somebody without
   an account never downloads Firebase.
2. **The app looks for a login only where there may be one**: `timebuddy.account` says
   somebody is signed in, or nobody ever looked and the Flutter app may have left a
   session. The answer is written down, so a guest is looked for at most once.
3. **Only Google's window, never the redirect**, which loses the login in browsers
   that keep sites apart. The window has to open right in the click, so opening the
   settings already brings Firebase (`prepare`).
4. **A closed window is not a failure.** Every action leaves a code in `problem` and
   none of them rejects. The screen has the words.
5. **A login that ends by itself keeps the board**: it was revoked, or the account was
   deleted on another device. The same person can sign in again and go on. If somebody
   else signs in, the browser is erased first.
6. **All tabs follow** when one of them signs in or out, even if they were asleep.

## What is saved

| Where | What |
|---|---|
| `users/{uid}/settings/board-web` | `{ version, value, updatedAt }`, with the board |
| `users/{uid}/settings/preferences-web` | The same, with the settings |
| `users/{uid}`, `settings/board`, `settings/preferences` | The Flutter app's. Never written, and removed only with the account. The last two are read once, for the import |
| `timebuddy.account` | Who is signed in here, or that nobody is |
| `timebuddy.synced` | What this browser and the account last agreed on |
| `timebuddy.leftovers` | Cities waiting to be offered |

`version` goes up by one on every write. `updatedAt` is for a person looking at the
database: no decision uses it, because no two clocks agree.

A browser that refuses to save does not sync, and nobody can sign in on it: it would tell
the account that it kept what it did not, and cities would vanish from both sides.

## Sync

7. **What changed here is what differs from the last agreement.** There are no "to
   send" marks to lose.
8. **A write says which version it started from**, in a transaction. If the account
   moved on, what was done here is done again on top of what is there (`mergeBoards`,
   `mergePreferences`), and sent again. A change made meanwhile is never overwritten.
9. **It syncs** when the app opens, 1.5 seconds after a change, at once when the tab is
   hidden, when the tab comes back after a minute, and when the connection comes back.
   No timer asks for news.
10. **Offline is a state, not an error.** The app goes on, and the rest goes later.
11. **An answer that never came is settled before anything else is sent**, because the
    account may already have that write. Otherwise a city added, sent and then removed
    would come back.
12. **A document that vanished** is written again only after Firebase confirms that the
    login still exists. If it does not, the account was deleted on another device, and
    writing would bring the data back.
13. **A document that makes no sense** loses to what is here and is written over.

## The first time in a browser

14. **What the account has wins**: the new document, or else the Flutter one. With
    neither, what is here goes up.
15. **Cities that only this browser had are offered**, and wait across reloads until
    the person adds or dismisses them. Adding brings the ones that fit and goes on
    offering the others. The same happens to cities that do not fit when two boards
    are joined, so none disappears in silence.
16. **A board or settings nobody touched say nothing.** They are not sent and nothing
    of theirs is offered, so an empty account waits for the device that has something.
17. **After that the Flutter documents are not read any more.** What a Flutter tab
    writes there changes nothing.

## Leaving

18. **Signing out** sends what is missing, waiting at most three seconds, then removes
    every key by name, old and new, and ends the login. It works offline, and
    `hasUnsentChanges` lets the screen warn before something is lost. If Firebase
    cannot be loaded, the browser is erased anyway and the login ends the next time the
    app opens.
19. **Deleting the account** first asks Google again who is there, unless the person
    signed in less than four minutes ago. Then it removes the five documents, all of
    them or none, then the login, then what is in the browser. If it stops halfway, the
    login is what is left, never the data, and trying again finishes it.

## Tests

`src/sync/*.test.ts` play whole devices against an account in memory. `tests/sync/`
runs the real Firebase SDK in a browser against the emulators, and is not part of
`npm run verify`: [firebase_setup.md](../firebase_setup.md) says how to run it.
