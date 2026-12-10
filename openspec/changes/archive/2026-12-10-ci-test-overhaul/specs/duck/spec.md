## MODIFIED Requirements

### Requirement: Duck look and copy
Duck SHALL have its own colour token, tile badge, tile and start-banner art (motif `duck`), the shared crew and rings
art in lobby and play, and all its screens SHALL pass the arcade look rules. Its copy SHALL be neutral German with no
"!" and no emoji (the archive's 🦆 becomes art or plain text).

**Reason**: Not covered by a scenario: "all screens pass the arcade look rules" has no scenario: the look walk is cut (S10); overflow and contrast are in "Layout and accessibility smoke".

#### Scenario: Duck art on tile and start screen
- **WHEN** Home and the Duck start screen are opened
- **THEN** the Duck tile and start banner each hold `data-motif="duck"` art with at least one drawn shape, in `--duck` colours, aria-hidden and without pointer events
- **proof:** e2e

#### Scenario: Duck copy reads neutral
- **WHEN** a full Duck game is played and every visible text is collected
- **THEN** none contains "!" or an emoji
- **proof:** e2e
