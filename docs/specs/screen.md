# Screen

One screen is the world clock, the comparison and the converter. Code: `src/ui/`.
Colours, sizes and contrast are in [design_system.md](design_system.md).

## The moment

1. The screen shows either **now** or **a chosen moment**, never two things. Every
   clock, date and sentence follows it.
2. The date on the board is the date of that moment in the home city. So midnight
   turns the page by itself, and an arrow past 23:45 goes on into the next day.
3. Changing the date keeps the local time of day, to the minute, resolved for the new
   date. It does not add 24 hours. When a clock change takes that time away, the screen
   says so and the next date has it back, as long as nothing else was chosen and home is
   still the same city.
4. The board travels ten years to each side of today. A date beyond that is refused
   aloud. Typed in the date field, it goes back to the date on the board. Typed in the
   box, the words are not said to be the problem.
5. A date in another year shows its year. The small dates inside a row do not need to:
   they are a day or two from the one at the top. Dates are written in the browser's own
   English, "31 Dec" in London and "Dec 31" in Chicago. A browser in any other language
   gets plain English, "Dec 31".
6. "Back to now", `Esc` on the handle, or typing "now" returns to the present. The button
   sits beside the box, and is there only while an hour is chosen. **Choosing an hour never
   moves the board**, or it would slip from under the finger that is choosing.
7. A notice about one moment ("01:30 happens twice in London on that day") goes away when
   the screen leaves that moment. Others, such as "Undo", stay their time.
8. On a phone the hours are wider than the screen. It opens at the present and follows a
   moment chosen out of sight. The present alone brings it back when the day turns, or
   when somebody returns after an hour or more. Sooner than that, the hours are where they
   were left.

## The board

1. The ruler shows the hours of the home city. Each row shows its own city's hours
   over the same stretch of time, so a city half an hour off has its dots half a step
   to the side.
2. A day has the hours it has: 23 on the day London springs forward.
3. A dot's size says how good the hour is. Small dots show their number when they are
   the current hour, under the mouse, or after a touch. A screen reader hears the
   hour and the band of every one.
4. A disc cut by the edge of the day does not show its number.
5. A thin line with the date marks midnight inside a row, exactly where the hour 00
   begins. Near the end of the day the date goes before the line, and the line stays.
6. **Yellow on the ruler** marks where every city is at work or one hour from it. A
   board with one city has no yellow: it would always agree with itself. A city whose zone
   nobody knows is not counted, and its line asks to pick the city again. While the moment
   is in the yellow, a screen reader hears "works for everyone" on the handle.
7. The ruler and the dots follow the chosen format, like the clocks. In 12 hours the ruler
   says AM or PM under every number, and a dot has only its number, from 1 to 12: there is
   no room in it for letters large enough to read. Its row's clock and its size tell which
   half of the day it is.
8. A row says when its clock changes within 14 days of the date on the screen, and all
   through the day in which it changed.
   * While that date is today, it counts the days on the home city's calendar: "clock
     changes in 3 days", then "today", then "changed today" once the hour on the screen is
     past it. Seen from São Paulo, London changes at 22:00, and that is today, though it is
     already tomorrow there.
   * On any other date it names the day of the change, "clock changes on 28 Mar", or says
     "on this day": a count from a day that is not today would mislead. The day is the
     city's own, the one in its panel and in every calendar there.

   It also says when the browser disagrees with a table older than 30 days.
9. With the hour of the home city in UTC because nobody knows its zone, every sentence
   says UTC and never the name of that city.

## Your city

The first line is the city the person is in, and it has to be found at a glance.

1. Its line has its own background, from one side of the board to the other, and a mark
   that says "Your city". It is the only one without a country or a difference: the others
   are measured from it.
2. **The mark opens "Which city is yours?"**: the cities on the board, the one of this
   device when no line has its time zone, and a search for any other. The search finds the
   lines by their nicknames too. One click chooses and closes. The settings have a row for
   it as well.
3. With a mouse, a house appears on the line under the pointer and makes that city home in
   one click. It is in the panel of the city for everybody else.
