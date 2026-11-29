# Spec Delta

## ADDED Requirements

### Requirement: A city with no usable bind row binds at its Bindstone Clerk
A zone with a Bindstone Clerk and no imported bind point SHALL get a bind point at the clerk, of the clerk's realm and with the default radius of 750. This happens when the world is loaded, so existing world stores get it without a re-import. Jordheim's and Tir na Nog's imported rows lie outside their cities and are dropped at import. No adopted source says where their stones stand. Status: provisional.

#### Scenario: Jordheim
- **WHEN** the world is loaded from a store whose only Jordheim bind row lies outside the city
- **THEN** Jordheim has a Midgard bind point at its Bindstone Clerk, and `/bind` there succeeds

#### Scenario: A zone that has its own bind point
- **WHEN** a zone has both an imported bind point and a Bindstone Clerk
- **THEN** no bind point is added at the clerk
