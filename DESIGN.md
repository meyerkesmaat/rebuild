# Rebuild design system

The rules every screen follows. Read this before adding or changing UI, and update it when a rule changes.
The tokens live at the top of `src/styles.css`; this file says how to use them.

## 1. Principles

1. **Calm, black and white.** The app is ink on paper (or paper on ink in dark mode). Colour is rare, so it means something.
2. **Each thing is said once.** If the Today list says "Weigh in", no second card says it. Before adding a card, check whether an existing one already covers it.
3. **The number first.** A card leads with the one number or action that matters. Settings, explanations and history sit one tap away.
4. **Built for the gym.** One hand, sweaty fingers, a glance between sets: big targets, short words, no precision tapping.
5. **Nothing moves without a reason.** Motion confirms an action or shows where something went. It never decorates.

## 2. Colour

All colours come from tokens in `src/styles.css`. Never write a colour value in a component.

| Role | Tokens | Use it for | Never for |
|---|---|---|---|
| Ink and paper | `--ink`, `--bg`, `--surface`, `--field`, `--line`, `--muted`, `--soft`, `--accent`, `--on-accent` | Everything by default: text, cards, buttons, the selected state | |
| **Progress (green)** | `--signal`, `--signal-soft`, `--signal-ink`, `--on-signal` | Something is done or got better: a logged set, a finished row, a full progress bar, a new record, a streak, a milestone | Labels that merely describe ("recap", "connected", "suggested"), decoration, links |
| **Attention (orange)** | `--warn`, `--warn-soft` | Something needs you: fatigue, a missed workout, a pain flag, a paused estimate, a failed update | Neutral information such as "deload" or "first time" |
| **Error (red)** | `--bad`, `--bad-soft` | Destructive actions, real errors, the count badge on the Home tab | Warnings (use orange) |
| Glass | `--glass*` | The floating tab bar, the top bar, the pull-to-refresh spinner | Cards |

- A screen should show **at most one orange element** at a time. Home's alert line exists for this.
- Text on a soft colour uses its ink partner (`--signal-ink` on `--signal-soft`, `--warn` on `--warn-soft`). White text on full green is only for icons such as the ✓.
- Text contrast is at least 4.5:1 (3:1 for text of 18 px and up, and for icons). **Never dim a whole card with `opacity`** to make it quiet; use `--muted` for its text.
- Every colour must work in light and dark. Check both.

## 3. Type

Inter. Eight sizes, nothing in between:

| Token | Size | Use |
|---|---|---|
| `--t-xs` | 11.5 px | Eyebrows, captions, pills, the smallest allowed text |
| `--t-sm` | 13 px | Secondary lines, small buttons, links, helper text |
| `--t-body` | 15 px | Body text and list rows |
| `--t-md` | 17 px | Card headings (`h2`), inputs, primary buttons |
| `--t-lg` | 21 px | The key number on a small card |
| `--t-xl` | 28 px | The key number on a main card (`.big`) |
| `--t-display` | 34 px | The page title |
| `--t-num` | 38 px | The number-pad display |

- Three weights: **600** (labels), **700** (emphasis, buttons, headings), **800** (page titles and key numbers). Not 400 for UI text, never 900.
- Numbers that change or line up use `font-variant-numeric: tabular-nums`.
- Sentence case everywhere. The only capitals are eyebrows and group headings (`.eyebrow`, `.group`), set in `--t-xs` with letter-spacing.
- Inputs are `--t-md` or larger. Smaller text makes iOS zoom the page.

## 4. Shape and space

| Token | Radius | Use |
|---|---|---|
| `--r-sm` | 12 px | Fields, set rows, small tiles, thumbnails |
| `--r-md` | 14 px | Boxes inside a card (stats, notes, lists) |
| `--r-lg` | 18 px | Cards |
| `--r-xl` | 24 px | Bottom sheets |
| `--r-pill` | full | Buttons, pills, chips, the tab bar, switches |

- Spacing steps: 4, 6, 8, 10, 12, 14, 16 px. Cards have 14–16 px padding and sit 14 px apart. Rows inside a card are 8–10 px apart.
- The page has 16 px side margins and a 560 px maximum width.
- Cards are flat: a 1 px inner line (`inset 0 0 0 1px var(--line)`), no drop shadow. Shadows are only for things that float (timer, sheets, tab bar).

## 5. Touch

