# School Inspection — Group 12

DHIS2 application for selecting a school, recording an inspection, reviewing answers against the latest visit, and managing recommendations.

## Current checkpoint: visual skeleton

The app currently shows the Figma-based MVP flow with clearly labeled example data: assigned schools, school details and reports, inspection setup, previous recommendations, a grouped form, recommendations, review, and a confirmation preview.

Search, navigation, type selection, and example form inputs work locally. Example entries remain available while navigating but are cleared on refresh. Recommendation creation and submission are disabled. The confirmation screen does not submit anything.

The skeleton uses React, HashRouter, `@dhis2/ui`, and CSS Modules. Shared layout components are in `src/components/InspectionLayout.jsx`; temporary data and state are isolated in `src/preview/`.

## Still to implement

Connect live school selection, eligibility, inspection metadata and history; add metadata-driven validation; implement recommendation writes and submission with import-report handling. Visit planning and offline support are deferred until after the inspection MVP.

See [SETUP.md](SETUP.md) for startup instructions and [inspection-api-overview.md](inspection-api-overview.md) for the API contract.
