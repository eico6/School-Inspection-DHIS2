# School Inspection — Group 12
DHIS2 application for school inspectors in Edutopia: see which schools need a visit, plan the visits, look up what the last inspection found, and record a routine or follow-up inspection.

See [SETUP.md](SETUP.md) for startup instructions and [inspection-api-overview.md](inspection-api-overview.md) for the API contract.

## Functionality

### School visit planner (works against DHIS2)

**Assigned schools (`#/`)** is the landing page. It lists the schools in Banjul that the School Inspection program is assigned to (only those can be inspected). Each school has one reason to visit, its priority, and by default the list is sorted by it:

| Order | Reason | Which schools | Why it has this place |
| --- | --- | --- | --- |
| 1 | Missed visit | A planned visit whose date passed without an inspection | The inspector already promised this visit. Longest overdue first. |
| 2 | Visit planned | An upcoming visit is in the inspection plan | The inspector has already decided to go. Soonest visit first. |
| 3 | Follow-up | Inspected in the last 6 months, and that inspection left points to follow up | A follow-up has to take place within 6 months, so these visits have a deadline. Earliest deadline first. |
| 4 | Never inspected | No inspection on record | Nothing is known about the school. Schools that opened in the last 3 years come first. |
| 5 | Routine | Last inspected more than 6 months ago | The follow-up window has closed. Longest wait first. |
| 6 | Up to date | Inspected in the last 6 months, nothing to follow up | No visit is needed now. |
| last | Closed | Registered as closed in DHIS2 | Should not be visited. |

A point to follow up is a facility the school does not have, a condition rated Inadequate or Needs Improvement, or a recommendation that is not done. The inspector can search by name or code, show only the schools with one reason (Show: All schools, then Missed visit, Visit planned, Follow-up, Never inspected and Routine, in priority order, each with its count), and sort by school name, priority or last inspection (both ways) with the column headers. Each row shows the school with its location, its priority with the detail (for example "2 points to follow up, follow up by 31 Jan 2027", or the date and time of a planned visit, marked Time passed in red once the time of a visit today has gone by), the last inspection, and the type of inspection to carry out (the planned type, or the suggested one). A planned visit has the same actions as in the inspection plan: Start inspection (with the planned type), Reschedule and Remove; a missed visit can be rescheduled or removed. Plan visit, next to New inspection, opens the plan form and comes back to this list.

**School (`#/schools/:schoolId`)** lists every inspection of the school, newest first; each one opens as a report with its answers (`#/schools/:schoolId/report?event=…`). From there the inspector can plan a visit or start an inspection.

**Inspection plan (`#/plan`)** lists the inspector's planned visits as Upcoming, Missed and Completed, with the school and its location, date and time, type of inspection and a note. A visit can be rescheduled, or removed with a reason. A visit becomes Completed when the school gets a new inspection, also when the inspector came on another day than planned.

**Plan visit (`#/plan/new`)** takes the school, the date, an optional time, the type (Routine or Follow-up) and a note. It shows the school's location, last inspection and reason to visit. It suggests the type for the chosen date: Follow-up up to 6 months after the last inspection, otherwise Routine. It warns when a follow-up is planned after that deadline or at a school that was never inspected, when the school is closed, when inspections cannot be saved for the school, and when the school already has a planned visit. The inspector can still save.

The plan is saved in DHIS2, so it is the same on every computer and tablet the inspector uses.

### Inspection

Start inspection, the grouped form, review and submit work against DHIS2. The form has the real questions and shows the answer from the latest inspection next to each one ("Last time"). The review step compares the new answers with the latest inspection. Submit inspection saves the inspection to DHIS2 with its type (Routine or Follow-up). If DHIS2 rejects it, the messages from the import report are shown and the entries are kept.

Still example content: the previous and the new recommendations (adding and editing are disabled), and the confirmation screen's recommendation count. The inspection date starts at an example date (22 Oct 2026) and has to be changed on the start page. Entries that have not been submitted are lost on refresh.