4. The line travels to the top, dots fly from the mark when it gets there, and a notice
   says "Lisbon is your city now", with Undo. The focus goes along with the line, and back
   to the old one with Undo. Undo gives the old home the lead again even when its line was
   moved in the meantime. A double click on the house counts as one.
5. It is always about the person's own board, also while a shared one is on the screen.

## Order

1. **Every line has a grip**, and dragging it moves the line, with a mouse, a pen or a
   finger. A mouse can also pull the line by its name. A finger or a pen can too, after
   resting on it for a third of a second: before that, sliding over a name scrolls the page.
   The mark of home and the house have their own click, so they lift nothing.
2. The others make room as the line passes their middle. Over the first place the line gets
   an outline and some lilac, because there it becomes the person's own city. One whose zone
   we do not know cannot, so it gets neither, goes back, and a notice says why.
3. When the pointer goes to the top or the bottom of the window, the page goes along. One
   that lifts a line already there and stays scrolls nothing. Past the first or the last
   place the line resists, and is never cut.
4. `Esc`, or a call that arrives in the middle, puts it back where it was. So does a change
   that comes from another tab or from the account. A second finger on the screen neither
   leads the line nor drops it, and a press that ends beside the board is over.
5. Letting go never opens the panel of the city, as a click on the same spot would.
6. On the grip, the up and down arrows move the line one place, and the focus stays on it.
   When the line goes out of the window, the page goes along with it. A screen reader hears
   the new place: "Tokyo: line 4 of 5". A click on the grip opens the panel of the city,
   which has buttons to move it and says the same.
7. A board with one city has no grip, and neither has one that somebody else shared.

## Choosing

| | How |
| --- | --- |
| Mouse | Click or drag anywhere over the hours |
| Touch | Tap an hour, or drag the ruler. Sliding over the hours scrolls them |
| Keyboard | On the handle: arrows 15 min, Page Up and Down 1 h, Home and End |
| Typing | "3pm in Lisbon", below |

Moving the moment must not draw the dots again. A browser test watches for it.

As the moment enters another hour, the dot of that hour gives a small jump in every line. When
the hour starts to work for everyone, its number turns yellow and dots fly from it. While it
goes on working, nothing else flies.

## The box

It reads a city, a time, a date, or any mix, in English. Numbers may be written as in other
countries too: `15h`, `15h30`, `15:30`, `3pm`, `24h`, `3/4`, `+2h`. Code: `src/ask/`.

1. A city alone is offered to be added, or shown if it is already there. The short names
   of a zone count as its best known city: "3pm EST", "3pm ET", "3pm Central". One that
   names two places offers both, and first the one in the country of the home city: `PT`
   is Portugal in Lisbon, and Los Angeles in New York.
2. A time with a city is converted. Without a date it is the one inside the day on the
   screen; with a date, the date is that city's. "Tomorrow" is too: at 22:00 in São
   Paulo it is already the 31st in Tokyo, and tomorrow there is the 1st.
3. A time without a city belongs to the home city. A date without a time means noon.
4. `3/4` follows the order of the browser's language and region, whichever it is, unless
   only the other makes sense: in Brazil it is 3 April.
   A date without a year is the next one to come, and so is "the 15th".
   **What is said twice has to agree.** "Friday, 8/1" is one day, and in "Fri 1/8" the
   weekday tells which number is the month. "Today, Friday" on a Wednesday and "friday the
   13th" before a Wednesday 13 get no answer. In "tomorrow, Thursday" the weekday may also
   tell that tomorrow is the one here, and not the one of the city.
5. "Wednesday" said on a Wednesday is today, and "next Wednesday" is not.
6. Digits are what they say: `24h` is the midnight that ends the date, and `0h`, `00:00`
   and `12am` the one that starts it. **The words are the end of the day**: "midnight",
   "12 midnight" and "12 at night" are 24:00 of the date. Without a date they end the day
   that it is in that city, or the one chosen on the screen, so "midnight in New York" and
   "today at midnight in New York" are the same, and still to come. "31/12 midnight" is
   the New Year. "12:30 at night" is half an hour after that.
   With "at night", 5 to 11 are the evening, and 0 to 4 stay as typed. "1am tonight" gets no
   answer: it is said of tomorrow, and written as today.
