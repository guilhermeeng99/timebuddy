# Design

The direction is **Painel** (panel): hours are dots that swell inside working hours and
shrink at night, like marks on a desk clock. It was chosen on 30 December 2026. The
drawing it came from is [visual.html](../rewrite/prototypes/visual.html).

## Colour

Tokens are in `src/ui/tokens.css`. Outside it, the brand hex is repeated only where CSS
cannot reach: the colour of the browser's own bar, the web app manifest and the icons.
`src/ui/theme.test.ts` measures the contrast of every pair, in both themes.

* **Lilac `#CAB4F2` is the brand.** It fills large areas and always carries dark plum
  text. White on it cannot be read. There is no green.
* **Yellow means "works for everyone"** and nothing else.
* **Red means "now"** and nothing else. A button that deletes is not red: it says what
  it does and asks again.
* Light is the default and is designed first. Dark is a choice.

## Dots

| Band | Shape |
| --- | --- |
| Working hours | 38 px disc with the hour |
| Almost: one hour before or after | 28 px disc with the hour |
| Off hours | 9 px solid dot |
| Late night | 9 px ring |

In forced colours (Windows' high contrast) the same shapes are drawn with the person's
own colours, as borders where there was only a background. That goes for the landing page
too, and for what floats over the board: a panel, a notice and a filled button have a
border that is transparent in any other case. Code: `forced-colors.css`, in `src/ui/` and
in `src/site/`.

Size and fill tell them apart without colour. On a small laptop the large disc shrinks
with the width of the hour, down to 31 px.

## Shape and type

* Hanken Grotesk, served by the site. Numbers that change use tabular figures.
* Buttons are fully rounded. Fields and options have 16 and 12 px corners. All of them
  are 44 px high at least for a finger. The "Your city" mark reaches 40 px, because the name
  right above it is a button too. Panels are native `<dialog>`: centred on a computer, rising
  from the bottom on a phone.
* From 720 px the board is a white card with the names beside the hours. Below that it
  sits on the page, with each name above its hours.
* The line of the person's own city sits on the colour that the others are not on: canvas
  on the white card, white on a phone. Both were already measured with everything that is
  drawn over them.

## Motion

**Everything a person touches answers.** The answer starts at once, says where a thing came
from or went, and never makes anybody wait: the board works during all of it.

| What | How it moves |
| --- | --- |
| A button under a finger | Shrinks, and springs back when it is let go |
| The hours, on opening and on a new day | Open one after the other, from morning to night |
| A dot under the mouse | Swells, and its neighbours a little. A jump starts from the size it has |
| The hour being chosen | The hands glide to it, and its dot jumps in every line |
| A clock | Only the digits that changed roll in |
| An hour that works for everyone | Its number turns yellow and dots fly from it |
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
  second. What travels takes about as long, and dots that fly up to 0.8 s. Only the red dot
  of "now" repeats, slowly.
* What leaves is a copy, as it was: as far down as it was scrolled, with the same choices
  in its lists. It plays its way out and never its arrival again.
* While the circle of the theme grows, the browser gives every press to the page itself. The
  first press ends the circle and goes to what is under it, and so does its click. That is
  how a list opens and how a press beside a panel closes it.
* What flies is made of dots, like the board. Yellow ones keep the meaning of yellow.
* **Nothing moves for people who ask for less of it**, and nothing is lost either: every
  change is on the screen at once. That is `isStill()` in `motion.ts`, and one rule in
  `theme.css` for what is only in the styles.
* Effects are played over the elements and never change what is in them, so moving the hour
  still draws no dot again. Where the open dot of the current hour covers a small one, it is
  the open one that jumps.

## Mark

A lilac square with plum dots growing around a red hand. There are two drawings:
`src/ui/icon.svg`, and `public/favicon.svg` with four dots for 32 px or less.
