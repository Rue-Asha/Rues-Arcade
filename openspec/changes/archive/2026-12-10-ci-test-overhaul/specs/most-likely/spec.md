## MODIFIED Requirements

### Requirement: Most Likely look and copy
Most Likely To SHALL have its own colour token, tile badge, tile and start-banner art (motif `most-likely`), the
shared crew and rings art in lobby and play, and all its screens SHALL pass the arcade look rules. Its copy SHALL be
neutral German with no "!" and no emoji. Its pitch SHALL read "Ein Spruch, alle zeigen auf eine Person, und ein
Team punktet, wenn es sich einig ist." Names SHALL be shown as entered, umlauts included.

**Reason**: Not covered by a scenario: "all screens pass the arcade look rules" has no scenario: the look walk is cut (S10); overflow and contrast are in "Layout and accessibility smoke".

#### Scenario: Most Likely art on tile and start screen
- **WHEN** Home and the Most Likely To start screen are opened
- **THEN** the tile and start banner each hold `data-motif="most-likely"` art with at least one drawn shape, in `--most-likely` colours, aria-hidden and without pointer events
- **proof:** e2e

#### Scenario: Most Likely copy reads neutral
- **WHEN** a full Most Likely To team game is played and every visible text is collected
- **THEN** none contains "!" or an emoji
- **proof:** e2e