7. "In 2 hours", "in 1h30", "in half an hour" and "+2h" count from now, and "2 hours ago"
   and "-2h" back from it. The dash of "-15h Lisbon" is the one of a list.
8. A time or date that does not exist ("25h", "15am", "31/2") is said to not exist. It
   is never rounded to one that does.
9. The name of a city is never read as a date, whatever it has inside: Jan Mayen,
   Montreal, Marrakesh. A test runs every name in the catalog.
10. A time the clock jumps over moves forward and says so. One that happens twice takes
    the first and offers the second.
11. "What time is it in Lisbon now" leaves the chosen moment.
12. A city that was asked about and is not on the board gets a temporary line, with a
    button to keep it. It does not count for the yellow. When it joins the board by
    another way, such as another tab, the temporary line goes away. On a shared board, a
    city that is only compared takes the focus and the screen to its line.
13. `/` jumps to the box. Enter takes the first suggestion, and arrows walk the list.
14. A country typed in full goes after a city of exactly that name and before the names
    that only begin like it: "India" is Delhi, and not Indianapolis. What people call it
    counts too (`UK`, `USA`, `Holland`), but only as a whole word.
15. A city may come with its own country, state or alias: "Paris, France", "São Paulo -
    SP", "Lisbon in Portugal". With any other place after it there is no answer: "Paris,
    Texas" is not in France.
16. **A sentence it does not understand gets no answer.** The hour of a city that nobody
    named is worse than "nothing found". So next to a time or a date a city needs its
    whole name, alias or country, or one still being typed: five letters and two thirds
    of it. "3pm Lisbo" is Lisbon, but "15 min" is not Minneapolis and "3pm Diego" is not
    San Diego. After "in" a place comes next, so there three letters are enough: "3pm in
    lon" is already London. A city alone is guessed from its first letters too, because the
    list converts nothing. "3pm at home" is the home city. "Reunion 3pm" is a gathering
    before it is an island, so the home city goes first and Réunion second.
17. Nicknames count as names, with or without their accents and marks, and go before
    everything else: the whole nickname is taken out before the rest is read, so "Monday
    team" is not a Monday. It is not taken out of a date or an hour: "June 5" and "3 pm"
    are what they say, even with a line called June or PM.
18. The marks around the words change nothing: "Lisbon: 3pm.", "3pm (Lisbon)".

## Working with everything

* No mouse needed, no keyboard needed, and nothing but the hours scrolls sideways at
  320 px.
* The focus never falls off the page: when a button goes away with the click, it moves on
  to the line or the handle that the click was about. When a shared board hides that line,
  it moves to the first one on the screen, and a notice says what happened. A button that
  stops working under the focus, such as the arrow at the last date, keeps it.
* It moves before the next key can arrive, so nothing typed goes to the wrong place.
* The X of a notice gives the focus to the handle when it was pressed on a keyboard. After
  a mouse or a finger it stays on the page and nothing scrolls: there the arrows and Page
  Down are for reading on, and not for choosing an hour.
* With the browser's own font size at 200%, the date is whole and nothing but the hours
  scrolls sideways on a 390 px screen.
* Alt, Ctrl or Cmd with an arrow on the handle is left to the browser.
* On a phone, a notice whose text does not fit beside its button gives the text the whole
  width, with the button and the X together in the row below.
* The code that drags the lines comes a moment after the board. The arrows on the grip and
  the buttons in the panel of the city do the same without it.
* When another tab or the account removes the city of the open panel, the panel closes and
  the focus goes to the line of the person's own city. It does not open again if the city
  comes back.
* The settings, the panel of a city and sharing load after the board, on their own. When
  they cannot, the board stays, the person hears what to do, and each panel they open
  tries again.
* What reads the box loads after the board too, or as soon as somebody goes to the box.
  Nothing typed before it arrives is lost: the options appear, and an Enter that was
  already pressed counts once, unless the text changed since. When it cannot load, the
  person hears it and the next letter tries again.
* First load: 160 KB compressed, fonts included. A browser test measures it.
