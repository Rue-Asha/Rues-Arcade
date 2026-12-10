## MODIFIED Requirements

### Requirement: Round status in the play header
Each game SHALL supply `status(state)`: the parts of its round status and a progress fraction, or no progress. The play
and demo headers SHALL render the parts joined by " · " in the game's UI font (Sora, or Alegreya Sans inside Blood on
the Clocktower; never Press Start 2P) and, when progress is given, a thin line in the game colour filled to that
fraction; no Screen SHALL render its own round label. The formats SHALL be:
Imposter "Runde n" without progress; Wavelength Versus "Runde r / R · <Team>", Koop "Runde r / R · Zug t / T"; Codes
"Runde r / R · <Aufdecken | Spiel | Rundenergebnis>"; What Rhymes with Duck "Ziel T Punkte" with progress = the
leading score / T, clamped to 1; Most
Likely To "Runde r / R · Team k / n"; Family Feud "Runde r / R · <Duell | Tafel | Stehlen | Ergebnis>" and in sudden
death "Stichfrage · <step>"; Blood on the Clocktower without progress: "Aufbau" during setup, "Rollen · Platz s / N"
during the role reveal, "Nacht k · a von N leben" at night, "Tag k · a von N leben" from dawn to the end of the day,
and "Spielende" once the game is over. At game over a game with rounds SHALL read "Runde R / R". Progress SHALL be
r / R, and 1 at game over and in sudden death. On a 390px phone the header SHALL wrap without horizontal scroll.

**Reason**: Scenario dropped: "Header wraps on a phone": header wrap and 44 px targets are geometry only (S10, S14).

#### Scenario: Round status per game
- **WHEN** `status` is computed for each game in a mid-game state, at game over, for Wavelength in Versus and Koop, and for Feud in sudden death
- **THEN** each returns the parts and progress of the formats above, Imposter with no progress
- **proof:** unit

#### Scenario: Last round fills the progress line
- **WHEN** `status` is computed in the last round of Wavelength, Codes, Most Likely To and Family Feud, and at their game over
- **THEN** the progress is 1 in each case
- **proof:** unit ("Scenario: Round status per game")

#### Scenario: Duck progress follows the leading score
- **WHEN** Duck `status` is computed with target 10 for top scores 0, 4 and 12 (a score past the target after the last word)
- **THEN** the parts read "Ziel 10 Punkte" and the progress is 0, 0.4 and 1
- **proof:** unit

#### Scenario: Status and progress in the header
- **WHEN** a Most Likely To session in round 2 of 5 with the first of two teams on turn is opened at `/spielen`
- **THEN** the header reads "Runde 2 / 5 · Team 1 / 2" in Sora, a progress line in `--most-likely` is filled to 40%, and no element inside the stage reads "Runde 2 / 5"
- **proof:** e2e

#### Scenario: Status without a total has no progress line
- **WHEN** an Imposter session in round 2 is opened at `/spielen` and in the demo
- **THEN** each header reads "Runde 2" and shows no progress line
- **proof:** e2e

#### Scenario: Clocktower status per phase
- **WHEN** Blood on the Clocktower `status` is computed for 8 players in setup, at the reveal of seat 3, in night 2 with 7 alive, on day 2 with 6 alive and at the end
- **THEN** the parts are ["Aufbau"], ["Rollen", "Platz 3 / 8"], ["Nacht 2", "7 von 8 leben"], ["Tag 2", "6 von 8 leben"] and ["Spielende"], each with no progress
- **proof:** unit
