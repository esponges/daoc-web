## MODIFIED Requirements

### Requirement: Spell types of the first slice
The server SHALL apply these spell types from the data: direct damage, bolt, heal, damage over time, damage add, strength, constitution, dexterity and quickness buffs, base and specialisation armour buffs, speed decrease, mesmerize, stun, life drain, speed enhancement, health regeneration buff, and the body, spirit, energy, heat, cold and matter resist buffs. A stat buff SHALL add the spell's `Value` whatever the caster's stat or spec. Single-stat buffs and two-stat buffs SHALL stack with each other, each kind under its own cap by `rules-spell-effects`; within one kind the strongest counts. Spell types outside the list SHALL stay in the book marked as not yet working, and casting one SHALL say so and spend nothing. Status: reference (DOLSharp and OpenDAoC-Core agree on the flat value, the two kinds and their caps).

#### Scenario: A heal on a group member
- **WHEN** a Healer casts a heal on a group member in range
- **THEN** the member's health rises by the spell's amount, up to their maximum, and both see it

#### Scenario: A buff expires
- **WHEN** a buff's duration ends
- **THEN** the stat returns and the effect leaves the effects list

#### Scenario: An unsupported type
- **WHEN** a player casts a summon-minion spell
- **THEN** nothing is spent and the chat log says that spell does not work yet

#### Scenario: A buff is capped by level
- **WHEN** a level 10 player holds a 20-point strength buff
- **THEN** their strength rises by 12

#### Scenario: A buff does not scale with the caster
- **WHEN** a caster with 50 or with 200 in their casting stat casts a 20-point strength buff
- **THEN** the target's strength rises by the same amount in both cases

#### Scenario: Single-stat and two-stat buffs stack
- **WHEN** a level 50 Shaman holds a 44-point strength buff and a 69-point strength/constitution buff
- **THEN** their strength rises by 113 and their constitution by 69

#### Scenario: Two buffs of one kind
- **WHEN** a level 50 player holds a 44-point and a 36-point strength buff
- **THEN** their strength rises by 44

#### Scenario: Resist buffs of one kind
- **WHEN** a player holds a 10-point and a 20-point heat resist buff
- **THEN** their heat resist rises by 20

### Requirement: The armour-factor buff cap
The armour factor a player gets from base armour buffs SHALL be at most twice their level, and from specialisation armour buffs at most 1.875 × their level, rounded down. The two SHALL stack; within one kind the strongest counts. Status: provisional for the base cap (neither community server states a flat cap for the base armour buff, OpenDAoC-Core applies base armour buffs piece by piece, and no 1.65 account was found); reference for the specialisation cap (DOLSharp).

#### Scenario: A big armour buff
- **WHEN** a level 10 player holds armour buffs worth 50
- **THEN** their armour factor from buffs is 20

#### Scenario: Base and specialisation armour buffs stack
- **WHEN** a level 20 player holds a 20-point base armour buff and a 35-point specialisation armour buff
- **THEN** their armour factor from buffs is 55

#### Scenario: The specialisation cap
- **WHEN** a level 20 player holds a 43-point specialisation armour buff
- **THEN** it adds 37
