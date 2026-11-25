# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**.

## Functionality

- **School overview:** Search and filter schools, see priorities based on inspection history and recorded problems, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove planned visits for a school based on date and inspection type.
- **Inspections:** Carry out routine inspections or follow-up inspections. Follow-up inspections can be carried out within six months of a previous inspection. Follow-up inspections show earlier answers. Inspectors can add recommendations and mark previous ones as done.
- **Validation and review:** Validate answers, flag unusual values, and review all answers before submission. Compare with available school census data and, in follow-ups, the latest inspection.
- **Drafts and offline work:** Save and resume a draft on the device. Use previously loaded data offline and submit inspections without a connection. Queued inspections are sent automatically when DHIS2 is reachable again, with feedback on pending, successful and failed submissions. Saved drafts are per-account to ensure data integrity.

## Assumptions

- The app's scope is revolved around a single school inspector who is given a set of schools to inspect. The school cluster is fixed to Banjul district.
- Offline use requires an initial online visit and previously loaded data. Visit plans cannot be changed offline.
- Only one draft is kept per device. The school inspector is assumed to complete the current inspection before moving on to a new school.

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
- Username: in5320  
- Password: P1@tform

## Priority system

### The idea

A school is marked with one of the three priority levels: Low, Medium, High. A school is assigned a priority level based on three factors. The three factors are based on the previous inspection of a given school. The three factors are: date, problems, recommendations. How these work together is explained in detail in the table below.

### What counts as a problem

- **Major problem:** handwashing, toilets and clean water. A major problem means one is **missing**, or in **poor condition** (rated Inadequate or Needs improvement).
- **Lesser problem:** no anti-bullying policy, missing electricity or computer lab, or dirty/unsecure classroms.

### The three levels

| Level | Requirement  |
| --- | --- |
| 🔴 **High** | 2 major problems |
| | 1 major problem and **6 months passed** since last inspection |
| | It has **never been inspected** |
| | A **recommendation** has been open for **over 6 months** |
| | The last inspection is **over a year old**  |
| 🟠 **Medium** | 2 lesser problems  |
| | 1 major problem  and **within 6 months** |
| | The last inspection is **over 6 months old** |
| 🟢 **Low** | 1 lesser problem |
|            |                           No problems found                                                   |

