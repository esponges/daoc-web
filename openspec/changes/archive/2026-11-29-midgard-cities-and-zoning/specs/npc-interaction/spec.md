# Spec Delta

## ADDED Requirements

### Requirement: Merchants of later servers' stock lists say so
The server SHALL also hold a list of stock lists that were not part of 1.65, each with the reason. A merchant whose spawn names one of them SHALL be treated as a not-classic NPC: it still spawns and is drawn, it opens no shop, and it answers an interaction with the not-classic line and that reason. The parity census SHALL count these lists among the not-classic kinds.

#### Scenario: The starting list
- **WHEN** no source has yet been recorded for them
- **THEN** the list holds the Atlas orb shops (`Orbs*` for each realm's armour, magicals and weapons, and `OrbsRespec`), the `World*Merchant` shops and `launch_rewards_merchant`

#### Scenario: An orb shop in Jordheim
- **WHEN** a player right-clicks the "Midgard Armor" merchant in Jordheim
- **THEN** no shop window opens, and the merchant says its service is not part of this world, giving the reason

#### Scenario: An ordinary merchant
- **WHEN** a player right-clicks a merchant whose stock list is not on the list
- **THEN** the shop opens as before
