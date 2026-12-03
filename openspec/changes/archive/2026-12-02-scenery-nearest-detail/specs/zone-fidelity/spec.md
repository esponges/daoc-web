## ADDED Requirements

### Requirement: A model is baked from its nearest detail level
Where a model holds a detail switch, the converter SHALL bake the child whose range starts nearest the camera, wherever it stands in the child list, and SHALL NOT draw the placeholder boxes named `!LoD_cullme_*`.

#### Scenario: The Gates of Jordheim
- **WHEN** zone 101 (East Svealand) is converted
- **THEN** `jordgate.nif` is baked from its `near` branch, about 5,200 triangles with the metalwork, although `far` is listed first

#### Scenario: Near level listed first
- **WHEN** a model lists the range starting at 0 first
- **THEN** that child is baked, as before
