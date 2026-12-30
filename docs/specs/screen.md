# Screen

One screen is the world clock, the comparison and the converter. Code: `src/ui/`.
Colours, sizes and contrast are in [design_system.md](design_system.md).

## The moment

1. The screen shows either **now** or **a chosen moment**, never two things. Every
   clock, date and sentence follows it.
2. The date on the board is the date of that moment in the home city. So midnight
   turns the page by itself, and an arrow past 23:45 goes on into the next day.
3. Changing the date keeps the local time of day, resolved for the new date. It does
   not add 24 hours.
4. The board travels ten years to each side of today.
5. "Back to now", `Esc` on the handle, or typing "now" returns to the present.

## The board

1. The ruler shows the hours of the home city. Each row shows its own city's hours
   over the same stretch of time, so a city half an hour off has its dots half a step
   to the side.
2. A day has the hours it has: 23 on the day London springs forward.
3. A dot's size says how good the hour is. Small dots show their number when they are
   the current hour, under the mouse, or after a touch. A screen reader hears the
   hour and the band of every one.
4. A disc cut by the edge of the day does not show its number.
5. A thin line with the date marks midnight inside a row.
6. **Yellow on the ruler** marks where every city is at work or one hour from it. A
   board with one city has no yellow: it would always agree with itself.
7. The numbers on the dots are always 0 to 23. The clocks follow the chosen format.
8. A row says when its clock changes within 14 days, and when the browser disagrees
   with a table older than 30 days.

## Choosing

| | How |
| --- | --- |
| Mouse | Click or drag anywhere over the hours |
| Touch | Tap an hour, or drag the ruler. Sliding over the hours scrolls them |
| Keyboard | On the handle: arrows 15 min, Page Up and Down 1 h, Home and End |
| Typing | "3pm in Lisbon", below |

Moving the moment must not draw the dots again. A browser test watches for it.

## The sentence at the top

* The stretches of the day that work for everybody, in the home city's time.
* When none does, the longest stretch with the most cities, and how many.
* With a chosen moment, also whether that hour works and where it does not. On a phone
  this takes the place of the first sentence, so the board does not move down.

## The box

It reads a city, a time, a date, or any mix, in Portuguese and in English whatever the
language of the screen. Code: `src/ask/`.

1. A city alone is offered to be added, or shown if it is already there. Nicknames
   count as names.
2. A time with a city is converted. Without a date it is the one inside the day on the
   screen; with a date, the date is that city's.
3. A time without a city belongs to the home city. A date without a time means noon.
4. `3/4` follows the order of the person's region, unless only the other makes sense.
   A date without a year is the next one to come.
5. A time or date that does not exist ("25h", "31/2") is said to not exist. It is
   never rounded to one that does.
6. A time the clock jumps over moves forward and says so. One that happens twice takes
   the first and offers the second.
7. A city that was asked about and is not on the board gets a temporary line, with a
   button to keep it. It does not count for the yellow.
8. `/` jumps to the box. Enter takes the first suggestion, and arrows walk the list.

## Working with everything

* No mouse needed, no keyboard needed, and nothing but the hours scrolls sideways at
  320 px.
* The settings, the panel of a city and sharing load after the board, on their own.
* First load: 160 KB compressed, fonts included. A browser test measures it.
