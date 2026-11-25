# Setting up DHIS2

The app depends on a settings entry and a program setup in DHIS2. This is already in place on the group instance. This page lists what the app expects, for anyone who wants to run it on another instance.

The app needs:

- DHIS2 2.42 or newer.
- The **School Inspection** event program, and the program that holds the **recommendations**.
- The census data set (**EMIS Toolkit - Primary Tool**).
- The schools to inspect assigned to both programs (Maintenance → Program → Organisation units). Only these schools appear in the app.
- Each inspector's organisation units. The school cluster is the assigned schools within them.

## The inspection program (event program without registration)

An event program with one stage. The app builds the form from the stage, so the questions, sections, order, options and compulsory flags are all read from DHIS2. The app finds the questions it needs by the **code** of the data element:

| Code | Question |
| --- | --- |
| `SI_INSPECTION_TYPE` | Inspection type (options `ROUTINE_INSPECTION` and `FOLLOWUP_INSPECTION`) |
| `SI_TOILET_COUNT`, `SI_TOILET_CONDITION` | Toilets: number, condition |
| `SI_CLEAN_WATER_AVAILABLE`, `SI_CLEAN_WATER_CONDITION` | Clean water: available, condition |
| `SI_HANDWASH_FACILITY_AVAILABLE`, `SI_HANDWASH_FACILITY_CONDITION` | Handwashing: available, condition |
| `SI_ELECTRICITY_AVAILABLE`, `SI_ELECTRICITY_CONDITION` | Electricity: available, condition |
| `SI_COMPUTER_LAB_AVAILABLE`, `SI_COMPUTER_LAB_CONDITION` | Computer lab: available, condition |
| `SI_CLASSROOM_COUNT`, `SI_CLEAN_SECURE_CLASSROOM_COUNT` | Classrooms: total, clean and secure |
| `SI_ANTIBULLYING_POLICIES_AVAILABLE` | Anti-bullying policy: available |

- A **condition** question comes directly after its Yes/No or number question. It is only asked if the answer is Yes, or above 0.
- Condition answers use the option codes **1 to 4** (1 Inadequate, 2 Needs improvement, up to 4 Outstanding). The priority treats 1 and 2 as poor condition, and the report uses the codes to show improvement or decline.
- The prefix "SI - " is removed from the question text.
- The codes are listed in the settings (`validationRules`, `priorityRules` and `censusComparisons`), so the rules can be changed there without changing the app.

## The recommendations program (event program without registration)

A second event program with one stage, where **each recommendation is an event** on the school. It needs three data elements, which the app finds by their **type**, not by code or ID:

- a **long text** element: what should be improved
- an element with an option set containing the options **`DONE`** and **`NOT_DONE`**: the status
- a **plain text** element (no option set): the ID of the inspection event the recommendation came from

New recommendations are saved as `NOT_DONE`. When an inspector marks an earlier one as done, the same event is updated to `DONE`. If the program is missing or has other elements, the app shows "The recommendation program is not set up" with the three elements it needs.

## App settings (data store)

The app takes its settings from the data store instead of hard-coded IDs. Without them the app shows "The app settings are missing".

1. Open the **Data Store Manager** in DHIS2.
2. Create the namespace `school-inspection` with the key `config`.
3. Paste the contents of [`school-inspection-config.json`](school-inspection-config.json) as the value and adjust the IDs to the instance.
4. Make sure every inspector can read it.

The settings contain:

- `scopeId`: optional organisation unit (for example a district) that narrows the school cluster. Without it, the inspector's own organisation units are used.
- `programId`, `recommendationsProgramId`, `censusDatasetId`: the two programs and the census data set.
- `censusYears` and `censusComparisons`: how many census years to load, and which inspection question is compared with which census data element.
- `validationRules`: limits for answers (maximum values, warning thresholds, "not more than", largest change since the last inspection).
- `priorityRules`: which questions count towards a school's priority.

Questions and census data elements are found by their **code** (for example `SI_TOILET_COUNT`), not by ID, so the form follows the program in DHIS2.

## Visit plans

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
