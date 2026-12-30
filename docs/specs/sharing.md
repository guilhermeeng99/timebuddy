# Sharing

Three ways to pass a moment on. Code: `src/share/`.

## Link

`…/app/#c=sao-paulo.lisbon.tokyo&t=2027-03-04T15:00Z`

1. The cities are catalog codes, home first. A city outside the catalog goes as
   `~zone~label`. The moment is in UTC, and left out when the person chose none.
2. It all sits after `#`, which browsers do not send to the server.
3. **Nicknames never go in a link.** They name people, and a link travels.
4. **A link never replaces a board.** It opens as a preview that can be added to the
   person's own board or left. Adding keeps their home and skips what they have. When
   they do not all fit, the ones that do are added, the others are named and the preview
   stays. In a preview, typing a city only compares with it.
5. A code nobody knows is skipped. A link with nothing readable opens the person's own
   board and says that it arrived incomplete.
6. A moment outside what the zone table covers is left out, and the cities still open.
7. When the browser does not let us copy, the link appears to be copied by hand.

## Text

One line per city: `Lisbon: 15:30 (Thu, 4 Mar)`. Zones we do not know are left out:
there is no hour to give. The year is written when it is not this one.

## Calendar

A Google Calendar address or an `.ics` file, with a title, a length and the text above
as the description. Both carry the instant in UTC, so the calendar does its own
conversion and nobody depends on ours.
