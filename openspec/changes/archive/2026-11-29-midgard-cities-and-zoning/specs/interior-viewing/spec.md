# Spec Delta

## ADDED Requirements

### Requirement: The developer panel shows the alignment
When an interior's manifest records an alignment, the viewer's developer panel SHALL show the shift and how many world points stand on a floor before and after it. An interior without one SHALL show that it is not aligned.

#### Scenario: Aligned Jordheim
- **WHEN** the developer opens `/?zone=120` after Jordheim is aligned
- **THEN** the panel's align line shows the shift and "226 of 240 world points on a floor (was 8)" (each of its four arrivals counting ten)

#### Scenario: Not aligned
- **WHEN** an interior was converted without a world store
- **THEN** the panel's align line says it is not aligned to the world
