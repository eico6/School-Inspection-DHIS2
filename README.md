# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**.

## Functionality

- **School overview:** Search and filter schools, see priorities based on inspection history and recorded problems, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove planned visits for a school based on date and inspection type.
- **Inspections:** Carry out routine inspections or follow-up inspections. Follow-up inspections can be carried out within six months of a previous inspection. Follow-up inspections show earlier answers. Inspectors can add recommendations and mark previous ones as done.
- **Validation and review:** Validate answers, flag unusual values, and review all answers before submission. The review step shows a table that compares this inspection with the school's census data and with the last inspection. The last inspection is shown in follow-ups, and in routine inspections when the school has open recommendations.
- **Drafts and offline work:** Save and resume a draft on the device. Use previously loaded data offline and submit inspections without a connection. Queued inspections are sent automatically when DHIS2 is reachable again, with feedback on pending, successful and failed submissions. Saved drafts are per-account to ensure data integrity.

## Assumptions

- The app's scope is revolved around a single school inspector who is given a set of schools to inspect. The school cluster is the schools in the inspector's own organisation units that are assigned to the inspection program. A district can optionally be set in the app settings to narrow it down.
- Offline use requires an initial online visit and previously loaded data. Visit plans cannot be changed offline.
- Only one draft is kept per user. The school inspector is assumed to complete the current inspection before moving on to a new school.

## Implementation

Built with React, the DHIS2 App Platform, JavaScript, and CSS. API requests use `@dhis2/app-runtime`. The inspection questions are loaded from DHIS2. Inspections and their recommendations are saved in DHIS2. Personal visit plans use DHIS2's user data store.

Offline support uses the DHIS2 App Platform's PWA to cache the app in the browser. Data is stored separately in IndexedDB. While online, the app also preloads inspection history and census data for the assigned schools. Inspectors can refresh these copies with **Save for offline use**.

**Save draft** stores the current inspection's answers on the device so it can be resumed later. The app keeps one draft, linked to the signed-in user. Drafts older than seven days are removed when loaded. Every submitted inspection is first saved locally before the app attempts to send it to DHIS2. Queued inspections are sent when the app is online again.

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

## Setting up DHIS2

The app needs the following in the DHIS2 instance before it can be used (already in place on the group instance):

- DHIS2 2.42 or newer.
- The **School Inspection** event program, and the program that holds the **recommendations**.
- The census data set (**EMIS Toolkit - Primary Tool**).
- The schools to inspect assigned to both programs (Maintenance → Program → Organisation units). Only these schools appear in the app.
- Each inspector's organisation units. The school cluster is the assigned schools within them.

### App settings (data store)

The app takes its settings from the data store instead of hard-coded IDs. Without them the app shows "The app settings are missing".

1. Open the **Data Store Manager** in DHIS2.
2. Create the namespace `school-inspection` with the key `config`.
3. Paste the contents of [`docs/school-inspection-config.json`](docs/school-inspection-config.json) as the value and adjust the IDs to the instance.
4. Make sure every inspector can read it.

The settings contain:

- `scopeId`: optional organisation unit (for example a district) that narrows the school cluster. Without it, the inspector's own organisation units are used.
- `programId`, `recommendationsProgramId`, `censusDatasetId`: the two programs and the census data set.
- `censusYears` and `censusComparisons`: how many census years to load, and which inspection question is compared with which census data element.
- `validationRules`: limits for answers (maximum values, warning thresholds, "not more than", largest change since the last inspection).
- `priorityRules`: which questions count towards a school's priority.

Questions and census data elements are found by their **code** (for example `SI_TOILET_COUNT`), not by ID, so the form follows the program in DHIS2.

### Visit plans

Visit plans are stored per user in the user data store (`school-inspection`, key `visit-plans`). The app creates it when the first visit is planned, so nothing needs to be set up.

## Data sources

- **Schools and inspections:** the Tracker API. Inspections and recommendations are read from tracker events and saved with `POST /api/tracker`.
- **School records (census):** the census data set is read with `dataValueSets` and shown with its year as a baseline in the review. A difference is only a warning, never an error, since the records can be old.
- **Inspection form:** built from the program's data elements and options in DHIS2.
- **Settings and visit plans:** the data store and the user data store.

## Deployment

```bash
npm run build
npm run deploy
```

`npm run deploy` asks for the DHIS2 server and login. Alternatively, upload the zip file from `build/bundle/` in the **App Management** app. Offline use only works on a deployed copy, not on `npm start`, so test it there: open the app online, press **Save for offline use**, then go offline.

## How the requirements are met

- **Compulsory requirement:** routine and follow-up inspections, validation of answers, and a review step before submitting.
- **Additional requirement 1, school visit planner:** the dashboard shows the inspector's schools with priority and reasons, and visits are planned with school, date, time and type.
- **Additional requirement 4, offline work:** the form, inspection history and census data are stored on the device. Submissions made offline are queued and sent automatically.
- **Extra feature, drafts:** an unfinished inspection can be saved and continued later.

## Priority system

### The idea

A school is marked with one of the three priority levels: Low, Medium, High. A school is assigned a priority level based on three factors. The three factors are based on the previous inspection of a given school. The three factors are: date, problems, recommendations. How these work together is explained in detail in the table below.

### What counts as a problem

- **Major problem:** handwashing, toilets and clean water. A major problem means one is **missing**, or in **poor condition** (rated Inadequate or Needs improvement).
- **Lesser problem:** no anti-bullying policy, electricity or computer lab missing or in poor condition, or classrooms that are not all clean and secure.

### The three levels

| Level | Requirement  |
| --- | --- |
| 🔴 **High** | It has **never been inspected** |
| | The last inspection is **a year old or more** |
| | 2 or more major problems at the same time |
| | 1 major problem and **over 6 months** since the last inspection |
| | A **recommendation** has been open for **over 6 months** |
| 🟠 **Medium** | 1 major problem, **within 6 months** of the last inspection (a follow-up is due) |
| | The last inspection is **over 6 months old** |
| | 2 or more lesser problems |
| 🟢 **Low** | Inspected within the last 6 months, with no problems or only 1 lesser problem |

