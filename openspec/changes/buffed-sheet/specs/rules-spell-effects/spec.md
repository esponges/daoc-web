## MODIFIED Requirements

### Requirement: Constitution, dexterity and acuity buffs
A constitution buff SHALL raise its holder's constitution by its value, a dexterity buff their dexterity, and an acuity buff the stat their class casts with (and nothing for a class that does not cast), each limited by the cap on single-stat buffs. With a `Concentration` cost they are concentration buffs. Status: reference for constitution and dexterity; provisional for acuity (DOLSharp's stat calculator counts a list caster's acuity buff against the two-stat cap instead, and which Midgard classes it treats as list casters was not confirmed).

#### Scenario: Acuity on a Healer
- **WHEN** a level 20 Healer holds a 21-point acuity buff
- **THEN** their piety is raised by 21, within the single-stat cap for their level (25)

### Requirement: Stat and resist debuffs lower what they name
A stat debuff (strength, dexterity, strength/constitution, dexterity/quickness) SHALL lower its holder's named stats by its value. A resist debuff SHALL lower one resist by its value, on a creature or a player. A combat-speed debuff SHALL lengthen its holder's swings by its percent. The strongest debuff of each kind SHALL count. A debuff SHALL be resisted or not as any hostile spell is. Status: reference.

#### Scenario: Strength debuff on a creature
- **WHEN** a creature with 60 strength holds a 20-point strength debuff
- **THEN** its melee damage is computed with 40 strength

#### Scenario: Body resist debuff
- **WHEN** a creature with 10% body resist holds a 15% body resist debuff and takes a body spell
- **THEN** the spell meets −5% body resist

#### Scenario: Resist debuff on a player
- **WHEN** a player with 5% heat resist from their race holds a 10% heat resist debuff and takes a heat spell
- **THEN** the spell meets −5% heat resist

## ADDED Requirements

### Requirement: Single-stat and two-stat buffs have their own caps
Stat buffs SHALL be of two kinds. Single-stat buffs are strength, constitution, dexterity and acuity buffs. Two-stat buffs are strength/constitution and dexterity/quickness buffs. On each stat, the strongest buff of each kind SHALL count, the two kinds SHALL add together, and each kind SHALL be capped on its own: single-stat at 1.25 × level and two-stat at 1.875 × level, rounded down. Status: reference (DOLSharp's stat calculator).

#### Scenario: Both kinds at level 50
- **WHEN** a level 50 player holds a 44-point strength buff and a 69-point strength/constitution buff
- **THEN** strength rises by 113 and constitution by 69

#### Scenario: The single-stat cap
- **WHEN** a level 20 player holds a 30-point strength buff
- **THEN** strength rises by 25

#### Scenario: The two-stat cap
- **WHEN** a level 20 player holds a 45-point dexterity/quickness buff
- **THEN** dexterity and quickness each rise by 37

#### Scenario: Capped kinds still stack
- **WHEN** a level 20 player holds a 30-point strength buff and a 45-point strength/constitution buff
- **THEN** strength rises by 62 and constitution by 37

### Requirement: A player's resist to a damage type
A player's resist to each of the nine damage types (crush, slash, thrust, heat, cold, matter, body, spirit, energy) SHALL be their race's resist, plus what their worn items add, plus what resist buffs add (heat to energy under the resist-buff rule, crush to thrust from Savage buffs), less what resist debuffs take. Spell damage, melee damage and the character sheet SHALL all use this value. Spell damage then applies the 70% cap. Status: reference.

#### Scenario: Race, item and buff
- **WHEN** a player with 2% matter resist from their race wears an item with +4% matter and holds a 24-point matter resist buff
- **THEN** their matter resist is 30%, on the sheet and against a matter spell

#### Scenario: Debuffed below zero
- **WHEN** a player with no body resist holds a 15% body resist debuff
- **THEN** their body resist is −15%