- A tap target is about **44 px** in its smallest dimension. Small controls (text links, the (i), small buttons, steppers) keep their look and get an invisible margin through `::after` (see "Tap targets" in `styles.css`). New small controls must do the same.
- The switch uses `::after` for its knob, so its margin is on `::before`.
- Keep 14–16 px between neighbouring text links so their margins don't fight.
- Number entry uses the in-app number pad (`NumInput`), not the iOS keyboard. Weights use the wheel.
- Text can't be selected anywhere except in typing fields (`user-select: none` on `body`), so a long press never brings up the iOS selection handles.
- Every sheet can be closed three ways: the × in its sticky top strip, a swipe down on that strip, or a tap outside. Content in a sheet keeps its full height and the sheet scrolls.
- A ring or highlight on something inside a clipped or scrolling container is drawn inside it (`box-shadow: inset`), never with `outline`, which gets cut off.
- Every tap that changes something gives a haptic: `tick` for selection, `tap` for an action, `success` for completing, `warning` for a flag.

## 6. Components

Use these before inventing something new.

| Need | Use | Notes |
|---|---|---|
| A block of content | `.card` | One purpose per card. Heading `h2`, optional status pill on the right. |
| The main action | `.btn` | One per card at most. |
| A secondary action | `.btn.ghost`, `.btn.sm` | |
| A minor action in text | `.link`, `.link.mut` | For "How?", "Timeline", "Show all". |
| A status word | `.pill` (neutral), `.pill.ok` / `.pill.up` (progress), `.pill.warn`, `.pill.bad` | Neutral unless it really is progress or a warning. |
| Two to four exclusive choices | `Seg` | |
| On or off | `Switch` | Label on the left, one line. A second line only when the label can't explain it. |
| Pick several | `.tag` with `.pick`, `.daypick` | Selected = ink on paper inverted. |
| A number | `NumInput`, `WeightWheel` | |
| Rarely needed detail | `Expand` (a fold-out row), or a button that opens a `Modal` sheet | Settings and explanations go here, not on the card. |
| Something that wants attention | Add it to `src/ui/alerts.tsx` | Never a new card on Home. One line, opens on tap. |
| Something to do today | Add a row to `todayState` in `src/lib/todo.ts` and its view in `src/ui/today.tsx` | The tab badge counts from the same list. |
| An explanation of a feature | `useHint(used)` | Shown until the feature is used, then behind the (i). |
| A list that can get long | Show 5, then a "Show all" link | |
| A sheet | `Modal` | Renders at the page root; swipe down or tap outside to close. |

## 7. Screens

- **Five tabs:** Home, Workout, Body, Progress, Settings. No sixth.
- **Page header:** the title (`Title`), then at most one line of context. The compact title bar takes over once the big title has scrolled away.
- **Home** answers "what do I do today?": greeting, one alert line, the Today list, the week, the weight trend. About one and a half screens. New information goes into one of those, not next to them.
- **Workout** must show the first exercise on the first screen. Done exercises fold to one quiet line; the current one has the outline and the "Now" label.
- **Settings** is grouped under small capital headings (Program, Preferences, Connections, App). Reference text lives in fold-out rows.

## 8. Words

- Plain, short, second person. "Weigh in", not "Please enter your body weight".
- A label is 1–3 words. A helper line is one sentence. A card has at most two lines of running text; more goes behind a tap.
- Say what happens, with the number: "Do the full session (about 45 min)".
- Units are always shown and consistent: kg, kcal, g, cm, min. Thousands with a comma: 2,700.
- No exclamation marks except the one celebration ("New records!").
- Ranges use an en dash (8–10). No em dashes in the interface.

## 9. Motion

- Durations: 80–150 ms for press feedback, 200–280 ms for things that open or move, up to 1 s only for progress filling in.
- One easing for entrances: `cubic-bezier(.2, .8, .2, 1)`. Springs only for things the finger drags or drops (sheets, the tab pill).
- Home's cards rise in once per app launch, never on every tab switch.
- Everything respects "Reduce Motion".

## 10. Before shipping a UI change

1. Phone width (375 px), light and dark.
2. No text under 11 px, no contrast under 4.5:1, nothing wider than the screen.
3. Only token sizes, radii and colours. No new font size or radius without adding it here first.
4. Green only where something is done or improved; at most one orange element on the screen.
5. Did it add words to a screen? Then something else moves behind a tap.
