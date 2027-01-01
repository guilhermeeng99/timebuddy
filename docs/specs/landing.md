# Landing page

The page at the root of the site. Code: `index.html` and `src/site/`. Its strings are in
`src/text/site.ts`.

## A page that is already written

1. **Everything a person reads is in the HTML.** `src/site/page.ts` writes the page when
   the site is built, through a small plugin in `vite.config.ts`. Without JavaScript
   nothing is missing.
2. **A page that cannot know the hour does not pretend to.** The board written at build
   time is an example of a day in January. It says so, and has no clock, no string and no
   knob. When the script runs, the live board takes its place.
3. Hours in the examples come from `src/time/`, never typed by hand.
4. No request goes to another site. The two fonts are ours, and the page asks for both before
   its styles do.

## The live board

5. The first row is where the visitor is, from the zone their browser gives. It is
   called "You", because a zone does not say which city somebody is in. If the table
   does not know the zone, the first row is São Paulo and carries that name.
6. Three cities stand with it, from the first set in `src/site/cities.ts` that leaves at
   least **one hour good for everyone** that day. Every set has a half-hour zone. A city
   that reads the same clock as the visitor gives its place to the next one.
7. It follows the rules of the app's board: the better the hour, the taller its bar, and
   hours of one kind are joined in one ribbon. Work is the tallest, one hour before or after
   is shorter and striped, off work is low and pale, and night is the lowest. Green covers
   only what works for everyone, on the ruler and in a lane behind the rows. The clocks and
   the numbers are in 12 or 24 hours like the app's first use on that browser. So are "Just
   look" and the round clock, which tell the same present. The other drawings below it are
   examples, and always in 12 hours. Working hours are 9 to 17. The lane, the line of now and
   the string pass behind the bars and never behind a name, a note or a clock.
8. Each city has a **level** beside its name: one small bar, as tall and as full as the kind of
   hour that the city is in at the time shown. It is the one of the app (`src/ui/level.css`).
   On a blue tile the bar of work is white and the one of off work is only an outline, since two
   pale ones could not be told apart.
   The sentence, the names and the clocks say the same in words, so the levels are hidden from
   a screen reader.
9. It never scrolls sideways, also with the browser's own font size, or the one of the page,
   at 200%. On a narrow screen the whole day stays. A bar has its numbers from a board of
   640 px on, and only where an hour is at least 24 px wide. Without them it has an outline,
   since the pale ones could not be told from the card. A number of the ruler that the knob
   would cover, even in part, leaves whole. In very large letters a city and its clock go one
   under the other (`large-letters.css`).
10. A screen reader gets the sentence, each city with its time, and when it is at work.
    The bars are hidden from it.
11. **It answers whoever points at an hour.** Every clock shows that hour, in steps of 15
    minutes. A string crosses the rows, with a bead on the hour of each city and a knob on
    the ruler that says the time at home. The string has one colour for each thing it says:
    apricot for now, ink for an hour that was picked, and green beads when the hour works for
    everyone. The apricot line stays at now, and the bars are never drawn again for it.
    * A mouse only passes over the hours, and leaving them goes back to now.
    * The board has one height at every hour of the day: a name is never cut in two lines, a
      clock has the room of its longest time, and so has the note under the name.
    * A finger taps, or slides sideways. Up and down it scrolls the page. What it picked
      stays, so it can be read, until something else is tapped. Scrolling and zooming are no
      tap, and leave the hour as it was: on a phone the last cities may be below the window.
      No finger goes straight, so a slide counts from 12 px on. A pen does as a finger.
    * On the keyboard the ruler is a native range: arrows, Page Up and Down, Home and End.
      `Esc`, or leaving it, goes back to now. A screen reader hears the time, and that it
      works for everyone.
    * The minute that turns in the meantime takes away neither the hour nor the focus.
12. The tile of the question is **sky blue at every hour**. It followed the hour for a day, and
    the owner, who opened it in the evening, did not want it peach. Only the app has a sky that
    changes.

## Addresses

13. Links to the app are relative: `./app/`.
14. The app used to live at the root, so an address with a hash that starts with `#/`
    goes on to the app with the hash kept, before anything is drawn. The page's own
    anchors never start with a slash.
15. `/pt/` had the page in Portuguese for some hours on 31 December 2026, so somebody may
    have kept the address. `public/pt/index.html` is a small page in English that goes on
    to this one by itself. It has a plain link for whoever stays there, and asks search
    engines to leave it out.

## Look

16. The page is made of large round tiles, the cards 12 px apart, in flat colours: sky, white,
    peach and ink, with a little grain. Titles begin light and end heavy. Nothing stands behind
    the words.
    **Everything that is drawn is an hour.** See [design_system.md](design_system.md).
    **The titles and the drawings speak.** What stands under them is one short line, or nothing
    when the drawing already says it. The owner found the page with twice as many words too
    wordy. A drawing that is hidden from a screen reader has a sentence only for it.
    **Words and cards keep to a column of 1120 px**, or 70 of the page's own letters, as on the
    owner's portfolio. On a narrower window the column leaves a margin that shrinks with it,
    down to 12 px on a phone. Only colour goes on, to 12 px from the edges of the window: the
    tile of the question, the dark one and the last one. What is written on them begins where
    the cards begin, but on a phone it has the 18 px that every tile has inside. The dark one
    and the last one stand further from the cards than the cards from each other, up to 52 px.
    The sizes on the page follow the column and not the window, so nothing grows with a wider
    screen. The one exception is the day at the end: from a window of 1280 px on, its 24 bars
    go as far as the colour they stand on, and get a little taller as they get wider.
