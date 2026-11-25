# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**. Our extra feature is **drafts**.

## Functionality

- **School overview:** Search and filter schools, see priorities based on inspection history and recorded problems, and open previous inspection reports. The priority system is explained in [docs/priority.md](docs/priority.md).
- **Visit planning:** Plan, reschedule and remove planned visits for a school based on date and inspection type.
- **Inspections:** Carry out routine inspections or follow-up inspections. Follow-up inspections can be carried out within six months of a previous inspection. Follow-up inspections show earlier answers. Inspectors can add recommendations and mark previous ones as done.
- **Validation and review:** Validate answers, flag unusual values, and review all answers before submission. The review step shows a table that compares this inspection with the school's census data and with the last inspection. The last inspection is shown in follow-ups, and in routine inspections when the school has open recommendations.
- **Drafts and offline work:** Save and resume a draft on the device. Use previously loaded data offline and submit inspections without a connection. Queued inspections are sent automatically when DHIS2 is reachable again, with feedback on pending, successful and failed submissions.

## Implementation

Built with React, the DHIS2 App Platform, JavaScript, and CSS. API requests use `@dhis2/app-runtime`. The inspection questions are loaded from DHIS2. Inspections and their recommendations are saved in DHIS2 as events, and personal visit plans use DHIS2's user data store. School census data is used as a baseline in the review.

Offline support uses the DHIS2 App Platform's PWA to cache the app in the browser. Data is stored separately in IndexedDB. While online, the app also preloads inspection history and census data for the assigned schools. Inspectors can refresh these copies with **Save for offline use**.

**Save draft** stores the current inspection's answers on the device so it can be resumed later. The app keeps one draft, linked to the signed-in user. Drafts older than seven days are removed when loaded. Every submitted inspection is first saved locally before the app attempts to send it to DHIS2. Queued inspections are sent when the app is online again.

The app depends on a settings entry in the DHIS2 data store and on the program setup in DHIS2. This is already in place on the group instance, and described in [docs/setup.md](docs/setup.md).

## Assumptions

- The app's scope is revolved around a single school inspector who is given a set of schools to inspect. The school cluster is the schools in the inspector's own organisation units that are assigned to the inspection program. A district can optionally be set in the app settings to narrow it down.
- Offline use requires an initial online visit and previously loaded data.
- Only one draft is kept per user. The school inspector is assumed to complete the current inspection before moving on to a new school.

## Missing functionality and limitations

- **Visit plans cannot be changed offline.** Planning, rescheduling and removing visits needs a connection.
- **The first visit must be online.** Offline use only works after the app and its data have been loaded once.
- **Drafts stay on the device.** A draft cannot be continued on another device, there is one draft per user, and it is removed after seven days.
- **No map.** Schools are shown on a landing page (dashboard) with priority, filters and links to previous reports.
- **The app needs the DHIS2 setup** (settings entry and programs). Without it the app shows an error and cannot be used.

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

Offline use only works on a deployed copy, not on `npm start`. See [docs/setup.md](docs/setup.md) for deployment.
