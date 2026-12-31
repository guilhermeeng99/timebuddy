# Landing page

The page at the root of the site, in English at `/` and in Brazilian Portuguese at
`/pt/`. Code: `index.html`, `pt/index.html` and `src/site/`. Its strings are in
`src/i18n/site.en.ts` and `src/i18n/site.pt-BR.ts`, which must have the same shape.

## A page that is already written

1. **Everything a person reads is in the HTML.** `src/site/page.ts` writes both pages
   when the site is built, through a small plugin in `vite.config.ts`. Without
   JavaScript nothing is missing.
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
   use on that browser. The drawings below it are in the clock of the page's language. Working hours are 9 to 17.
8. It never scrolls sideways, also with the browser's own font size at 200%. On a narrow screen the whole day stays and the dots shrink
   with it. Below about 600 px of hours they lose their numbers, as the icon does.
9. A screen reader gets the sentence, each city with its time, and when it is at work.
   The dots are hidden from it.

## Languages

10. Each page links to the other in the header and in the footer, and names it with
    `hreflang`. A visitor whose browser prefers the other language sees that link say so
    in their language. **Nobody is redirected.**

## Addresses

11. Links to the app are relative: `./app/`, and `../app/` from `/pt/`.
12. The app used to live at the root, so an address with a hash that starts with `#/`
    goes on to the app with the hash kept, before anything is drawn. The page's own
    anchors never start with a slash. `/pt/` is new and needs none of this.

## Look

13. Colours come from `src/ui/tokens.css`. The page is light for everybody. One section
    is drawn in the dark theme, which is how it shows that there is one.
14. One movement: the dots of the live board grow once when it appears. Somebody who
    asked for less motion does not see it.
15. In forced colours every dot, hand, stretch and button keeps its shape, in the
    person's own colours. The rules are in `src/site/forced-colors.css`.
16. The page only claims what the app does. A feature that leaves the app leaves the page.

## Images

`public/` holds what browsers and social networks ask for by address: `favicon.svg`,
`favicon.ico`, `apple-touch-icon.png` (a full square, since iOS rounds it), `og.png` and
`og-pt.png`, and `icon-192.png` and `icon-512.png` for whoever installs the app
(`app/manifest.json`). When `src/ui/icon.svg` or `favicon.svg` changes, the images change
with it.