17. On a window of 1440 x 900 and on a phone of 390 x 844, the first screen has the whole
    question, the button and the beginning of the live board. There is one large button in
    sight, never two: the one in the header is small and quiet, and a phone does not have it.
18. Colours come from `src/ui/tokens.css`. The page is light for everybody. One section
    is drawn in the dark theme, which is how it shows that there is one. The four bars of "Or
    let it choose" have its colours too, since they stand on ink. The ring of the focus is in
    the colour of the words on that tile, so it can be seen on each of them.
19. In forced colours every bar, line, level, tile and button keeps its shape, in the
    person's own colours. The rules are in `src/site/forced-colors.css`.
20. The page only claims what the app does. A feature that leaves the app leaves the page.

| Part | What is in it |
| --- | --- |
| The question | Large, on sky blue, and under it one row: what the app does, in one line, and the way in. On a phone they go one under the other |
| The live board | A white card over the lower edge of that tile, as wide as the column. On a phone it is 8 px narrower on each side |
| "One screen is enough" | Four tiles of different sizes: look, pick an hour, type it, let it choose. None has more words than its title and its drawing. The first has three very large clocks, each with its level, and on a phone they are a list. The last has four large bars behind a green card, one for each city, with the hour it is there. Each has its mark under it, on the card |
| "The taller the hour, the better" | A day as a round clock of 24 bars, with midnight at the top. The length and the fill of a bar say the kind of hour, and the bar of now is apricot. In the middle is an hour and the name of its kind. On a phone the bars have an outline, and no number is under 11 px. Beside it, the four kinds and what they mean. Without JavaScript the middle has an hour of the example, and no bar is the one of now |
| "Time zones are odd" | Two rows half an hour apart, and three reasons to trust the page, with one line each |
| "Send the time" and "Your cities" | The text that the app copies and its answer, as two bubbles of a chat. Then a bar for each of the twenty cities that fit and one more, the person's own, which has a ring around it |
| "Which cities do you talk to?" | The way in again, and a whole day as 24 bars that stand on the lower edge of the tile, on a wide window from one side of it to the other |

## Movement

It is the family of the app, with the same three curves: see "Motion" in
[design_system.md](design_system.md). The styles are in `motion.css` and what only code can
time is in `motion.ts`, both in `src/site/`.

| What | How it moves |
| --- | --- |
| The live board, on opening | Every bar starts as low as the night, and the day opens from morning to night. The green of the sentence is drawn like a marker, and then green dots fly from the ruler, once |
| An hour under the pointer | The ribbon it is in swells, in every row, and whole: one that swelled in parts would look broken. The string keeps up with a mouse and glides to a tap, whose beads jump from the top row down. |
| A level | Springs to its new height when its kind of hour changes, one row a little after the other. It stretches when it is touched |
| An hour that works for everyone | Dots fly from the knob as it enters one. While it goes on working, nothing else flies |
| A clock | Only the digits that changed roll in |
| The tiles and words below the first screen | Rise as they come into sight, one after the other |
| "Pick an hour" | Once the drawing is well in sight and its bars stand, the string goes through the hours by itself, once. Then it can be picked too, and goes back to 3pm when it is left |
| "Or type it" | Once the whole box is in sight the question is typed, and only then its three clocks come |
| "Or let it choose" | Goes through two worse hours to the best one, and its four bars spring to the height of each. Once in sight, and again for whoever touches it |
| The round clock | Its bars open around the day, one after the other from midnight, and then the bar of now takes its colour. No bar passes over the words in the middle. A bar grows under the pointer, and the middle says that hour and its kind. What a finger tapped stays until something else is tapped, and scrolling is no tap, as on the board. The words beside it wake the bars they are about, and the middle says how many hours those are |
| The two rows of half an hour | Mumbai opens in line with São Paulo and goes half a step to the side |
| The chat | Each bubble grows from the corner it is said from |
| "Your cities" | Its bars grow from the middle of their row, one after the other |
| The day at the end | Its bars rise from the edge of the tile, from midnight to midnight. They are taller under the pointer |
| Buttons and links | Grow a little under the mouse, shrink when pressed, and spring back |

21. **The page never waits for a movement to be read.** What rises is hidden by the script
    itself, only below the window and only until it is reached. Without the script, or when
    it does not arrive, everything is in place. On the first screen no words start hidden.
22. Whoever jumps to the end finds the end in place, and what was passed on the way too.
23. Nothing on the page changes place because something moved, and nothing makes it scroll
    sideways. What goes along the hours is moved over the page (`translate`) and not placed in
    it. "Or let it choose" has one height in all its steps. The knob stops at the two edges of
    the board. A minute that turns while the day opens does not open it again.
24. **Nobody who asked for less motion sees any of it.** The board still answers with the
    hour, at once. Paper gets the page as it is, too, with the question whole, and with its
    colours: without them there would be no bars.
25. Only one thing repeats, and slowly, as in the app: the ring that leaves the knob of now.

## Images

`public/` holds what browsers and social networks ask for by address: `favicon.svg`,
`favicon.ico`, `apple-touch-icon.png` (a full square, since iOS rounds it), `og.png`, and
`icon-192.png` and `icon-512.png` for whoever installs the app (`app/manifest.json`). When
`src/ui/icon.svg` or `favicon.svg` changes, the images change with it.
