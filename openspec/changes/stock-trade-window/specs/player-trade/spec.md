# Spec Delta

## MODIFIED Requirements

### Requirement: Opening a trade
A player SHALL be able to open a trade with a living player of the same realm in the same zone, within 512 units, who is not already trading. They SHALL open it either by dropping a pack item on that player's figure in the world, or by targeting them and using /trade. A drop SHALL also offer the dropped item. Both players SHALL see the trade window, and neither SHALL be asked to agree first.

#### Scenario: Trade opened
- **WHEN** Thora targets Bjorn, who stands 200 units away, and uses /trade
- **THEN** both see the trade window with empty offers

#### Scenario: Trade opened by dropping an item on a player
- **WHEN** Thora drags a sword from her pack and drops it on Bjorn's figure, 200 units away
- **THEN** both see the trade window, with the sword in Thora's offer

#### Scenario: Dropping on the player you already trade with
- **WHEN** Thora is trading with Bjorn and drops a shield on Bjorn's figure
- **THEN** the shield is added to her offer and no second trade opens

#### Scenario: Too far
- **WHEN** the target is 1000 units away
- **THEN** it is refused with "You are too far away to trade."

### Requirement: Offers and accepts
Each side SHALL offer up to 10 items from its pack and an amount of money it holds. An item SHALL be added by dropping it on the trade window or clicking it in the pack, and taken back by dragging it out of the window or clicking it there. Money SHALL only be added to an offer; a request to offer less than is already offered SHALL be refused. Any change to either offer SHALL clear both accepts.

#### Scenario: Changed offer clears accept
- **WHEN** Thora accepts and then Bjorn adds an item
- **THEN** Thora's accept is cleared and both see the new offer

#### Scenario: Item dropped on the window
- **WHEN** Thora drops a pack item on the open trade window
- **THEN** it is added to her offer

#### Scenario: Money added
- **WHEN** Thora offers 2 gold and then adds 50 silver
- **THEN** her offer shows 2 gold 50 silver

#### Scenario: Money cannot be lowered
- **WHEN** Thora has offered 2 gold and her client asks to offer 1 gold
- **THEN** it is refused with "You cannot take money back; cancel the trade instead." and her offer stays 2 gold

## ADDED Requirements

### Requirement: The accept wait
After any change to either offer, and when the trade opens, the server SHALL refuse Accept from either side for 3 seconds. This length is provisional, because the source gives no number. Each trade message SHALL say how long the wait has left. The window SHALL show the accept light out while the wait runs and lit when Accept can be pressed.

#### Scenario: Accepting during the wait
- **WHEN** Bjorn adds an item and Thora presses Accept one second later
- **THEN** it is refused with "The trade has just changed. Look it over before accepting." and her accept stays clear

#### Scenario: Light after the wait
- **WHEN** 3 seconds pass with no change to either offer
- **THEN** both windows show the accept light lit, and Accept goes through

#### Scenario: A change restarts the wait
- **WHEN** two seconds into the wait Thora adds money
- **THEN** the wait starts again from 3 seconds for both sides

### Requirement: Looking at the other side's items
A player in a trade SHALL be able to ask for the details of any item in either offer, as they can for an item in their own pack.

#### Scenario: Delving an offered item
- **WHEN** Bjorn offers a helm and Thora right-clicks it in her trade window
- **THEN** she gets the helm's details, though it is still in Bjorn's pack

#### Scenario: Delving outside a trade
- **WHEN** Thora is not trading and asks for the details of a trade item
- **THEN** it is refused with "There is nothing to see there."
