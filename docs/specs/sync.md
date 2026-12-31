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
   deleted on another device. The same person can sign in again and go on, also with an
   account created again, which has a new id and the same address. If somebody else
   signs in, the board here may exist nowhere else, so the screen asks before erasing it.
   A no ends their login and leaves the board. Until they answer nobody is signed in, and
   closing the tab is a no. So is opening the app in another one: a yes after that erases
   nothing, and says that it did not work.
6. **All tabs follow** when one of them signs in or out, even if they were asleep. When
   two windows of Google, forgotten in two tabs, let in two people, nobody can tell who
   should be here: both logins end and the board stays.

## What is saved

| Where | What |
|---|---|
| `users/{uid}/settings/board-web` | `{ version, value, writes, updatedAt }`, with the board |
| `users/{uid}/settings/preferences-web` | The same, with the settings |
| `users/{uid}`, `settings/board`, `settings/preferences` | The Flutter app's. Never written, and removed only with the account. The last two are read once, for the import |
| `timebuddy.account` | Who is signed in here, or that nobody is |
| `timebuddy.synced` | Whose board this is, what this browser and the account last agreed on, and the writes that got no answer |
| `timebuddy.leftovers` | Cities waiting to be offered |

`version` starts at a large random number, so that a document made again after a deletion
is never mistaken for the old one, and goes up by one on every write. `writes` has the id
of the last write of each browser, up to fifty browsers. `updatedAt` is for a person
looking at the database: no decision uses it, because no two clocks agree.

A browser that refuses to save does not sync, and nobody can sign in on it: it would tell
the account that it kept what it did not, and cities would vanish from both sides. The
account's news and the agreement about them are saved together or not at all. The screen
says that it is the browser, and it goes on by itself when there is room.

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
11. **A write whose answer never came is recognised by its id**, even with writes of
    other devices on top. If it arrived, it counts as agreed. If not, it never happened.
    Otherwise a city added, sent and then removed would come back. Only a newer write
    settles it, because one that is still on its way could land at any moment. At most ten
    wait in the browser: with more, it looks at the account before sending another.
12. **With no document in the account, Firebase confirms first that the login still
    exists**, and only then something is written. If it does not, the account was deleted
    on another device, and writing would bring the data back.
13. **A document that makes no sense** loses to what is here and is written over.

## The first time in a browser

14. **What the account has wins**: the new document, or else the Flutter one. With
    neither, what is here goes up, and is joined with whatever another device sends
    meanwhile. Nobody removed what the other side never had.
15. **Cities that only this browser had are offered**, and wait across reloads until
    the person adds or dismisses them. Adding brings the ones that fit and goes on
    offering the others. The same happens to cities that do not fit when two boards
    are joined, so none disappears in silence.
16. **A board or settings nobody touched say nothing.** They are not sent and nothing
    of theirs is offered, so an empty account waits for the device that has something.
    The same goes for what the Flutter app wrote by itself, which has revision zero.
17. **After that the Flutter documents are not read any more.** What a Flutter tab
    writes there changes nothing.

## Leaving

18. **Signing out** sends what is missing, waiting at most three seconds. If something
    still did not arrive, or there are cities waiting to be offered, nothing is erased and
    the screen asks, naming them: only a clear yes goes ahead and loses them. If the
    settings were closed meanwhile, a notice says that the person is still signed in. The
    question goes away by itself when there is nothing left to lose. Then it removes every
    key by name, old and new, and ends the login. It works offline. If Firebase cannot be
    loaded, the browser is erased anyway and the login ends the next time the app opens.
19. **Deleting the account** first asks Google again who is there, unless the person
    signed in less than four minutes ago. Then it removes the five documents, all of
    them or none, then the login, then what is in the browser. If Google has to ask again
    in the middle, the documents are removed once more after it.
20. **A deletion that stops halfway** leaves the login, never data behind a login that is
    gone, and trying again finishes it. Meanwhile this browser keeps its board, says that
    it may be only here, asks before signing out, and only sends it again if the person
    changes something. Another device cannot tell this from a document that is missing:
    if it opens the app before the deletion is finished, it sends its copy. The two boards
    are then joined, and nothing counts as removed.
21. **Nobody leaves in the middle of a deletion** in the same tab. If they do in another
    one, the deletion stops: Firebase would delete whoever is signed in by then.

## Tests

`src/sync/*.test.ts` play whole devices against an account in memory. `tests/sync/`
runs the real Firebase SDK in a browser against the emulators, and is not part of
`npm run verify`: [firebase_setup.md](../firebase_setup.md) says how to run it.
