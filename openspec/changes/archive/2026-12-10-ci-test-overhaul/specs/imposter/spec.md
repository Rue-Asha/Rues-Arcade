## MODIFIED Requirements

### Requirement: Imposter round flow
Imposter SHALL take 3–12 players. Each round draws a pair; one random player gets the imposter question, all
others the crew question; `{NAME}`/`{NAME2}` are filled with distinct random player names once per round. In the
reveal phase each player in turn holds to view their question; between players the screen shows
"Gib das Handy an <Name>". Then the crew question is shown to all, then the imposter is unmasked, then the next
round starts. Skip redraws the pair and restarts the reveal. There is no scoring; rounds repeat until the
players leave.

#### Scenario: Full Imposter round
- **WHEN** 4 players play a round from reveal through unmask to the next round
- **THEN** exactly one player saw the imposter question, all players then see the crew question, the unmask names that player, and a new round starts in reveal
- **proof:** e2e

#### Scenario: Hand-over between players
- **WHEN** a player finishes viewing their question in the reveal phase
- **THEN** the screen shows "Gib das Handy an <next player>" before the next question can be viewed
- **proof:** component

#### Scenario: Skip redraws and restarts the reveal
- **WHEN** Skip is used during the reveal
- **THEN** a different pair is drawn (when the pool has more than one) and the reveal restarts at the first player
- **proof:** unit

#### Scenario: Name placeholders filled with distinct names
- **WHEN** the drawn pair contains `{NAME}` and `{NAME2}` and there are 3 players
- **THEN** both are replaced with two different player names, the same for every player in that round
- **proof:** unit

### Requirement: Imposter who knows the prompt
A corner control "Wer kennt die Frage?" (HoldToView, corner) SHALL be rendered during a round from the hand-over
to the first player through every view phase and the crew phase until the crew question is revealed, and SHALL
show while held the names of the players of this round whose saved player is on the current pair's played-with list, in round order, or
"Noch niemand aus dieser Runde." when there is none. Guests and saved players outside this round SHALL never be
listed. Once the crew question is revealed, and in the unmask phase, the control SHALL not be rendered. The history
SHALL be fetched from `/api/imposter/played` once per deal (when a round starts or a skip deals a new pair), not on
every hand-over or phase change, so a later round of the same game shows what earlier rounds recorded. The demo
SHALL not show the control. On a phone (390×844) the control SHALL not push a phase's primary action below the
first viewport.

**Reason**: Scenarios dropped from this requirement: "Imposter control keeps the primary action in the first viewport" (first-viewport geometry only, S10).

#### Scenario: Imposter hold shows who of the round knows the prompt
- **WHEN** saved Alex and Bo and the guest Cleo play a pair whose list holds Alex and a saved player who is not in the round, and the host holds "Wer kennt die Frage?" at the first hand-over, then releases it
- **THEN** while held exactly "Alex" is listed; after release no name is shown
- **proof:** component

#### Scenario: Imposter hold with nobody of the round on the list
- **WHEN** a round of saved players plays a pair whose list holds only a saved player outside the round, and the host holds the control
- **THEN** "Noch niemand aus dieser Runde." is shown and no name
- **proof:** component

#### Scenario: Imposter control only until the crew reveal
- **WHEN** a round goes from the first hand-over through the view phases to the crew phase, the crew question is revealed and the unmask follows
- **THEN** the control is present at every hand-over, every view phase and the covered crew phase, and absent after "Crew-Frage aufdecken" and in the unmask phase
- **proof:** component

#### Scenario: Imposter control follows a skip
- **WHEN** with two pairs, one listing saved Alex and one with an empty list, the host holds the control, skips the pair and holds it again
- **THEN** one hold lists "Alex" and the other shows "Noch niemand aus dieser Runde."
- **proof:** component

#### Scenario: Imposter later round shows earlier records
- **WHEN** on a fresh server saved Alex, Bo and Cleo play round 1 of a pool of one pair past the crew reveal into round 2, and the host holds the control at round 2's first hand-over
- **THEN** Alex, Bo and Cleo are listed
- **proof:** e2e

#### Scenario: Imposter history loaded once per deal
- **WHEN** a round of 3 players goes from the first hand-over through all hand-overs and view phases to the covered crew phase
- **THEN** exactly one `GET /api/imposter/played` was made in that round
- **proof:** component
