# Design

The direction is **Painel**: hours are dots that swell inside working hours and shrink
at night, like marks on a desk clock. It was chosen on 30 December 2026. The drawing it
came from is [visual.html](../rewrite/prototipos/visual.html).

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
  are 44 px high at least. Panels are native `<dialog>`: centred on a computer, rising
  from the bottom on a phone.
* From 720 px the board is a white card with the names beside the hours. Below that it
  sits on the page, with each name above its hours.
* Movement is limited to panels appearing and dots opening, and stops for people who
  ask for less of it.

## Mark

A lilac square with plum dots growing around a red hand. There are two drawings:
`src/ui/icon.svg`, and `public/favicon.svg` with four dots for 32 px or less.
