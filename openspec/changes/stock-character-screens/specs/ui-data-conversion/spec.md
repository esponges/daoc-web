# Spec Delta

## ADDED Requirements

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
