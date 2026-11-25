# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**. Our extra feature is **drafts**.

## Functionality

- **School overview:** See the schools in the inspector's cluster with a priority (High, Medium, Low), filter them, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove visits for a school with date, time and inspection type.
- **Inspections:** Carry out routine and follow-up inspections, with earlier answers shown in follow-ups. Inspectors add recommendations and mark earlier ones as done.
- **Validation and review:** Answers are validated and unusual values are flagged. Before submitting, the review compares the inspection with the last one and with school census data.
- **Drafts and offline work:** Save and resume an unfinished inspection. Inspections can be submitted without a connection and are sent automatically when DHIS2 is reachable again.

## Implementation

Built with React and the DHIS2 App Platform, using `@dhis2/app-runtime` and the DHIS2 UI library. The inspection form is built from the program in DHIS2, and inspections and recommendations are saved there as events. Visit plans are stored in DHIS2's user data store, and school priority is calculated from the inspection history ([details](docs/priority.md)).

Offline support uses the App Platform's PWA caching and IndexedDB. Drafts and queued inspections are stored on the device. The app needs a settings entry and a program setup in DHIS2, which is described in [docs/setup.md](docs/setup.md).

## Assumptions

- The app is for a single school inspector with a set of assigned schools. The cluster is the assigned schools within the inspector's organisation units.
- Offline use requires an initial online visit. We assume that the inspector will load the entire app with wifi/data before leaving.
- One draft is kept per user, on the device. The inspector needs to complete one draft, to be able to begin another inspeciton.
- The webapplication is only optimized for desktop and tablet. Tested primarly on surafe pro 10

## Missing functionality and limitations

- Visit plans cannot be changed offline.
- Drafts stay on the device and are removed after seven days.
- There is no map. Schools are shown on a landing page.
- The app needs the DHIS2 setup (settings entry and programs) to work.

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
