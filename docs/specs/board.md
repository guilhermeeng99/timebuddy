# Board

The list of cities a person follows. Everything on the screen reads it.
Code: `src/board/`, `src/cities/`. Accounts and sync are in [sync.md](sync.md).

## Rules

1. **Home is a line of the board**, always the first. Its clock is the ruler at the
   top. Besides it there are up to 20 cities, in the person's order.
2. **A city appears once.** Two cities that share a time zone are two lines: somebody
   who talks to Porto and to Lisbon wants both names.
3. **Making another city home loses nothing.** The old home becomes the first of the
   others.
4. **A line whose zone we do not know stays**, says so, and offers to pick the city
   again. It is never dropped and never shown with another city's clock (rule 5 of
   [CLAUDE.md](../../CLAUDE.md)). When it is the home city, the ruler falls back to
   UTC and the screen says that too.
5. **Removing takes effect at once and can be undone** from the notice. Undo puts the
   city back in the same place.
6. **A nickname** ("Ana") replaces the city on the line, and the city moves to the
   small text. It has at most 40 characters and never leaves in a shared link.
7. **The first visit** opens straight on the board with the city of the device's time
   zone. Nothing is saved until the person changes something: such a board is
   "untouched", and it never counts against an account's.
8. **If the browser refuses to save**, the board keeps working and a warning stays on
   the screen, also when it does not even let us read. Every later change tries again,
   and the warning goes away when one is saved.
9. **Another tab's changes show up by themselves.** What this one could not save is put
   on top of them, not in their place. If both do not fit on one board, this tab keeps
   what it has and goes on warning, so no city disappears in silence.
10. **Undo waits for room.** If the board filled up since, it says so and keeps the
    offer.

## The catalog

`src/cities/cities.json` has 502 cities, one per line, edited by hand and sorted by
`code`.

* **A code never changes and is never reused.** Boards and shared links hold them.
* Each city keeps its own zone, not the one it currently agrees with.
* `pt` and `aliases` exist where the Portuguese or another common name differs.
  Search ignores case and accents and looks for the beginning of any word. Next to a
  time it needs most of the name: rule 16 of the box, in [screen.md](screen.md).
* What people call a country is in `src/cities/country-aliases.ts`, and only the whole
  word finds it: "UK", "Holanda".
* The capital of every Brazilian state is there. A few countries have their largest city
  and not the capital: Turkey has Istanbul, Kazakhstan has Almaty.
* `weight` decides between equal matches: "san" offers San Francisco first.
* Names on the board come from the catalog, in the person's language. A saved label
  is used only for a line the catalog does not know.

## What the Flutter app left

Read once, when there is no new board, from the keys in `FLUTTER_KEYS`. The old keys
are never written. They go away only on sign-out, together with the new ones.

* Its home was a time zone. It becomes the first line: the saved city with that zone
  if there was one, or the zone's main city.
* Cities are matched by name and zone. What does not match keeps its label and zone.
* A board with revision 0 and no cities was written by the app itself, so it is
  ignored.
* Vostok was saved with the clock of Urumqi. It gets its own back.
