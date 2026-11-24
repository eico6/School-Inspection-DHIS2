# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**.

## Functionality

- **School overview:** Search and filter schools, see priorities based on inspection history and recorded problems, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove visits with the school location, date, optional time and inspection type.
- **Inspections:** Carry out routine inspections or follow-ups within six months of a previous inspection. Follow-ups show earlier answers and outstanding recommendations. Inspectors can add recommendations and mark previous ones as done.
- **Validation and review:** Validate answers, flag unusual values, and review all answers before submission. Compare with available school census data and, in follow-ups, the latest inspection.
- **Drafts and offline work:** Save and resume a draft on the device, use previously loaded data offline, and submit inspections without a connection. Queued inspections are sent automatically when DHIS2 is reachable again, with feedback on pending, successful and failed submissions.

## Implementation

Built with React, the DHIS2 App Platform, `@dhis2/ui` and CSS Modules. API requests use `@dhis2/app-runtime`. Forms come from DHIS2 program metadata; inspections and recommendations are stored as linked events. Personal visit plans use DHIS2's user data store.

A service worker caches the app, while IndexedDB stores data copies, drafts and queued submissions. Stable event IDs prevent duplicate events on retry, and import reports are checked before confirming success.

See [SETUP.md](SETUP.md) for startup instructions.

## Missing functionality and limitations

- The school scope is fixed to Banjul district, rather than derived from the signed-in inspector's assignments.
- Offline use requires an initial online visit and previously loaded data. Visit plans cannot be changed offline.
- Drafts must be saved manually. Only one draft is kept per device, for seven days; changes after the last save are lost on reload.
- Offline submissions depend on a limited stock of reserved event IDs, shared by inspections and new recommendations. Reconnecting replenishes this stock.
