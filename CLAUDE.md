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
  - The inspection program is assigned to all 35 schools in Banjul (and the 502 in Kanifing) (checked 13 Nov 2026; on 10 Nov it was only 3, and other schools got E1029). Albion LBS `Shc3qNhrPAz` is registered as closed since 31 Aug 2026.
  - "Inspection Type" question `hf7hPfFGfch` (option set `fiSfU2rTNyu`, codes `ROUTINE_INSPECTION`, `FOLLOWUP_INSPECTION`), checked 16 Nov 2026. It replaced `H3KCOzXt2GQ` (added 10 Nov, now deleted); older inspections have no answer to it.
  - Example baseline data item: `ue3QIMOAC7G`

## API rules
- Read events: `GET /api/tracker/events` (program, orgUnit, orgUnitMode=DESCENDANTS, order=occurredAt:desc, fields)
- Write events: `POST /api/tracker?async=false` with `{ events: [...] }`, `importStrategy=CREATE_AND_UPDATE` (default is CREATE). Never `/api/events` (removed in 2.42).
- Use `occurredAt` with an ISO date (2026-10-29), not `eventDate` or a period like 202510.
- Always read the import report; the importer also enforces some program rules.
- Baseline (aggregate): `/api/dataValueSets` for raw values, `/api/analytics` for totals (analytics can lag).
- Request only the fields you need; collections are paged (default 50).
- dataStore only for app config, with namespace and schema decided first.
- Check `/api/system/info` for the server version and read the matching docs.

## Requirements
- Compulsory: routine and follow-up inspections (follow-up = school inspected within 6 months; builds on the previous inspection's observations), data entry with validation and clear feedback, and a review step that compares new data with historical data before submit.
- Additional (assumed, confirm with the group): #1 School visit planner, #4 Offline work.
- Offline: `pwa: { enabled: true }` in d2.config.js; show `useDhis2ConnectionStatus`; save inspections to a local outbox first and sync when connected; get event UIDs while online from `/api/system/id`.
- Users are school inspectors with mixed digital skills: use inspection terms, not DHIS2 jargon; follow the DHIS2 design system.

## Structure
- `src/App.jsx`: HashRouter and routes
- `src/pages/`: PlannerPage (`#/`), InspectionPlanPage (`#/plan`), PlanVisitPage (`#/plan/new`), SchoolPage (`#/schools/:schoolId`), StartInspectionPage (`#/schools/:schoolId/inspect`), InspectionPage (`#/schools/:schoolId/inspect/form`), ReviewPage (`#/schools/:schoolId/review`, also ReportPage at `/report`)
- `src/components/`: shared components (Navigation, InspectionLayout, SchoolVisit)
- `src/queries/`: query and mutation objects
- `src/hooks/`: InspectionFormProvider (the form, read from the program), SchoolsProvider (schools and inspections), PlansProvider (visit plan, saved in userDataStore `school-inspection/visit-plans`), usePlanner (both combined), useSubmitInspection (saves an inspection)
- `src/utils/`: rules as plain functions with unit tests (`npm test`): priority, plans, form (turns the program into the form), inspection, schools
- `src/constants.js`: UIDs only (program, scope). The form (stage, questions, sections, options) is read from the program at run time, `src/queries/form.js`.
- API contract, the visit plan format and what was verified in the instance: `inspection-api-overview.md`
- Planned: `src/offline/` (outbox and sync), `docs/api-notes.md`, `docs/platform-log.md`

## Workflow
- Work on branches and merge to `main` through pull requests; merge often.
- Keep README sections current: functionality, implementation, missing/not working.
