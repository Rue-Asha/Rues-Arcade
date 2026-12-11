## MODIFIED Requirements

### Requirement: Family Feud teams and rounds
The setup SHALL deal the chosen players into two teams alternately in roster order, let the user move a player to
the other team by tapping it, and reshuffle both teams with "Mischen". Team names SHALL be editable, default "Team
A" and "Team B"; an empty name SHALL fall back to its default; two names equal after trimming, ignoring case,
SHALL disable "Weiter" with "Die Teams brauchen verschiedene Namen.". While a team has fewer than 2 players
"Weiter" SHALL be disabled with "Jedes Team braucht mind. 2 Spieler.". Rounds SHALL be 1–8, default 3. The rounds
picker SHALL lay its options out in one horizontal row in ascending order, wrapping to a further row only when they
don't fit, without horizontal page scroll. While the database holds fewer than rounds + 1 surveys, "Weiter" SHALL be
disabled with a message stating both numbers and a link to `/spiele/family-feud/inhalte`. "Weiter" hands the device
to the host and opens the host prep.

**Reason**: Scenarios dropped from this requirement: "Feud rounds picker in one row on desktop" (geometry only (S10)); "Feud rounds picker wraps on a phone" (geometry only (S10)).

#### Scenario: Feud teams dealt from the roster
- **WHEN** the Family Feud setup is shown with 6 saved players
- **THEN** two teams of 3 named "Team A" and "Team B" are shown, the rounds offer 1–8 with 3 selected, and "Weiter" is enabled
- **proof:** component

#### Scenario: Feud tap moves a player and Mischen keeps all players
- **WHEN** with 6 players a player of Team A is tapped, then "Mischen" is tapped
- **THEN** after the tap that player is in Team B (4 vs 2); after Mischen both teams together hold the same 6 players, each team at least 2
- **proof:** component

#### Scenario: Feud team below two blocks Weiter
- **WHEN** with 4 players one player is moved so a team has 1 player
- **THEN** "Weiter" is disabled and "Jedes Team braucht mind. 2 Spieler." is shown
- **proof:** component

#### Scenario: Feud empty team name falls back
- **WHEN** the name of Team B is cleared and "Weiter" is tapped
- **THEN** the host prep names the teams "Team A" and "Team B"
- **proof:** component

#### Scenario: Feud identical team names rejected
- **WHEN** both teams are named "Füchse" and "füchse "
- **THEN** "Weiter" is disabled and "Die Teams brauchen verschiedene Namen." is shown
- **proof:** component

#### Scenario: Feud too few surveys block start
- **WHEN** with 3 surveys on offer, the setup is shown with 3 rounds, then 2 rounds are chosen
- **THEN** with 3 rounds "Weiter" is disabled, the message reads "Für 3 Runden braucht ihr mind. 4 Umfragen, es gibt 3." and a link leads to `/spiele/family-feud/inhalte`; with 2 rounds "Weiter" is enabled
- **proof:** component

### Requirement: Family Feud host prep
The host prep SHALL show every survey in the database as a card in a grid: 1 column at 390px, at least 2 columns at
1280px with the grid spanning the content width. Each card SHALL show, without expanding, the question (wrapping
when long) and all its answers with points in board order (a two-column answer list on wide cards is allowed), plus
"k von n kennen sie" (k = players of this game on its played-with list, n = players of this game), "gespielt mit X"
(size of its played-with list) or "neu" when that list is empty, and a badge "alle kennen sie" when k = n. Each card
SHALL have a "Gespielt mit" section, collapsed by default, that expands and collapses per card, is not persisted, and
holds the played-with list with add and remove, or "Noch niemand." when the list is empty. The prep SHALL sort by
known (k) or by played (X), ascending, known by default. The host SHALL pick up to N surveys for N rounds, in pick
order, and remove a pick; each filled slot SHALL show its survey as a card with the question and all answers with
points. Picking or unpicking SHALL NOT move any other card of the grid to another row or column. "Start" SHALL be
enabled only when all N slots are filled and SHALL start the game with the picked surveys as rounds and a tiebreak
survey drawn like "Zufällig auffüllen" from the surveys not picked.

