# Design

The direction is **Painel**: hours are dots that swell inside working hours and shrink
at night, like marks on a desk clock. It was chosen on 30 December 2026. The drawing it
came from is [visual.html](../rewrite/prototipos/visual.html).

## Colour

Tokens are in `src/ui/tokens.css`, the only place with hex values.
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

Size and fill tell them apart without colour. On a small laptop the large disc shrinks
with the width of the hour, down to 31 px.

## Shape and type

* Hanken Grotesk, served by the site. Numbers that change use tabular figures.
* Buttons and fields are fully rounded, 44 px high at least. Panels are native
  `<dialog>`: centred on a computer, rising from the bottom on a phone.
* From 720 px the board is a white card with the names beside the hours. Below that it
  sits on the page, with each name above its hours.
* Movement is limited to panels appearing and dots opening, and stops for people who
  ask for less of it.

## Mark

A lilac square with plum dots growing around a red hand. There are two drawings:
`src/ui/icon.svg`, and `public/favicon.svg` with four dots for 32 px or less.
