# ui-data-conversion Specification

## Purpose
TBD - created by archiving change stock-ui. Update Purpose after archive.

## Requirements

### Requirement: UI layouts convert to JSON
The converter SHALL read `ui/uimain.xml` and its includes for a chosen skin and write one JSON file per window with its templates (windows, buttons, image areas, text), sizes, positions and texture references, resolving includes and named templates.

#### Scenario: Chat window
- **WHEN** the converter runs for the `atlantis` skin
- **THEN** the output holds the chat window with its size, minimum size and the textures it names

#### Scenario: Unknown element
- **WHEN** a layout has an element the converter does not know
- **THEN** it keeps going, and the report names the element and file

### Requirement: Art and fonts convert to web formats
The converter SHALL read the DDS, TGA and BMP textures and the bitmap fonts that converted layouts reference, and write PNG atlases and font glyph tables.

#### Scenario: Atlas
- **WHEN** a layout names `atlantis/atlantis_01.tga`
- **THEN** a PNG of the same size exists in the output and the layout points to it

#### Scenario: Missing texture
- **WHEN** a referenced texture is not in the install
- **THEN** it is listed in the report and the layout is still written

### Requirement: Icon sheets are converted and found by number
The converter SHALL write the install's icon sheets (10 by 10 grids of 32-pixel icons, one file per hundred numbers) as PNG and list them, so that icon n is found on the sheet whose first number is n - n mod 100, at column n mod 10 and row (n mod 100) div 10.

#### Scenario: A combat icon
- **WHEN** icon 634 is looked up
- **THEN** it is on the sheet starting at 600, column 4, row 3

#### Scenario: A number with no sheet
- **WHEN** an icon number falls in a range the install has no sheet for
- **THEN** no picture is returned and the caller draws a fallback

### Requirement: Classic window art is converted
The converter SHALL write the classic skin's window art (`data/skin1`: the paper doll, vault, merchant and so on) as PNG with its size, for windows the install has no layout file for.

#### Scenario: The paper doll
- **WHEN** the converter has run
- **THEN** `skin1/pperdoll.png` exists at 192 by 448 and its size is in the layout data

### Requirement: Bitmap fonts carry their metrics
The converter SHALL read each bitmap font sheet's glyph widths from the marker row under each row of glyphs, characters running in Windows-1252 order from "!", and SHALL leave out and report a sheet that does not follow that layout.

#### Scenario: Glyph widths
- **WHEN** the font `arial11` is converted
- **THEN** it has a glyph for every character from "!" to "ÿ" and "l" is narrower than "W"

### Requirement: Output stays out of the repository
All converted UI data SHALL be written under the gitignored `web/data/ui/`.

#### Scenario: Clean tree
- **WHEN** the converter has run
- **THEN** `git status` shows no converted UI data

### Requirement: The pregame interface converts
The converter SHALL read `pregame/uimain.xml`, its includes and `character_location.xml`, and write their layout, textures and fonts under `web/data/ui/pregame/` in the same form as a skin. Texture paths of the form `archive://<dir>/<archive>.mpk:<entry>` SHALL be read from inside that archive.

#### Scenario: Character selection
- **WHEN** the converter runs
- **THEN** the pregame layout holds the `character_selection` window, and its canvas is written as a 1024 by 768 PNG read from `pregame/pregame.mpk`

#### Scenario: Missing archive entry
- **WHEN** an archive path names an entry the archive lacks
- **THEN** the entry is listed in the report and the layout is still written

#### Scenario: Skin output unchanged
- **WHEN** the converter runs with `-skin atlantis`
- **THEN** the atlantis layout is the same as it was before this change

### Requirement: Splash and backdrop images convert
The converter SHALL write the install's splash images (`pregame/splash.mpk`) and the Midgard selection backdrop (`pregame/Mid_panarama.dds`) under `web/data/ui/pregame/` and list them in the pregame layout.

#### Scenario: Splash images
- **WHEN** the converter has run
- **THEN** eight splash images are listed and each is 1024 by 768

### Requirement: Pregame description texts convert
The converter SHALL write the install's race and class descriptions (`charman/summary.mpk`), start-town descriptions (`charman/startlocs.mpk`) and name parts (`charman/names.dat`) as JSON keyed by their section names, without changing their wording.

#### Scenario: A Midgard description
- **WHEN** the converter has run
- **THEN** the description text has a `NORS-WARR` entry titled `Norse Viking`

#### Scenario: Start town
- **WHEN** the converter has run
- **THEN** the start-town text has a `NORS-WARR-1` entry titled `Mularn Village`

### Requirement: The icon tables are converted
The converter SHALL write the install's icon lookups to the layout: item model (`objects.csv`), style number (`styles.csv`) and spell icon (`spells.csv`), each to a row of `icons.csv`, and each row reached as its picture, border and badges; and SHALL convert the border (`brdr_0`) and badge (`wgsm_0`) sheets. When the tables cannot be read the layout SHALL still be written, without them.

#### Scenario: A style's row
- **WHEN** a style's `styles.csv` row names row 649 of `icons.csv`, whose picture is 550 with badge 1 in its first place
- **THEN** the layout maps the style to 649 and row 649 to picture 550, no border and badge 1

#### Scenario: An install without the tables
- **WHEN** `gamedata.mpk` cannot be read
- **THEN** the layout is written without the icon map and icons are drawn by kind