**Reason**: Scenarios dropped from this requirement: "Feud prep card wraps a long question" (geometry only (S10)); "Feud prep grid by width" (geometry only (S10)); "Feud picking keeps the grid in place" (geometry only (S10)).

#### Scenario: Feud prep shows who knows a survey
- **WHEN** survey X's played-with list holds 2 of the game's 4 players and 1 other saved player, survey Y's list is empty, and the host prep is opened
- **THEN** X's card shows "2 von 4 kennen sie" and "gespielt mit 3", and Y's card shows "neu", both with "Gespielt mit" collapsed
- **proof:** e2e

#### Scenario: Feud prep sorts by known and by played
- **WHEN** surveys with different known and played counts are listed and the sort is switched from known to played
- **THEN** the cards, read across all pages, are first ordered by k ascending, then by X ascending
- **proof:** e2e

#### Scenario: Feud prep refuses an extra pick
- **WHEN** with 2 rounds the host picks 2 surveys and then taps a third
- **THEN** the third is not picked, "Schon 2 Umfragen gewählt." is shown and the 2 picks stay
- **proof:** e2e

#### Scenario: Feud survey everyone knows stays pickable
- **WHEN** a survey's played-with list holds all players of the game
- **THEN** it shows the badge "alle kennen sie" and can still be picked
- **proof:** e2e

#### Scenario: Feud prep card shows all answers
- **WHEN** the host prep is opened and the card of the seeded survey with 8 answers is looked at without tapping anything
- **THEN** the card shows its question and all 8 answers with their points, ordered by points descending
- **proof:** component

#### Scenario: Feud picked slot shows the survey
- **WHEN** the host picks a survey
- **THEN** its slot shows the survey's question and all its answers with points
- **proof:** component

#### Scenario: Feud played-with section collapses per card
- **WHEN** the host expands "Gespielt mit" on one card, then reloads the prep
- **THEN** before the reload only that card shows its played-with list and the other cards stay collapsed with their badges visible; after the reload every card is collapsed
- **proof:** component

#### Scenario: Feud played-with section with nobody on the list
- **WHEN** the host expands "Gespielt mit" on a survey whose played-with list is empty
- **THEN** the section shows "Noch niemand." and an add control for every saved player
- **proof:** component

#### Scenario: Feud prep removes a pick
- **WHEN** the host picks a survey and then removes it
- **THEN** its slot is empty again and the survey can be picked again
- **proof:** e2e

#### Scenario: Feud Start hands over the picked surveys
- **WHEN** with 2 rounds one slot is filled and then the second, and "Start" is tapped
- **THEN** with one slot "Start" is disabled; after Start the saved session holds the 2 picked surveys in pick order as rounds and a tiebreak survey that is neither of them
- **proof:** e2e

### Requirement: Family Feud survey peek
During play a subtle corner control SHALL show the full survey (question, all answers with points) while held
(HoldToView) and hide it on release. Holding it SHALL neither block nor skip a running tile animation; under
reduced motion it SHALL show and hide instantly.

**Reason**: Scenarios dropped from this requirement: "Feud peek instant under reduced motion" (reduced-motion-instant (S10)).

#### Scenario: Feud peek shows the survey while held
- **WHEN** on the board with hidden tiles the host holds the corner control, then releases it
- **THEN** while held the question and every answer with its points are shown; after release they are hidden again
- **proof:** component

#### Scenario: Feud peek does not block a tile flip
- **WHEN** the corner control is held and a tile is tapped meanwhile
- **THEN** the tile shows its answer and points
- **proof:** component

