## MODIFIED Requirements

### Requirement: Items are drawn by kind
Each item SHALL be drawn with the picture the install's tables give its model (`objects.csv` to a row of `icons.csv`), with that row's border and badges, and SHALL be drawn with an icon chosen by hand from the install's sheets for its kind (weapon line or object type, armour slot, shield size, ammunition, consumable, material) only when the tables are absent or do not know the model. An icon number SHALL never be used as a sheet number or shifted by an offset.

#### Scenario: A bow and arrows
- **WHEN** the pack holds a bow and a stack of arrows
- **THEN** they draw different icons, neither of them the hammer or the generic item

#### Scenario: An item by its model
- **WHEN** the converted layout maps the item's model to a row whose picture is 905
- **THEN** the item draws picture 905, and an item whose model the layout does not know draws its picture by kind

## ADDED Requirements

### Requirement: Styles and spells are drawn by their numbers
A style SHALL be drawn with the picture the install's tables give its number (`styles.csv` to `icons.csv`) and a spell or lasting effect with the one they give its icon (`spells.csv` to `icons.csv`), each with its border and badges; the picture by weapon line or spell kind SHALL be drawn only when the tables are absent or do not know the number, and a spell's level-coloured frame only with that fallback.

#### Scenario: A style with badges
- **WHEN** a style's row names picture 512 and a badge in its up left and down places
- **THEN** the icon shows picture 512 with the badges at the top left corner and the middle of the bottom edge

#### Scenario: No tables
- **WHEN** the layout was converted without the icon tables
- **THEN** a style is drawn with the picture of its weapon line
