## MODIFIED Requirements

### Requirement: Codes round result and Endstand
Rundenergebnis SHALL show the shared Outcome (design-system "Round outcome") with the points and the team, or
"Übersprungen" with "+0", and the word, with "Nächste Runde", or "Zum Ergebnis" after the last round. Endstand SHALL show
the winner team(s) as the stage hero, "Unentschieden" when several share the top score, "Nochmal spielen" in the action
row, and the ranked list as the one final Scoreboard in the rail; the rematch SHALL keep the teams, reset the scores and
pick a new random opener.

#### Scenario: Full Codes game
- **WHEN** 4 players in 2 teams play 1 round in which the first team misses and the second guesses
- **THEN** the result shows "+2", the second team and the word, "Zum Ergebnis" leads to the Endstand naming the second team as winner in the stage, with the ranked list in the rail
- **proof:** e2e

#### Scenario: Codes skipped round result
- **WHEN** a Codes round is skipped after three misses
- **THEN** the result shows "Übersprungen", "+0" and the word, and no team's score changed
- **proof:** e2e

#### Scenario: Codes tie shown as Unentschieden
- **WHEN** 2 teams play 2 rounds and each round the opening team guesses on the first attempt
- **THEN** the Endstand shows "Unentschieden" with both teams at 3 points
- **proof:** e2e

#### Scenario: Codes rematch keeps the teams
- **WHEN** the rematch is started from the Endstand
- **THEN** a new game starts with the same teams and players, all scores 0, round 1, and the opener drawn from the RNG
- **proof:** unit

### Requirement: Codes look and copy
Codes SHALL have its own colour token, tile badge, tile and start-banner art (motif `codes`), the shared crew and
rings art in lobby and play, and all its screens SHALL pass the arcade look rules. Its copy SHALL be neutral
German with no "!" and no emoji.

**Reason**: Not covered by a scenario: "all screens pass the arcade look rules" has no scenario: the look walk is cut (S10); overflow and contrast are in "Layout and accessibility smoke".

#### Scenario: Codes art on tile and start screen
- **WHEN** Home and the Codes start screen are opened
- **THEN** the Codes tile and start banner each hold `data-motif="codes"` art with at least one drawn shape, in `--codes` colours, aria-hidden and without pointer events
- **proof:** e2e

#### Scenario: Codes copy reads neutral
- **WHEN** a full Codes game is played and every visible text is collected
- **THEN** none contains "!" or an emoji
- **proof:** e2e
