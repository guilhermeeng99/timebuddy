# Preferences

Code: `src/preferences/`. They sync with the account ([sync.md](sync.md)).

| Setting | Values | Starts as |
| --- | --- | --- |
| `theme` | `light`, `dark`, `system` | `light`, for everybody |
| `clock` | `h24`, `h12` | what the browser's region uses |
| `workingHours` | `start` 0 to 23, `end` 1 to 24 | 9 to 17 |
| `showSeconds` | yes or no | no |

The settings also show which city is the person's own, with a button to change it. That is part
of the board, and its rules are in [board.md](board.md) and [screen.md](screen.md).

## Rules

1. **Working hours are one pair for all cities**, each on its own clock. They decide
   the size of every dot and the yellow on the ruler.
2. They may cross midnight (22 to 6) and last at most 16 hours. Choosing another start
   moves the end along, so the day keeps its length.
3. One hour before and one hour after count as "almost". 23:00 to 7:00 is late night,
   unless somebody works then.
4. A stored value that makes no sense costs only that setting.
5. A change shows at once and is saved at once.
6. **There is no language to choose**: the app is in English. A `language` saved while there
   was one, in the browser or in the account, is ignored, and the settings beside it are
   kept.

## From the Flutter app

Read once, when there are no new preferences, and saved at once under the new key when
they say something: the script that sets the theme before the first paint only knows that
one. Colour palettes, the language and the first day of the week no longer exist.

"System" was also what the old app wrote by itself, so it only counts as a choice when
the person had changed some setting (revision above 0). Otherwise they get light.
