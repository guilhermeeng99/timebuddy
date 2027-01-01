# Design

The direction is **Tall hours**: the better an hour is to call, the taller it stands. A day is a
row of bars, a city has one small bar that says how it is there, and the clock at the top is the
largest thing on the screen. It was chosen on 1 January 2027, after the identity of [Bikee](https://www.behance.net/gallery/210577629/Bikee-Lapplication-des-entreprises-engages):
flat colour with a little grain, very heavy letters next to light ones, large round tiles, and
one hot colour that is used little. What was taken is the way of speaking. The drawings, the
names and the fonts are our own.

**There are no characters and no scenery**: no faces, no sun, no lines that lead nowhere. The
owner saw them and did not want them. What is drawn is an hour, or the dots of the mark.

## Colour

Tokens are in `src/ui/tokens.css`. Outside it, a hex is repeated only where CSS cannot reach:
the colour of the browser's own bar, the web app manifest and the icons.
`src/ui/theme.test.ts` measures the contrast of every pair, in both themes.

* **Sky blue `#A2D8FF` is the brand**, with a petrol ink, `#002535`, that is also the dark of
  the night and of the buttons. White on the blue cannot be read.
* **Green `#B3E189` means "works for everyone"** and nothing else: the lane through the lines,
  the card that says who can talk, the bead on a good hour.
* **Apricot `#F8532D` means "now"**, and is the hand of the mark. A button that deletes is not
  apricot: it says what it does and asks again.
* **The sky at the top of the app follows the hour on the screen** in the person's own city: blue
  by day, peach early and late, ink at night. So a chosen hour is felt before it is read. The
  landing page opens in sky blue at every hour.
* The page is a very pale blue and what sits on it is white. There are no grey borders:
  a tile is told by its colour.
* Large colours have a grain, `--grain`, so they look printed. Nothing else is drawn on them: a
  pale disc alone in a corner was a sun again.
* Light is the default and is designed first. Dark is a choice, and its skies are deep.

## Hours

| Band | Bar |
| --- | --- |
| Working hours | The tallest, sky blue |
| Almost: one hour before or after | Shorter, striped |
| Off hours | Low, pale |
| Late night | The lowest, ink |

**The better the hour, the taller its bar.** Height and fill tell the bands apart without
colour. Hours of the same kind run together into one bar, so a day is read as a shape.

The same four, 12 px wide, stand beside the name of a city and in the legend. That one is the
city at the moment on the screen. Code: `level.css`, which the landing page uses too.

Where a bar is too narrow for its number, on a phone, it has an outline that reaches 3:1.

In forced colours (Windows' high contrast) the same shapes are drawn with the person's
own colours, as borders where there was only a background. That goes for the landing page
too, and for what floats over the board: a panel, a notice and a filled button have a
border that is transparent in any other case. Code: `forced-colors.css`, in `src/ui/` and
in `src/site/`.

## Shape and type

* **Dela Gothic One** for clocks, titles and the names of cities. It has one weight and it is
  enough. **Figtree** for everything else. Both are served by the site. A title mixes the two:
  "Good morning, **Dublin**".
* The figures of Dela are as wide as they like, because that is their charm. Only a clock with
  seconds uses tabular ones, or it would tremble.
* Tiles have corners of 22 to 34 px, buttons and fields of 16, chips of 9. Nothing is a full
  pill. All that is pressed is 44 px high at least for a finger. The "Your city" mark reaches
  40 px, because the name right above it is a button too.
* Panels are native `<dialog>`: centred on a computer, rising from the bottom on a phone.
* The top of the screen is a tile of sky, 12 px from the edges of the window. Under it, each
  city is a white card.
* The board goes by its own width and not by the window's. From 940 px a city stands beside its
  hours, below that over them, and under 660 px the bars have no numbers. **All of the day is
  always in sight**: nothing in the board scrolls sideways.
* The card of the person's own city has a blue frame, and a mark that says so.

## Motion

**Everything a person touches answers.** The answer starts at once, says where a thing came
from or went, and never makes anybody wait: the board works during all of it.

| What | How it moves |
| --- | --- |
| A button under a finger | Shrinks, and springs back when it is let go |
| The bars, on opening and on a new day | Rise one after the other, from morning to night |
| A bar under the mouse | Grows taller |
| The hour being chosen | The string glides to it, and its bead jumps in every line. A number of the ruler shrinks away from the knob, and comes back behind it |
| The small bar of a city | Springs to its new height |
| A clock | Only the digits that changed roll in |
| An hour that works for everyone | The card turns green and jumps, and dots fly from the knob |
| A line that changes places | Travels there. A new one arrives and a removed one leaves |
| A line in the air | Rises with a shadow while the others make room |
| The day | Slides to the side it was sent to |
| Panels, notices and the options of the box | Spring in, and leave by the way they came |
| An Enter that found nothing | The box shakes its head |
| The theme | Opens in a circle from the button that chose it |

* There are three curves in `tokens.css`: `--spring` passes the end by 15% and is for what
  is pressed or appears, `--glide` by 4% and is for what travels, and `--out` stops and is
  for what flies away. `motion.ts` has the same ones.
* It stays short. An answer to a finger starts at once and is at rest in under half a
  second. What travels takes about as long, and dots that fly up to 0.9 s. Only one thing
  repeats, slowly: the ring of "now".
* What leaves is a copy, as it was: as far down as it was scrolled, with the same choices
  in its lists. It plays its way out and never its arrival again.
* While the circle of the theme grows, the browser gives every press to the page itself. The
  first press ends the circle and goes to what is under it, and so does its click. That is
  how a list opens and how a press beside a panel closes it.
* What flies is made of dots. Green ones keep the meaning of green.
* **Nothing moves for people who ask for less of it**, and nothing is lost either: every
  change is on the screen at once. That is `isStill()` in `motion.ts`, and one rule in
  `theme.css` for what is only in the styles.
* Effects are played over the elements and never change what is in them, so moving the hour
  still draws no bar again. The bead of the hour is an element of its own, over them.

## Mark

A clock of eight dots that grow towards noon, at the bottom, and an apricot hand: the taller the
hour, the better, since before the bars. It stands on sky blue as an icon, and on white over the
sky of a page. `src/ui/icon.svg` is the one of the pages, which the app draws from `Mark.tsx`.
`public/favicon.svg` has four dots, for 32 px or less.
