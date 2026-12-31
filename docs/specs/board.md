# Board

The list of cities a person follows. Everything on the screen reads it.
Code: `src/board/`, `src/cities/`. Accounts and sync are in [sync.md](sync.md).

## Rules

1. **Home is the first line of the board**, always: the city the person is in. Its clock is
   the ruler at the top, and every difference is counted from it. Besides it there are up
   to 20 cities, in the person's order.
2. **A city appears once.** Two cities that share a time zone are two lines: somebody
   who talks to Porto and to Lisbon wants both names.
3. **Any line can go to any place**, and whichever arrives first becomes home. The others
   keep their order, so nothing is lost: the old home is the line right below. Home itself
   can go down, and then the next line leads. A change of home can be undone from the
   notice, which puts that line back where it was.
   * A line whose zone we do not know never becomes home, not even because the one above it
     left: the ruler would go to UTC by surprise. One that is home already may be replaced,
     and undo brings it back.
   * A city that is not on the board can become home too. It joins the board for that, if
     there is room for one more, and undo takes it off again.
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
* `name` is in English. `aliases` has what else people type: airport codes, old names, and
  the name a place has in its own language when that is another word, such as "Lisboa" or
  "Roma".
* Search ignores case and accents and looks for the beginning of any word. Next to a
  time it needs most of the name: rule 16 of the box, in [screen.md](screen.md).
* What people call a country is in `src/cities/country-aliases.ts`, also when it is the
  country's own name for itself, and only the whole word finds it: "UK", "Holland",
  "Brasil".
* The capital of every Brazilian state is there. A few countries have their largest city
  and not the capital: Turkey has Istanbul, Kazakhstan has Almaty.
* `weight` decides between equal matches: "san" offers San Francisco first.
* Names on the board come from the catalog. A saved label is used only for a line the
  catalog does not know.

## What the Flutter app left

Read once, when there is no new board, from the keys in `FLUTTER_KEYS`. The old keys
are never written. They go away only on sign-out, together with the new ones.

* Its home was a time zone. It becomes the first line: the saved city with that zone
  if there was one, or the zone's main city.
* Cities are matched by name and zone. What does not match keeps its label and zone.
* A board with revision 0 and no cities was written by the app itself, so it is
  ignored.
* Vostok was saved with the clock of Urumqi. It gets its own back.
