# Landing page

The page at the root of the site. Code: `index.html` and `src/site/`. Its strings are in
`src/text/site.ts`.

## A page that is already written

1. **Everything a person reads is in the HTML.** `src/site/page.ts` writes the page when
   the site is built, through a small plugin in `vite.config.ts`. Without JavaScript
   nothing is missing.
2. **A page that cannot know the hour does not pretend to.** The board written at build
   time is an example of a day in January. It says so, and has no clock and no red hand.
   When the script runs, the live board takes its place.
3. Hours in the examples come from `src/time/`, never typed by hand.
4. No request goes to another site. The font is ours.

## The live board

5. The first row is where the visitor is, from the zone their browser gives. It is
   called "You", because a zone does not say which city somebody is in. If the table
   does not know the zone, the first row is São Paulo and carries that name.
6. Three cities stand with it, from the first set in `src/site/cities.ts` that leaves at
   least **one hour good for everyone** that day. Every set has a half-hour zone. A city
   that reads the same clock as the visitor gives its place to the next one.
7. It follows the rules of the app's board: size tells the band, yellow is on the ruler
   only, and the clocks, the ruler and the dots are in 12 or 24 hours like the app's first
   use on that browser. The drawings below it are always in 12 hours. Working hours are 9
   to 17.
8. It never scrolls sideways, also with the browser's own font size at 200%. On a narrow
   screen the whole day stays and the dots shrink with it. Below about 600 px of hours they
   lose their numbers, as the icon does.
9. A screen reader gets the sentence, each city with its time, and when it is at work.
   The dots are hidden from it.
10. **It answers whoever points at an hour.** Every clock shows that hour, in steps of 15
    minutes, a dark line crosses the rows and a flag on the ruler says the time at home.
    When the hour works for everyone, the flag is yellow. The red hand stays at now, and the
    dots are never drawn again for it.
    * A mouse only passes over the hours, and leaving them goes back to now.
    * A finger taps, or slides sideways. Up and down it scrolls the page. What it picked
      stays, so it can be read, until something else is tapped. Scrolling and zooming are no
      tap, and leave the hour as it was: on a phone the last cities may be below the window.
      No finger goes straight, so a slide counts from 12 px on. A pen does as a finger.
    * On the keyboard the ruler is a native range: arrows, Page Up and Down, Home and End.
      `Esc`, or leaving it, goes back to now. A screen reader hears the time, and that it
      works for everyone.
    * The minute that turns in the meantime takes away neither the hour nor the focus.

## Addresses

11. Links to the app are relative: `./app/`.
12. The app used to live at the root, so an address with a hash that starts with `#/`
    goes on to the app with the hash kept, before anything is drawn. The page's own
    anchors never start with a slash.
13. `/pt/` had the page in Portuguese for some hours on 31 December 2026, so somebody may
    have kept the address. `public/pt/index.html` is a small page in English that goes on
    to this one by itself. It has a plain link for whoever stays there, and asks search
    engines to leave it out.

## Look

14. Colours come from `src/ui/tokens.css`. The page is light for everybody. One section
    is drawn in the dark theme, which is how it shows that there is one.
15. In forced colours every dot, hand, stretch and button keeps its shape, in the
    person's own colours. The rules are in `src/site/forced-colors.css`.
16. The page only claims what the app does. A feature that leaves the app leaves the page.

## Movement

It is the family of the app, with the same three curves: see "Motion" in
[design_system.md](design_system.md). The styles are in `motion.css` and what only code can
time is in `motion.ts`, both in `src/site/`.

| What | How it moves |
| --- | --- |
| The live board, on opening | Every hour starts as small as the night, and the day opens from morning to night. The yellow of the sentence is drawn like a marker, and then yellow dots fly from the ruler, once |
| An hour under the pointer | The dots swell around it, in every row. The line keeps up with a mouse and glides to a tap, whose dots jump from the top row down |
| An hour that works for everyone | Dots fly from the flag as it enters one. While it goes on working, nothing else flies |
| A clock | Only the digits that changed roll in |
| The words below the first screen | Rise as they come into sight, one after the other |
| "Pick an hour" | Once the drawing is well in sight and its dots are open, the line goes through the hours by itself, once. Then it can be picked too, and goes back to 3pm when it is left |
| "Or type it" | Once the whole box is in sight the question is typed, and only then its three clocks come |
| The dial | Its dots open around the day while the hand goes from midnight to now. They swell under the pointer, and when the words beside it are under the mouse |
| The two rows of half an hour | Mumbai opens in line with São Paulo and goes half a step to the side |
| The message to paste | Grows from the corner it is said from |
| The wave at the end | Opens from the middle of the day, and swells under the pointer |
| Buttons and links | Grow a little under the mouse, shrink when pressed, and spring back |

17. **The page never waits for a movement to be read.** What rises is hidden by the script
    itself, only below the window and only until it is reached. Without the script, or when
    it does not arrive, everything is in place. On the first screen nothing starts hidden.
18. Whoever jumps to the end finds the end in place, and what was passed on the way too.
19. Nothing on the page changes place because something moved, and nothing makes it scroll
    sideways. The flag stops at the two edges of the board. A minute that turns while the
    day opens does not open it again.
20. **Nobody who asked for less motion sees any of it.** The board still answers with the
    hour, at once. Paper gets the page as it is, too,
    with the question whole.
21. Only the red dot of now repeats, as in the app.

## Images

`public/` holds what browsers and social networks ask for by address: `favicon.svg`,
`favicon.ico`, `apple-touch-icon.png` (a full square, since iOS rounds it), `og.png`, and
`icon-192.png` and `icon-512.png` for whoever installs the app (`app/manifest.json`). When
`src/ui/icon.svg` or `favicon.svg` changes, the images change with it.
