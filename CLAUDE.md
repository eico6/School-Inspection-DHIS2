# School Inspection app (IN5320 h26, group 12)

DHIS2 web app that supports school inspectors in Edutopia (IN5320 group project).
Code freeze: 25 Nov 2026 23:59 (Devilry). Final presentation: week 49.

## Stack
- DHIS2 App Platform (`@dhis2/cli-app-scripts` 12.x, Vite, React 18)
- JavaScript, not TypeScript. JSX only in `.jsx` files.
- npm only. Commit `package-lock.json`; never add `yarn.lock` or `pnpm-lock.yaml`.
- All API calls through `@dhis2/app-runtime` (`useDataQuery`, `useDataMutation`). No fetch/axios, no hard-coded server URLs or credentials.
- UI: `@dhis2/ui` components and design tokens (`spacers`, `colors`, `<CssVariables>`). Styling with CSS Modules (`*.module.css`). No Tailwind. Don't override @dhis2/ui internal styles.
- Routing: React Router 7 with `HashRouter` (DHIS2 serves the app as static files). Routes are defined in `src/App.jsx`.
- Code style: match existing files (2-space indent, double quotes, named exports for pages and components).

## Commands
- `npm install`
- Two terminals: `npm run portal` (dhis-portal proxy to the group instance at http://localhost:9999) and `npm start` (app at http://localhost:3000). Log in with server `http://localhost:9999`.
- Don't use the built-in `--proxy` option: with this instance the login loops back to the login page (the session cookie is lost). dhis-portal keeps the cookie in the proxy instead.
- `npm run build` → installable zip in `build/bundle/`; `npm run deploy` uploads it.

## DHIS2 instance
- https://research.im.dhis2.org/in5320g12 (group instance; NOT data.research.dhis2.org/in5320)
- Credentials are in the course's technical starting point PDF. Never put them in code, commits, docs or screenshots.
- UIDs (case-sensitive; verify in the instance):
  - School Inspection event program: `UxK2o06ScIe`
  - Baseline data set "EMIS Toolkit - Primary Tool": `x0V4c4DxJHE`
  - Org unit levels: 1 National, 2 Region, 3 District, 4 Schools
  - Scope: one inspector, five schools, on purpose. The app works in the district Banjul `RlPlK44dtoo` (`SCOPE_ID` in `src/constants.js`), not in what `/api/me` returns. The planner shows only the level 4 schools below Banjul that are assigned to the program (Maintenance → Program → Organisation units); the five schools are chosen there, not in code. A school that is not assigned to the program is not shown, and DHIS2 rejects its events (E1029). User `in5320` must be able to see Banjul.
  - Kanifing `Bp3y61WbHwn` (502 schools) is out of scope.
  - The guide's "Kanifing Cluster" `plNY03ITg7K` does not exist in our instance (404).
  - Example schools: Atta Awun Islamic LBS `RVonF1pqAyH`, Campama LBS `IT3x07NwCxd`
  - Program assignment: on 13 Nov 2026 the program was assigned to all 35 schools in Banjul and the 502 in Kanifing (on 10 Nov only 3; other schools got E1029). The group intends to leave only its five schools assigned; check the list in DHIS2 before relying on a number. Albion LBS `Shc3qNhrPAz` is registered as closed since 31 Aug 2026.
  - Form sections: the program stage has the sections Administration, Infrastructure and Resources (created 16 Nov 2026). The app reads their names, order and questions from DHIS2; a question outside any section is shown under "Other questions".
  - "Inspection Type" question `hf7hPfFGfch` (option set `fiSfU2rTNyu`, codes `ROUTINE_INSPECTION`, `FOLLOWUP_INSPECTION`), checked 16 Nov 2026. It replaced `H3KCOzXt2GQ` (added 10 Nov, now deleted); older inspections have no answer to it.
  - Recommendations program "School Inspection Recommendations" `UTyQNH9E9Hy` (`RECOMMENDATIONS_PROGRAM_ID` in `src/constants.js`): an event program, one event per recommendation, with a long text, a status (option set, codes `NOT_DONE`, `DONE`) and the inspection's event UID as plain text. No expiry. Set up 18 Nov 2026; assigned to the five schools. A school must be assigned to both programs, or the inspection import is refused (E1029).
  - Example baseline data item: `ue3QIMOAC7G`

## API rules
- Read events: `GET /api/tracker/events` (program, orgUnit, orgUnitMode=DESCENDANTS, order=occurredAt:desc, fields)
- Write events: `POST /api/tracker?async=false` with `{ events: [...] }` (an inspection and its recommendation events go in one request), `importStrategy=CREATE_AND_UPDATE` (default is CREATE). Never `/api/events` (removed in 2.42). Every new event carries its own `event` UID (from `/api/system/id`), so sending the same inspection again updates it instead of creating a second one.
- Use `occurredAt` with an ISO date (2026-10-29), not `eventDate` or a period like 202510.
- Always read the import report; the importer also enforces some program rules.
- Baseline (aggregate): `/api/dataValueSets` for raw values, `/api/analytics` for totals (analytics can lag).
- Request only the fields you need; collections are paged (default 50).
- dataStore only for app config, with namespace and schema decided first. The visit plan is in `userDataStore` (`school-inspection/visit-plans`).
- Check `/api/system/info` for the server version and read the matching docs.

## Requirements
- Compulsory: routine and follow-up inspections (follow-up = school inspected within 6 months; builds on the previous inspection's observations), data entry with validation and clear feedback, and a review step that compares new data with historical data before submit.
- Additional (assumed, confirm with the group): #1 School visit planner, #4 Offline work.
- Offline (built; test on a deployed build, not only `npm start`):
  - `pwa: { enabled: true }` in d2.config.js caches the app itself after one online visit.
  - Everything else is in IndexedDB (database `school-inspection`, via `idb`, in `src/offline/`): the outbox (finished inspections, saved before any send), a stock of event UIDs, and a snapshot of the last successful reads (form, schools, history).
  - Submit saves to the outbox first. A refused import is shown to the inspector and removed from the outbox; no connection keeps it queued and `OfflineProvider` sends it when DHIS2 can be reached. The header badge shows the number waiting, `OutboxPanel` lists them.
  - Drafts: one saved draft per device and user (`src/offline/drafts.js`, `DraftControls`, Save draft on the form steps). `DraftInProgress` (dashboard card, and the page that blocks a second draft). `OfflinePreloadProvider` (once per visit, while online, saves every school's history and census values; the dashboard's "Save for offline use" button, `OfflineSave`, runs it again; also asks for `navigator.storage.persist()`). Not built yet: clearing saved data at sign-out.
- Users are school inspectors with mixed digital skills: use inspection terms, not DHIS2 jargon; follow the DHIS2 design system.

## Structure
- `src/App.jsx`: HashRouter and routes
- `src/pages/`: PlannerPage (`#/`, schools and planned visits in one list; `#/plan` redirects here), PlanVisitPage (`#/plan/new`), SchoolPage (`#/schools/:schoolId`), StartInspectionPage (`#/schools/:schoolId/inspect`), InspectionPage (`#/schools/:schoolId/inspect/form`), ReviewPage (`#/schools/:schoolId/review`), ReportPage (`#/schools/:schoolId/report`, assessment cards)
- `src/components/`: shared components (InspectionLayout, SchoolVisit, DraftControls, DraftInProgress)
- `src/queries/`: query and mutation objects
- `src/hooks/`: InspectionFormProvider (the form, read from the program), SchoolsProvider (schools and inspections), PlansProvider (visit plan, saved in userDataStore `school-inspection/visit-plans`), usePlanner (both combined), useSubmitInspection (saves an inspection through the outbox), useSchoolCensus (the school's latest census values, from the baseline data set), useSnapshotQuery (a read that falls back to the saved copy), useFormGate (no steps past the form until it is complete), useErrorAlert (red alert that hides itself)
- `src/utils/`: rules as plain functions (no unit tests in this project): priority, plans, form (turns the program into the form), inspection, recommendations (the recommendation program and its events), schools, census (the census values per question), assessment (the report's cards and comparison), warnings (answers to check: limits, latest inspection, census)
- `src/constants.js`: UIDs only (programs, scope). The form (stage, questions, sections, options) is read from the program at run time, `src/queries/form.js`.
- API contract, the visit plan format and what was verified in the instance: `inspection-api-overview.md`
- `src/offline/`: db (IndexedDB), outbox, eventIds, snapshot, sync (sends the outbox), OfflineProvider (background sync and the header message)
- Planned: `docs/api-notes.md`, `docs/platform-log.md`

## Workflow
- Work on branches and merge to `main` through pull requests; merge often.
- Keep README sections current: functionality, implementation, missing/not working.