### Requirement: Family Feud face-off
Each round SHALL open with a face-off. The app SHALL name one player per team, advancing each team's own rotation
by one each time a pair is named and wrapping after its last player. Once the question is uncovered (see Family Feud
question reveal) the host SHALL choose which team buzzed first with one of two buttons showing each team's name in
its team colour, in every round including round 1 and sudden death; until then no face-off answer SHALL be taken.
The chosen team answers first in the face-off. For each named player the host SHALL reveal the matching tile or
mark "Nicht auf der Tafel". A #1 answer from the first player SHALL win at once and the second player is skipped;
otherwise the higher-ranked answer wins and a miss loses to a hit. If both miss, the next pair SHALL be named, and
the chosen team answers first again. The winning team SHALL choose "Spielen" or "Passen"; on "Passen" the other team
plays the board.

#### Scenario: Feud face-off names players in rotation
- **WHEN** Team A [A1, A2, A3] and Team B [B1, B2] play rounds 1–3 with one pair each
- **THEN** the named pairs are A1/B1, A2/B2, A3/B1
- **proof:** unit

#### Scenario: Feud face-off rotation wraps for a team of two
- **WHEN** a team of 2 plays 5 rounds with one pair each
- **THEN** its named players are 1, 2, 1, 2, 1
- **proof:** unit

#### Scenario: Feud buzzing team answers first
- **WHEN** in round 1 the question is uncovered and Team B is chosen, and in round 2 Team B is chosen again
- **THEN** in both rounds Team B's named player is due first, and a #1 answer from them wins the face-off for Team B
- **proof:** unit

#### Scenario: Feud every round asks for the buzz
- **WHEN** a round, the next round and the sudden-death face-off each start, and a face-off answer is dispatched after the question is uncovered but before a team is chosen
- **THEN** each starts with no team chosen, and the answer leaves the state unchanged
- **proof:** unit

#### Scenario: Feud number one answer wins at once
- **WHEN** the first named player's answer is revealed as tile #1
- **THEN** the face-off ends, that player's team chooses, and the second player is not asked
- **proof:** unit

#### Scenario: Feud higher answer wins the face-off
- **WHEN** the first player hits tile #4 and the second hits tile #2
- **THEN** the second player's team wins the face-off and both tiles are revealed
- **proof:** unit

#### Scenario: Feud one miss loses the face-off
- **WHEN** the first player misses and the second hits tile #5
- **THEN** the second player's team wins the face-off
- **proof:** unit

#### Scenario: Feud both miss names the next pair
- **WHEN** both named players miss three times in a row
- **THEN** the face-off continues, each time the next pair in both rotations is named, and the chosen team stays first
- **proof:** unit

#### Scenario: Feud winner chooses Spielen or Passen
- **WHEN** Team A wins the face-off and chooses "Spielen", and in another round Team A wins and chooses "Passen"
- **THEN** in the first round Team A plays the board, in the second Team B plays it
- **proof:** unit

#### Scenario: Feud face-off screen names both players
- **WHEN** a Family Feud round starts, "Frage aufdecken" is tapped and Team A is chosen
- **THEN** the screen shows the question, names one player of each team, shows the hidden tiles with their rank numbers and offers "Nicht auf der Tafel"
- **proof:** component

#### Scenario: Feud team choice shows both teams
- **WHEN** the question is uncovered and the host taps the Team B button
- **THEN** before the tap two buttons show "Team A" and "Team B"; after it Team B's named player is marked "ist dran" and the tiles and "Nicht auf der Tafel" are enabled
- **proof:** component

### Requirement: Family Feud board
On the board the playing team SHALL answer together; the host SHALL tap a hidden tile to reveal it or give a
strike. Three strike pods SHALL show the strike count. The pot SHALL be the sum of the points of all revealed
answers, face-off answers included. When every tile is revealed, the playing team SHALL bank the pot.

#### Scenario: Feud pot includes face-off answers
- **WHEN** the face-off revealed tile #2 (25 points) and the playing team reveals tile #3 (18 points)
- **THEN** the pot is 43
- **proof:** unit

#### Scenario: Feud strikes fill the pods
- **WHEN** the host gives 2 strikes on the board
- **THEN** the state counts 2 strikes and the screen shows 2 of 3 strike pods filled
- **proof:** component

