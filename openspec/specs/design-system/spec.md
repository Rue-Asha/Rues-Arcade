# design-system Specification

## Purpose
TBD - created by archiving change party-games-rebuild. Update Purpose after archive.
## Requirements
### Requirement: Arcade-Abend tokens
The app SHALL style every screen outside Blood on the Clocktower's routes (`/spiele/clocktower` and everything below it)
from one set of CSS tokens taken from the A1 · Arcade-Abend artboard
(`design/look-A1-P2-arcade-abend.dc.html`): ground #111234, primary #6bd672, Imposter #eb616d,
leader-gold #f4c34a, Wavelength #38ccc8, Sora for UI, Press Start 2P for the logo letter and scores only. Each
further game SHALL get its own colour token with `-ledge` and `-tint` companions: Codes (violet, about #9d8cff),
Duck (orange, about #ff9f43), Most Likely To (pink, about #f27bc4) and Blood on the Clocktower (`clocktower`, blood
red distinct from `--imposter`, about #e0645a, used for its Home tile and badge).
The UI SHALL be German. Every screen outside Blood on the Clocktower's routes SHALL be dark only; Blood on the
Clocktower's own theme (requirement "Look of Blood on the Clocktower") is the only place with a light (parchment)
variant. WCAG's inactive-control contrast exemption applies to disabled buttons and form controls only, not to locked
tiles or other greyed-out content.

#### Scenario: Text contrast meets 4.5:1
- **WHEN** every text/background token pair used by the components is evaluated
- **THEN** each pair has a contrast ratio of at least 4.5:1
- **proof:** unit ("listed token pairs meet 4.5:1")

#### Scenario: Look approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of Home, Spieler, a game start screen, a reveal and a scoreboard at 390px and 1280px
- **THEN** Rue approves the look as Arcade-Abend
- **proof:** manual (visual judgement at Gate 2, on the verifier's screenshots)

#### Scenario: Clocktower colour meets contrast
- **WHEN** the token contrast pairs are evaluated with `clocktower` and `clocktower-tint`
- **THEN** ink on `clocktower`, `clocktower` on surface, and every text token on `clocktower-tint` reach at least 4.5:1
- **proof:** unit

### Requirement: Shared components
The design system SHALL provide: button with press state (sinks into its 5px ledge), game tile, card,
scoreboard, lives, modal, hold-to-view, coach tip, pager, and the in-game pieces the game screens compose: game frame
(stage card and rail), handoff, reveal, outcome and winner. The button SHALL come in the variants primary, secondary,
ghost, danger (red, `--imposter` with `--imposter-ledge`, ink text) and warning (orange, `--duck` with
`--duck-ledge`, ink text), and in an icon-only square form (as wide as it is high, an SVG icon as content, its
accessible name given as a label) usable with any variant. Interactive controls SHALL have touch targets of at
least 44×44px.

#### Scenario: Hold-to-view reveals only while held
- **WHEN** a player presses and holds the hold-to-view control, then releases it
- **THEN** the hidden content is visible while held and hidden again after release
- **proof:** e2e

### Requirement: Responsive layout
Every main screen SHALL be designed for phone (390px) and desktop (≥1280px) without an empty desktop, and
all main screens SHALL follow one alignment rule.

#### Scenario: No horizontal scroll on phone
- **WHEN** each core page (Home, every game's start page, one play screen per game, the Spieler page and the Inhalte pages) is rendered at 390px width and at 1280px width
- **THEN** the document does not scroll horizontally
- **proof:** e2e ("Scenario: Core pages do not scroll sideways")

### Requirement: Motion
The app SHALL animate screen and phase transitions, give juicy press feedback, count scores up, and play a
per-phase reveal animation, using transform/opacity only. Every motion added after the motion tokens SHALL take its
easing and duration from them: `--ease-in` (cubic-bezier(0.5, 0, 0.75, 0)), `--ease-pop` (cubic-bezier(0.34, 1.56,
0.64, 1)), `--dur-out` (0.18s), `--dur-in` (0.42s) and `--dur-hero` (0.56s), defined in `src/app.css` `:root` next to
`--ease-out` and `--dur` and mirrored in `src/lib/ui/tokens.ts`. Motion SHALL never block input. Under
`prefers-reduced-motion: reduce` every Svelte transition and every Web Animations call SHALL take duration 0 or not
run, because the global CSS rule does not reach them; the ambient decoration rule stays as it is.

#### Scenario: Motion never blocks input
- **WHEN** a player taps a control while a transition is running
- **THEN** the tap is handled immediately
- **proof:** e2e ("Scenario: Primary action dispatches during a transition")

#### Scenario: Motion tokens in CSS and tokens.ts
- **WHEN** `src/app.css` and `tokens.ts` are read
- **THEN** `:root` defines `--ease-in`, `--ease-pop`, `--dur-out`, `--dur-in` and `--dur-hero` with the values above, and `tokens.ts` holds the same values
- **proof:** unit

#### Scenario: Reduced motion zeroes every motion helper
- **WHEN** `prefers-reduced-motion: reduce` is reported and each motion helper (rise, phase out, pop, sunburst turn, fault, winner burst) is called
- **THEN** each Svelte transition returns duration 0 and no Web Animations call is made
- **proof:** unit

#### Scenario: Phase motion approved on a real device
- **WHEN** Rue plays a few phases of each game on a phone and a desktop browser
- **THEN** Rue finds the out/in transitions, reveals, score count-ups and winner burst lively but not in the way
- **proof:** manual (motion feel is a visual judgement that screenshots cannot carry, at Gate 2)

### Requirement: Decoration "Spielbrett"
The app SHALL decorate its main screens with flat geometric inline-SVG illustrations built from each game's
own shapes (mock: `design/deco-1-spielbrett.html`), colour only as lines and small fills on tint backgrounds:
Home banner (board-grid pattern, Wavelength dial with bands, tilted Imposter mask card, dashed lock pieces) and
tile art (Imposter: a row of masks, the odd one lifts; Wavelength: a dial with rings; "Bald" tiles: a dashed
corner); per-game start banners (Wavelength: a large dial labelled "Kalt" and "Heiß"; Imposter: the mask row);
a lobby banner with a teams/players motif; and faint rings or arcs behind the play screens that never compete
with the game content. A game without its own art SHALL get a neutral fallback. Decoration SHALL be
`aria-hidden`, SHALL never take pointer events, and SHALL load no external assets. Ambient motion (dial needle
sweep about 7 s, mask lift) SHALL run permanently, play included, on transform/opacity only, and SHALL be off
under `prefers-reduced-motion: reduce`. Press Start 2P SHALL stay limited to the logo and scores.

#### Scenario: Decoration is hidden and never takes pointer events
- **WHEN** any decorated screen is rendered
- **THEN** every decoration element is `aria-hidden="true"` with `pointer-events: none`, and a tap at the centre of each visible control reaches that control
- **proof:** e2e

#### Scenario: Game without its own art gets the neutral fallback
- **WHEN** the motif is looked up for a slug that has no art of its own, for tile, start and play
- **THEN** the neutral motif is returned, while Imposter and Wavelength get their own motifs
- **proof:** unit

#### Scenario: Decoration loads no external assets
- **WHEN** each core page (Home, every game's start page, one play screen per game, the Spieler page and the Inhalte pages) is opened
- **THEN** every request the page makes goes to the app's own origin
- **proof:** e2e ("Scenario: Core pages load nothing from other origins")

#### Scenario: Decorated screens approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of Home, both start screens, the lobbies, the play screens and Koop game over at 390px and 1280px
- **THEN** Rue approves the decoration as the chosen "Spielbrett" variant, with the desktop width used
- **proof:** manual (visual judgement at Gate 2, on the verifier's screenshots)

### Requirement: Neutral copy
The app SHALL keep all copy added with the decoration, the start-screen box, the tile pitches and Wavelength
Koop (banners, pitches, card descriptions, mode switch, Koop rating) neutral and grown-up: plain description, no
exclamation marks, no puns, no "Spieleabend"-style slogans.

#### Scenario: New copy has no exclamation marks
- **WHEN** the banners, tile pitches, "Mehr zu" box, Wavelength mode switch and Koop game-over texts are read from the template text, attributes and string literals behind them
- **THEN** none contains "!" and none contains "Spieleabend"
- **proof:** unit

#### Scenario: New copy reads neutral and grown-up
- **WHEN** Rue reads the new copy on the verifier's screenshots
- **THEN** Rue finds no puns or slogans and approves the tone
- **proof:** manual (tone is a judgement call, at Gate 2, on the verifier's screenshots)

### Requirement: Look of the new games
Codes, What Rhymes with Duck and Most Likely To SHALL each get the full look of Imposter and Wavelength: colour
token with ledge and tint, a tile badge icon drawn as inline SVG, own art for tile and start banner (motifs
`codes`, `duck`, `most-likely`) under the existing decoration rules (aria-hidden, no pointer events, no external
assets, ambient motion on transform/opacity only and off under reduced motion), and the shared crew art in the
lobby and rings behind play.

#### Scenario: New game colours meet contrast
- **WHEN** the token contrast pairs are evaluated with the three new colours and tints
- **THEN** ink on each new colour, each new colour on surface, and every text token on each new tint reach at least 4.5:1
- **proof:** unit

#### Scenario: New games get their own motifs
- **WHEN** the motif is looked up for codes, duck and most-likely at tile, start, lobby and play
- **THEN** tile and start return `codes`, `duck` and `most-likely`, lobby returns `crew` and play returns `rings`
- **proof:** unit

#### Scenario: New tiles carry their own badge
- **WHEN** Home is opened
- **THEN** the Codes, Duck and Most Likely To tiles each show an SVG badge that differs from the fallback badge and from each other
- **proof:** e2e

#### Scenario: New games' screens approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of every new screen of Codes, Duck and Most Likely To at 390px and 1280px
- **THEN** Rue approves their look, art and desktop use of width as consistent with Imposter and Wavelength, and the copy as neutral
- **proof:** manual (visual and tone judgement at Gate 2, on the verifier's screenshots)

### Requirement: Look of Family Feud
Family Feud SHALL get the full look of the other games: a colour token `feud` (blue, about #5b9dff) with `-ledge`
and `-tint` companions, a tile badge icon drawn as inline SVG, its own art for tile and start banner (motif
`feud`, a board of ledge tiles) under the existing decoration rules (aria-hidden, no pointer events, no external
assets, ambient motion on transform/opacity only and off under reduced motion), and the shared crew art in the
lobby and rings behind play.

#### Scenario: Family Feud colour meets contrast
- **WHEN** the token contrast pairs are evaluated with `feud` and `feud-tint`
- **THEN** ink on `feud`, `feud` on surface, and every text token on `feud-tint` reach at least 4.5:1
- **proof:** unit

#### Scenario: Family Feud gets its own motif
- **WHEN** the motif is looked up for `family-feud` at tile, start, lobby and play
- **THEN** tile and start return `feud`, lobby returns `crew` and play returns `rings`, and `charade` still gets the neutral fallback
- **proof:** unit

#### Scenario: Family Feud tile carries its own badge
- **WHEN** Home is opened
- **THEN** the Family Feud tile shows an SVG badge that differs from the fallback badge and from every other game's badge
- **proof:** e2e

#### Scenario: Family Feud art on tile and start screen
- **WHEN** Home and the Family Feud start screen are opened
- **THEN** the Family Feud tile and start banner each hold `data-motif="feud"` art with at least one drawn shape, in `--feud` colours, aria-hidden and without pointer events
- **proof:** e2e

### Requirement: Phase transition
On every phase change the play and demo Stage SHALL keep the outgoing screen in the same grid cell as the incoming one
and fade and lift it out (opacity 1→0, translateY 0→−8px, `--dur-out` with `--ease-in`, at most 200ms) while the
incoming screen rises in (`rise`, `--dur-in`, starting about 60ms later), overlapping. From the moment it starts
leaving the outgoing node SHALL be `inert` and `aria-hidden="true"`, and SHALL hold no `data-demo` attribute. At most
one outgoing node SHALL exist at any time. A reload SHALL show the incoming screen only. Under reduced motion the
change SHALL be instant: no outgoing node on the next frame and no finite animation running. The incoming screen's
primary button SHALL dispatch on the first tap while the transition runs.

#### Scenario: Reload mid-game shows no outgoing screen
- **WHEN** a game is reloaded mid-phase
- **THEN** from the first frame the stage holds only the incoming node
- **proof:** e2e

#### Scenario: Outgoing screen carries no demo target
- **WHEN** a demo step changes the phase and the stage is sampled during the transition
- **THEN** exactly one `[data-demo="expected"]` element exists, it lies inside the incoming node, and tapping it advances the demo
- **proof:** e2e

#### Scenario: Primary action dispatches during a transition
- **WHEN** a phase change happens and the incoming screen's primary button is tapped while the transition runs
- **THEN** the tap dispatches at once and the following phase is shown
- **proof:** e2e

### Requirement: Pager
The shared `Pager` in `src/lib/ui` SHALL page a list that is loaded whole on the client: 6 items per page below
1024px viewport width and 12 from 1024px. While there is more than one page it SHALL show a navigation "Seiten" with
"Zurück", "Seite x von y" and "Weiter"; "Zurück" SHALL be disabled on the first page and "Weiter" on the last. With at
most one page of items no pager SHALL be shown. When the item count or the page size changes (a resize across 1024px),
a current page that would be empty SHALL clamp to the last page. A new page SHALL rise in, instantly under reduced
motion. Family Feud prep, Inhalte and "Gespeicherte Spieler" SHALL use it.

#### Scenario: Pager page count
- **WHEN** the page count is computed for 0, 6, 7, 12, 13, 26, 60, 91 and 247 items with 6 and with 12 per page
- **THEN** it is 1, 1, 2, 2, 3, 5, 10, 16, 42 with 6 per page and 1, 1, 1, 1, 2, 3, 5, 8, 21 with 12 per page
- **proof:** unit

#### Scenario: Pager hidden when one page holds everything
- **WHEN** an Inhalte list holds exactly 6 entries at 390px and exactly 12 at 1280px
- **THEN** all entries are listed and no "Seiten" navigation exists
- **proof:** e2e

#### Scenario: Pager navigates pages
- **WHEN** a list with several pages is on its first page, "Weiter" is tapped until the last page
- **THEN** "Zurück" is disabled on the first page, "Weiter" is disabled on the last, and the label counts "Seite x von y" along
- **proof:** e2e ("Scenario: Inhalte pages by width", "Scenario: Feud prep pages by width")

#### Scenario: Pager page clamps across 1024px
- **WHEN** the Codes Inhalte list of a fresh database is on page 10 of 16 at 390px and the viewport widens to 1280px
- **THEN** the pager reads "Seite 8 von 8"
- **proof:** e2e

#### Scenario: Feud prep keeps its paging
- **WHEN** the Feud prep pages, sorts and picks across pages through the shared Pager
- **THEN** it behaves as the Family Feud prep pages requirement says
- **proof:** e2e ("Scenario: Feud prep pages by width", "Scenario: Feud prep without pager for one page", "Scenario: Feud sort goes to page 1", "Scenario: Feud picks stay across pages")

### Requirement: In-game frame
Every in-game screen of every game, from the first handover to game over, SHALL use one frame: a stage card holding
exactly one hero and an action row at its bottom, and a rail (Scoreboard, order or teams) beside the stage card from
1024px viewport width, top-aligned with it, and below it on a phone. Feud's board and Duck's scoring SHALL sit in this
frame. Text and actions SHALL be left-aligned; only the hero is centred inside its card. The primary action SHALL lie
fully inside the first viewport at 390×844 and at 1280×800, except Duck's Wertung screen at 390×844, which MAY scroll to
its primary action and otherwise keeps the frame, the frame SHALL span at least 75% of the content width at
1280px, touch targets SHALL stay at least 44px, text contrast at least 4.5:1, and no screen SHALL scroll horizontally.

#### Scenario: In-game screens approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of every phase of every game at 390px and 1280px
- **THEN** Rue approves the stage and rail layout as one consistent frame that blends with Arcade-Abend
- **proof:** manual (visual judgement at Gate 2, on the verifier's screenshots)

### Requirement: Reveal
Every reveal — Imposter crew question and unmask, Duck word, Codes word, Feud question and Wavelength target — SHALL go
from a covered card to a reveal card with the shared burst (`--dur-hero`) and a single 20° turn of the sunburst behind
it; both animations are finite and run once. HoldToView behaviour SHALL stay as it is. Under reduced motion the reveal
SHALL be instant.

#### Scenario: Hold-to-view unchanged inside reveals
- **WHEN** a held word or target is viewed through HoldToView
- **THEN** it is visible while held and hidden after release, as before
- **proof:** e2e ("Scenario: Hold-to-view reveals only while held", "Scenario: Codes word visible only while held")

### Requirement: Round outcome
Every round result in Wavelength, Codes, Most Likely To and Family Feud SHALL use a shared `Outcome`: a verdict heading
and `+N` in Press Start 2P (`data-testid="points"`) counting up to the final value; the `+N` chip pops in
(`--ease-pop`). Zero points SHALL show "+0" in a muted miss style. Most Likely To gains the count-up. Under reduced
motion the final number SHALL show at once. The one exception is the Family Feud sudden-death result, which banks no
points: it SHALL show the verdict without a `+N` line.

**Reason**: Not covered by a scenario: the "muted miss style" of "+0" is CSS colour only and has no scenario (S10); "+0" and the verdict word stay.

#### Scenario: Outcome counts up to +N
- **WHEN** a round result with N > 1 points is shown with motion allowed
- **THEN** the verdict heading is shown, `[data-testid="points"]` first reads below "+N" and ends at "+N"
- **proof:** component ("Scenario: Outcome counts up to +N"); the e2e tests run under reduced motion and check the verdict and the final "+N" ("Scenario: Wavelength result uses the Outcome", "Scenario: Codes result uses the Outcome", "Scenario: Most Likely result counts up", "Scenario: Feud result uses the Outcome")

#### Scenario: Zero points show +0 as a miss
- **WHEN** a Wavelength turn scores 0 and a Codes round is skipped
- **THEN** each result shows "+0" next to its verdict ("Kein Punkt.", "Übersprungen")
- **proof:** e2e ("Scenario: Full Wavelength game", "Scenario: Codes skipped round result")

#### Scenario: Feud sudden-death result shows no points
- **WHEN** a Family Feud tiebreak question is decided
- **THEN** the verdict reads "Stichfrage entschieden" and no `[data-testid="points"]` is rendered
- **proof:** e2e ("Scenario: Feud tiebreak survey is recorded")

### Requirement: Scoreboard reorder
The Scoreboard SHALL sort its rows by score, ties in the given order, and when ranks change between the scores before
and after a result its rows SHALL move to their new places by transform (FLIP, `--dur-in`) and end in sorted order; with
no rank change no row moves. The row of the team or player whose turn it is SHALL carry a marker in the game colour.

#### Scenario: Scoreboard order is stable
- **WHEN** the Scoreboard order is computed for rows with ties, and the before/after orders are compared for scores that change no rank
- **THEN** tied rows keep their given order, and no row is reported as moving
- **proof:** unit

#### Scenario: Scoreboard marks the acting team
- **WHEN** a Codes round is in Spiel
- **THEN** exactly one Scoreboard row, the active team's, carries the acting marker
- **proof:** e2e

### Requirement: Game over
Every game over except Imposter's (Wavelength, Codes, What Rhymes with Duck, Most Likely To, Family Feud) SHALL show the
winner reveal as the stage hero with the game's replay control in the action row where the game has one ("Nochmal
spielen", Duck "Neue Runde"; Family Feud has none), and exactly one final Scoreboard in the rail. A tie for first SHALL
use the shared "Unentschieden" wording naming every tied winner; Wavelength Koop shows its total and rating as the
hero. The winner moment SHALL burst 10–14 decoration pieces in the game colour and gold once (finite, `aria-hidden`, no
pointer events); under reduced motion no pieces SHALL exist.

#### Scenario: Game over shows the winner in the stage and one Scoreboard in the rail
- **WHEN** each of the five games reaches game over at 1280px
- **THEN** the stage card holds the winner reveal and the replay control where the game has one, and the page holds exactly one Scoreboard, inside the rail
- **proof:** e2e ("Scenario: Wavelength game over uses the winner frame", "Scenario: Codes game over uses the winner frame", "Scenario: Duck game over uses the winner frame", "Scenario: Most Likely game over uses the winner frame", "Scenario: Feud game over uses the winner frame")

#### Scenario: Winner burst flies once
- **WHEN** a Wavelength Versus game ends with motion allowed
- **THEN** between 10 and 14 winner pieces exist, each `aria-hidden` with `pointer-events: none`, and a tap on "Nochmal spielen" reaches the button
- **proof:** e2e

#### Scenario: Tie for first keeps the shared wording
- **WHEN** a game ends with two teams or players sharing the top score
- **THEN** game over shows "Unentschieden" with both names
- **proof:** e2e ("Scenario: Tie for first shown as tie", "Scenario: Codes tie shown as Unentschieden", "Scenario: Duck tie at the top reads Unentschieden", "Scenario: Most Likely tie at the top reads Unentschieden")

### Requirement: Look of Blood on the Clocktower
Every Blood on the Clocktower route (start, lobby, explanation deck, play) SHALL use a dark old-world theme taken from
Rue's presentation, applied as tokens on `<html data-theme="clocktower" data-variant="night|day">`: the night variant
(ground about #100e14, text about #ece4d4, gold about oklch(0.78 0.11 75), blood red about oklch(0.62 0.16 25), good
blue about oklch(0.62 0.12 245)) and the day variant on parchment (about #e8dfcb with ink about #1c1714). The theme SHALL
redefine the shared tokens (`--ground`, `--surface`, `--raised`, `--text`, `--muted`, `--gold`, `--font-ui`,
`--font-data`, …) so shared components follow it, and add its own (`--good`, `--evil`, `--font-display`). Titles SHALL
use IM Fell English SC, body text Alegreya Sans, numerals IM Fell English, all self-hosted as latin woff2 files with
their OFL licence texts in `static/fonts/`; Press Start 2P SHALL NOT be used on any Blood on the Clocktower screen.
The start, lobby, deck, setup, reveal, night and end screens SHALL use the night variant, dawn and day screens the day
variant, and the change between them SHALL be animated (view transition or a finite opacity animation), instant under
reduced motion. Textures SHALL be CSS layers over a solid background colour, and every Blood on the Clocktower page SHALL
keep one continuous background tone over its full height in both variants: the decorative gradient layers stay fixed to
the viewport, so that no cut and no second shade appears below the first viewport. The theme SHALL be set before the first
paint so a reload shows no other theme first: the server renders `data-theme` and the night variant into `<html>`, and
on the play route a script in the page head sets the variant from the saved session before the first paint. All look rules SHALL hold in both variants: text contrast at least
4.5:1, touch targets at least 44px, no horizontal scroll at 390px, no request to another origin, ambient loops only on
transform/opacity and none under reduced motion. The Home tile SHALL carry its own inline-SVG badge and tile art, and
the start banner its own art (motif `clocktower`, a clock face), under the decoration rules; the lobby and the play
screens use the theme's own sky (motif `sky`, requirement "Clocktower atmosphere").

#### Scenario: Clocktower tokens meet contrast in both variants
- **WHEN** every text/background pair of the Clocktower night and day token sets in `tokens.ts` is evaluated
- **THEN** each pair reaches at least 4.5:1, and `app.css` defines the same values under `[data-theme='clocktower']` and `[data-theme='clocktower'][data-variant='day']`
- **proof:** unit

#### Scenario: Theme only on Clocktower routes
- **WHEN** `/spiele/clocktower`, its lobby, its `erklaerung` route and its play route are opened, and then Home and `/spiele/imposter`
- **THEN** the four Clocktower routes have `data-theme="clocktower"` on `<html>` with headings in IM Fell English SC and body text in Alegreya Sans, and Home and Imposter have no `data-theme`
- **proof:** e2e

#### Scenario: No theme flash on reload
- **WHEN** the raw HTML of `/spiele/clocktower` is fetched from the server
- **THEN** the served `<html>` tag already carries `data-theme="clocktower"` and `data-variant="night"`, and no `%arcade` placeholder is left in the page
- **proof:** e2e ("Scenario: Theme only on Clocktower routes")

#### Scenario: Clocktower fonts are self-hosted
- **WHEN** the Clocktower start screen is loaded
- **THEN** every font request goes to the app's own origin
- **proof:** e2e ("Scenario: Core pages load nothing from other origins")

#### Scenario: Day and night variants switch with an animation
- **WHEN** the last night screen of night 1 is left for dawn
- **THEN** `data-variant` changes from "night" to "day"
- **proof:** e2e

#### Scenario: Clocktower gets its own motif
- **WHEN** the motif is looked up for `clocktower` at tile, start, lobby and play
- **THEN** tile and start return `clocktower`, and lobby and play return `sky`; every other game still gets `crew` in the lobby and `rings` in play
- **proof:** unit

#### Scenario: Clocktower tile and start art
- **WHEN** Home and the Clocktower start screen are opened
- **THEN** the Clocktower tile shows an SVG badge that differs from the fallback and every other game's badge, and the tile and start banner each hold `data-motif="clocktower"` art with at least one drawn shape, aria-hidden and without pointer events
- **proof:** e2e

#### Scenario: Clocktower look approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of every Blood on the Clocktower screen at 390px and 1280px
- **THEN** Rue approves the theme as taken from her presentation, the parchment day screens and the use of desktop width
- **proof:** manual (visual judgement at Gate 2, on the verifier's screenshots)

### Requirement: Clocktower atmosphere
The Blood on the Clocktower lobby and every night-variant play screen SHALL show a night sky with stars and a moon, and
the dawn and day screens SHALL show a sun on a brighter, livelier parchment; the palette stays. The sky SHALL be inline
decoration (no external assets, no text) behind the content: aria-hidden, without pointer events, never on top of a
text or control, with ambient motion only on transform and opacity and none under reduced motion. It SHALL never lower
legibility: text contrast stays at least 4.5:1 and the existing text-size floors hold.

#### Scenario: Atmosphere approved
- **WHEN** Rue reviews the verifier's screenshots of the lobby, a night screen, dawn and the day grimoire at 390px and 1280px
- **THEN** Rue finds the lobby and nights visibly night-themed with stars and a moon, and the day subtly sunny and livelier, with nothing harder to read
- **proof:** manual (visual judgement at Gate 2, on the verifier's screenshots)

### Requirement: Clocktower transitions
Navigating from Home into a Blood on the Clocktower route and back out SHALL run a view transition that morphs colour
and background instead of a hard cut, and navigation between Blood on the Clocktower routes (start, lobby, deck, play)
SHALL be animated the same way. Where the browser has no View Transitions API the navigation SHALL happen plainly
without an error; under reduced motion no transition SHALL run. The browser's back button SHALL work as usual.

#### Scenario: Navigation without View Transitions
- **WHEN** `document.startViewTransition` does not exist and Home → Clocktower start → lobby is navigated
- **THEN** each page is shown, the theme attribute is set, and no page error is logged
- **proof:** e2e

#### Scenario: Back button leaves Clocktower
- **WHEN** Home → Clocktower start is navigated and the browser goes back
- **THEN** Home is shown without `data-theme`
- **proof:** e2e

#### Scenario: Transitions feel smooth
- **WHEN** Rue navigates Home → Clocktower → lobby → deck → back on a phone and a desktop browser
- **THEN** Rue finds the morph smooth and not in the way
- **proof:** manual (motion feel is a visual judgement, at Gate 2)