## Implementation

React 18 on the DHIS2 App Platform, `@dhis2/ui`, CSS Modules, React Router with `HashRouter`. All requests go through `@dhis2/app-runtime`.

- `src/hooks/SchoolsProvider.jsx` reads the assigned areas from `/api/me`, then the schools, all inspection events and the inspection form in one query. `src/utils/schools.js` turns that into one object per school.
- `src/hooks/PlansProvider.jsx` reads and saves the visit plan: one JSON document in the user's own data store (`userDataStore`). Every change first reads the saved plan again, so two tabs or devices do not overwrite each other. Format and reasons are in [inspection-api-overview.md](inspection-api-overview.md#6-visit-plans).
- `src/hooks/usePlanner.js` combines the two: each school with its reason to visit and planned visit, each planned visit with its state.
- The rules are plain functions with unit tests: `src/utils/priority.js` (reasons and order), `src/utils/plans.js` (dates, visit states, storage format), `src/utils/form.js` (questions, answers, points to follow up), `src/utils/inspection.js` (inspection type, follow-up deadline, recommendations).
- `src/utils/form.js` has the form: the questions in their three sections (`sections`) and how an answer is shown. `buildForm` adds any question DHIS2 has that the app does not know yet, so a recorded answer is never hidden.
- `src/hooks/useSubmitInspection.js` saves an inspection (`buildEvent` in `src/utils/inspection.js`, `SUBMIT_INSPECTION` in `src/queries/inspection.js`) and returns the messages of the import report when DHIS2 rejects it. After a submit the schools are read again, so the planner shows the new inspection.
- `src/components/SchoolVisit.jsx` has the small pieces the planner pages share (reason tag, location, row actions, warnings). `src/components/InspectionLayout.jsx` has the shared layout components.

Run the unit tests with `npm test`.

### Assumptions

- **The inspector's cluster** is the organisation units assigned to the user (for `in5320`: Banjul and Kanifing, 537 schools). The "Kanifing Cluster" of the guide does not exist in our instance.
- **Six months** is 183 days, counted from the date of the inspection.
- **A follow-up is only due when there is something to follow up.** A school that was inspected recently and had no missing facility, no low rating and no open recommendation is Up to date.
- **A new school** opened less than 3 years ago. DHIS2 stores 1 Jan 1970 when the opening date is unknown; that is read as unknown.
-- **Parameters we do not use**, because the database has no data for them: examination results, requests from schools, and how accessible a school is at different times of the year. The note of a planned visit is the place for such reasons ("Head teacher asked for a visit"). The school census is not used for the order either: only 12 of the 537 schools have learner and teacher numbers.
 **Location** is the district and region of the school, plus its map position (coordinates) on the Plan visit page when DHIS2 has one. 17 of the 35 schools in Banjul have one, and no school has an address.
- **The plan is personal.** Each inspector has their own plan, and the time of a visit is optional.

## Missing or not working

- **Albion LBS is registered as closed** since 31 Aug 2026 but has an inspection dated 15 Sep 2026. The planner lists it last, as Closed. (Since 10–13 Nov the inspection program is assigned to all 537 schools in Banjul and Kanifing; before that only 3 schools accepted inspections.)
-- **Recommendations are not connected.** The previous and new recommendations in the inspection flow are examples, so a submitted inspection has no recommendations and a follow-up cannot mark one as done. Also still to do in that flow: check the answers before submit, start the inspection date at today instead of an example date, and call `complete(planId, eventId)` from `usePlans()` after a submit to link a planned visit to its inspection. Until then the link is made by the rule above.
 **Offline work is not implemented.** The planner needs a connection to load the schools and to save the plan. A change that could not be saved is reported and not lost from the form.
- **No map in the app.** A school's position is only shown as coordinates on the Plan visit page.
- **On a screen narrower than about 1000 px** the tables scroll sideways.
- `src/components/SchoolTable.jsx` is no longer used.
e API contract.