#### Scenario: Feud cleared board banks the pot
- **WHEN** the playing team reveals the last hidden tile
- **THEN** the round goes to its result and the playing team gains the pot times the round's multiplier
- **proof:** unit

### Requirement: Family Feud round result
The result SHALL flip every remaining hidden tile open in a muted look without points, show the pot times the
multiplier counting up into the team's score, and offer "Nächste Runde", or "Zum Ergebnis" after the last round.
The last round SHALL count double and be marked "Doppelte Punkte" from its face-off on; a 1-round game's only
round is the last.

#### Scenario: Feud last round counts double
- **WHEN** a 3-round game banks 40 in each round
- **THEN** rounds 1 and 2 add 40 and round 3 adds 80
- **proof:** unit

#### Scenario: Feud single round counts double
- **WHEN** a 1-round game banks 40
- **THEN** the team gains 80
- **proof:** unit

#### Scenario: Feud double round marked before it starts
- **WHEN** a 2-round game shows round 1's face-off and then round 2's face-off
- **THEN** "Doppelte Punkte" is not shown in round 1 and is shown in round 2
- **proof:** component

#### Scenario: Feud result shows the remaining answers muted
- **WHEN** a round ends with 2 tiles still hidden
- **THEN** both tiles show their answers marked muted and without points, the team's score reaches its new total, and "Nächste Runde" is offered
- **proof:** component

### Requirement: Family Feud undo
The host SHALL undo the last action (question reveal, buzzer team, face-off answer, reveal, strike, Spielen/Passen,
steal answer) step by step back to the start of the current round, its result included. A closed round SHALL not be
undone. With nothing to undo the control SHALL be disabled. "Fehler" on the board and "Nicht auf der Tafel" in the
face-off and the steal SHALL be danger (red) buttons, each with its "Rückgängig" directly to its right as a warning
(orange) square icon-only button (an undo arrow, accessible name "Rückgängig"), as high as the action and narrower
than it, always rendered (shown disabled when nothing can be undone) so the row doesn't shift; at 390px the action
and its undo SHALL fit one row.

**Reason**: Scenarios dropped from this requirement: "Feud fault and undo read as what they are" (colours and box geometry only (S10)); "Feud disabled undo keeps its place" (box geometry only (S10)); "Feud fault row fits a phone" (geometry only (S10)).

#### Scenario: Feud undo steps back through the round
- **WHEN** after a face-off, "Spielen", a reveal and a strike the host undoes four times
- **THEN** each undo restores the state before the matching action, the last one the face-off before "Spielen"
- **proof:** unit

#### Scenario: Feud undo of the reveal covers the question again
- **WHEN** the question is uncovered and undo is dispatched
- **THEN** the question is covered again and no team is chosen
- **proof:** unit

#### Scenario: Feud undo of the buzz returns to the choice
- **WHEN** after the reveal Team B is chosen and undo is dispatched
- **THEN** the question stays uncovered, no team is chosen, and choosing Team A then makes Team A's player due first
- **proof:** unit

#### Scenario: Feud undo stops at the round start
- **WHEN** a round is closed with "Nächste Runde" and undo is dispatched
- **THEN** the state is unchanged and undo reports nothing to undo
- **proof:** unit

#### Scenario: Feud undo of the third strike returns to the board
- **WHEN** the third strike opened the steal and the host undoes
- **THEN** the phase is board again with 2 strikes
- **proof:** unit

#### Scenario: Feud undo fixes a mistap
- **WHEN** on the board the host reveals the wrong tile and taps "Rückgängig"
- **THEN** that tile is hidden again and the pot is back to its earlier value
- **proof:** component

#### Scenario: Feud undo disabled with nothing to undo
- **WHEN** a round starts with the question still covered
- **THEN** "Rückgängig" is disabled; after "Frage aufdecken" it is enabled
- **proof:** component

