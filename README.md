# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**. Our extra feature is **drafts**.

## Functionality

- **School overview:** See the schools in the inspector's cluster with a priority (High, Medium, Low), filter them, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove visits for a school with date, time and inspection type.
- **Inspections:** Carry out routine and follow-up inspections, with earlier answers shown in follow-ups. Inspectors add recommendations and mark earlier ones as done.
- **Validation and review:** Answers are validated and unusual values are flagged. Before submitting, the review compares the inspection with the last one and with school census data.
- **Drafts and offline work:** Save and resume an unfinished inspection. Inspections can be submitted without a connection and are sent automatically when DHIS2 is reachable again.

## Implementation

Built with React and the DHIS2 App Platform. The app uses `@dhis2/app-runtime` to communicate with DHIS2 and the DHIS2 UI library for interface components. Inspection questions, answer types and options are loaded from the configured DHIS2 program.

Inspections and recommendations are saved as events in DHIS2. Personal visit plans are stored in DHIS2's user data store. School priority is calculated from inspection history, recorded problems and unresolved recommendations ([details](docs/priority.md)).

Offline support uses the App Platform's PWA caching to make the app available without a connection. IndexedDB stores previously loaded data, saved drafts and inspections waiting to be sent. Queued inspections are sent when DHIS2 is reachable again, and the app checks the submission response before reporting success. The required DHIS2 settings and program setup are described in [docs/setup.md](docs/setup.md).

## Assumptions

- A school inspector is responsible for five schools, within the Banjul region.
- The app is for a single school inspector with a set of assigned schools. The cluster is the assigned schools within the inspector's organisation units.
- Offline use requires an initial online visit. We assume that the inspector will load the entire app with wifi/data before leaving.
- One draft is kept per user, on the device. The inspector needs to complete one draft, to be able to begin another inspeciton.
- The webapplication is only optimized for desktop and tablet. Tested primarly on surafe pro 10
- We assume that planned visits will not be shared across inspectors and are private for each inspector.
- One inspection per school per day, and one planned visit per school. A second inspection on the same date is rejected, and a second planned visit for the same school is blocked.
- Follow-up means within 6 months. A Follow-up is only possible within 6 months of the last inspection. After that, a Routine inspection is needed.
- Schools must be assigned to both programs. A school only shows in the app if it's assigned to the inspection program and the recommendations program (custom made by us). Unassigned schools are hidden. Schools are expected at organisation unit level 4.
- Submitted inspections are final. The app has no way to edit or delete an inspection after it's sent. Corrections would be made in DHIS2.

## Missing functionality and limitations

- Visit plans cannot be changed offline.
- Drafts stay on the device and are removed after seven days.
- There is no map. Schools are shown on a landing page.
- The app needs the DHIS2 setup (settings entry and programs) to work.
- The app does not support a PDF export functionality for school inspection reports. This was a planned functionality, but was scrapped due to limited time.

## Running the app locally

Requires Node.js 22 or newer, npm and Git.

```bash
git clone git@github.uio.no:eivinhn/School-Inspection-DHIS2.git
cd School-Inspection-DHIS2
npm install
```

Run these commands in separate terminals from the project folder:

```bash
npm run portal
```

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). Enter `http://localhost:9999` as the server and log in with the group account from the technical starting point.
