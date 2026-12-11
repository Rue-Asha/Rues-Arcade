## MODIFIED Requirements

### Requirement: Game start screen layout
Each game's start screen SHALL open with a banner in the game's colour carrying the title, the letter badge,
the player range and the pitch. Below it, the start panel ("Weiterspielen" when a session is saved, the start
button "Los geht's", player and content checks) SHALL come first on phone and sit in the right column on
desktop (≥1024px), "So geht's" SHALL follow it on phone and fill the left column on desktop, and at the bottom a
box "Mehr zu <Spiel>" SHALL hold the cards the game has, each a link with a one-line description: Demo when the game
has a demo script, Inhalte when the game has a content pool, and Erklärung when the game has an explanation deck. A
game with a demo SHALL use its Demo card as the way to learn the game, and its line SHALL say so; a game with an
explanation deck SHALL use its Erklärung card for that. The route `/spiele/<slug>/erklaerung` SHALL exist only for a
game with an explanation deck; for every other game an old link to it gets the normal unknown-route 404, with no
redirect. All games SHALL use the same layout. The Demo card SHALL be the only way into a game's demo; the play header
offers no Demo (game-engine "Play header").

**Reason**: Scenario dropped: "Start panel first on phone, right column on desktop": panel, rules and "Mehr zu" order is geometry only (S10).

#### Scenario: Start banner carries title, badge and player range
- **WHEN** the Imposter start screen is opened
- **THEN** a banner shows the heading "Imposter", the badge "I", "3–12 Spieler" and the Imposter pitch
- **proof:** e2e

#### Scenario: Mehr-zu cards keep their targets
- **WHEN** the Imposter start screen is opened
- **THEN** the box "Mehr zu Imposter" holds exactly two links, "Demo" → `/spiele/imposter/demo?from=/spiele/imposter` with the line "Spiel per Demo lernen, mehrere Runden zum Mittippen" and "Inhalte" → `/spiele/imposter/inhalte` with its count line, no "Erklärung" link exists, and following "Demo" then "Demo beenden" returns to the start screen
- **proof:** e2e

#### Scenario: Old Erklärung link is not found
- **WHEN** `/spiele/imposter/erklaerung` is opened
- **THEN** the response status is 404, the normal not-found page is shown, and the URL is not redirected to the demo
- **proof:** e2e

#### Scenario: Inhalte card shows the real content count
- **WHEN** a fresh database holds 3 Wavelength spectra and the Wavelength start screen is opened
- **THEN** the Inhalte card reads "3 Spektren ansehen und bearbeiten"
- **proof:** e2e

#### Scenario: Los geht's opens the lobby
- **WHEN** the roster and content are sufficient and "Los geht's" on the start screen is tapped
- **THEN** the game's lobby is shown
- **proof:** e2e

#### Scenario: So geht's covers both Wavelength modes
- **WHEN** the Wavelength start screen is opened
- **THEN** the first "So geht's" rule reads "Gemeinsam oder in Teams: pro Zug ein Spektrum zwischen zwei Begriffen."
- **proof:** e2e