### Requirement: Family Feud look, motion and sound
The board SHALL be ledge tiles showing their rank number while hidden, inside the stage card of the in-game frame
(design-system "In-game frame"); a versus panel in the rail SHALL show both team names and scores; strike pods SHALL
reuse Lives; "Spielen/Passen" and the steal SHALL open with the shared Handoff inline in the stage card, in the team's
colour, with no fixed overlay (the steal's Handoff skipped in the demo, see its requirement). Motion SHALL be: tile
flip (rotateX), strike pod pop with a short board shake and an X stamp from the shared fault helper,
pot count-up into the score, staggered reveal of the remaining tiles — transform/opacity only, never blocking
input, instant under reduced motion. Sounds SHALL use `play()`: reveal on a revealed tile, wrong on a strike or a
miss, correct when a team banks the pot, win on the winner screen. Copy SHALL be neutral German with no "!" and no
emoji.

**Reason**: Scenarios dropped from this requirement: "Feud handoff in team colour" (band colour, no-fixed-overlay and rail checks are CSS and geometry (S10); the steal Handoff naming the stealing team is asserted in the Feud component test); "Feud board fits a phone" (geometry only (S10)); "Feud motion uses transform and opacity only" (motion (S10)); "Feud motion never blocks input" (motion (S10); the running-flip input check is now the component test "A strike and a second tile are accepted while a tile flips"); "Feud reduced motion is instant" (reduced-motion-instant (S10)); "Feud screens meet the look rules" (look walk cut (S10)).

#### Scenario: Feud versus header shows both teams
- **WHEN** a Family Feud round is on the board
- **THEN** the rail shows both team names with their scores
- **proof:** component

#### Scenario: Feud copy reads neutral
- **WHEN** a full Family Feud game is played and every visible text is collected
- **THEN** none contains "!" or an emoji
- **proof:** e2e

#### Scenario: Feud cues sound right
- **WHEN** Rue plays a Family Feud round with sound on
- **THEN** a reveal plays reveal, a strike plays wrong, banking the pot plays correct and the winner screen plays win
- **proof:** manual (audio judgement on a real device at Gate 2)

#### Scenario: Feud screens approved on screenshots
- **WHEN** Rue reviews the verifier's screenshots of every Family Feud screen at 390px and 1280px
- **THEN** Rue approves the board, motion stills, art and desktop use of width as consistent with the other games, and the copy as neutral
- **proof:** manual (visual and tone judgement at Gate 2, on the verifier's screenshots)

### Requirement: Family Feud question reveal
Every round, sudden death included, SHALL start with the question covered by a "Frage aufdecken" control. Tapping it
SHALL show the question for the rest of the round. Until it is tapped the tiles, "Nicht auf der Tafel" and the
buzzer-team buttons SHALL be disabled, while the hold-to-peek corner (question and answers) stays available to the
host. The next round SHALL start covered again.

#### Scenario: Feud question covered at round start
- **WHEN** a Family Feud round starts
- **THEN** the question text is not shown, "Frage aufdecken" is shown, and the tiles, "Nicht auf der Tafel" and both team buttons are disabled
- **proof:** component

#### Scenario: Feud reveal shows the question
- **WHEN** "Frage aufdecken" is tapped, a team is chosen and an answer is given
- **THEN** after the tap the question is shown and "Frage aufdecken" is gone, the team buttons are enabled, and the question stays shown after the team choice and the answer
- **proof:** component

#### Scenario: Feud peek works before the reveal
- **WHEN** the question is still covered and the host holds the corner control
- **THEN** while held the question and every answer with its points are shown; after release they are hidden and the question is still covered
- **proof:** component

#### Scenario: Feud next round starts covered
- **WHEN** a round is closed with "Nächste Runde", and a last round closed in a tie starts sudden death
- **THEN** each new face-off starts with the question covered and no team chosen
- **proof:** unit

#### Scenario: Feud nothing counts before the reveal
- **WHEN** a face-off answer and a buzzer-team choice are dispatched while the question is covered
- **THEN** each leaves the state unchanged
- **proof:** unit
