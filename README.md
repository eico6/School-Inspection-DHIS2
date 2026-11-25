# School Inspection - Group 12

A DHIS2 app for school inspectors in Edutopia. Our chosen additional requirements are **1: School visit planner** and **4: Offline work**. Our extra feature is **drafts**.

## Functionality

- **School overview:** See the schools in the inspector's cluster with a priority (High, Medium, Low), filter them, and open previous inspection reports.
- **Visit planning:** Plan, reschedule and remove visits for a school with date, time and inspection type.
- **Inspections:** Carry out routine and follow-up inspections, with earlier answers shown in follow-ups. Inspectors add recommendations and mark earlier ones as done.
- **Validation and review:** Answers are validated and unusual values are flagged. Before submitting, the review compares the inspection with the last one and with school census data.
- **Drafts and offline work:** Save and resume an unfinished inspection. Inspections can be submitted without a connection and are sent automatically when DHIS2 is reachable again.

## Implementation

**Technology.** The app is built with React and JavaScript on the DHIS2 App Platform, with React Router for navigation and CSS Modules for styling. It talks to DHIS2 through `@dhis2/app-runtime` and uses the DHIS2 UI library for components, so it works with the logged-in session and needs no credentials of its own.

**Configuration and data.** The app takes its settings (program, census data set, validation limits and priority rules) from an entry in the DHIS2 DataStore. The inspection form is built from the DHIS2 program: sections, questions, answer types and options all come from DHIS2, and questions are found by their data element code. The inspector's cluster is the schools assigned to the program inside the inspector's own organisation units. Inspections and recommendations are read from the Tracker API as events.

**What we set up in DHIS2.** We edited the School Inspection event program, and the form follows it: when a question or a section is added or changed in DHIS2, the form changes with it, without any change to the app. A new question is shown and saved straight away. Limits, priority and census comparisons for it are added in the settings entry. We also added our own data element for the inspection type (Routine or Follow-up), since the app needs to tell the two apart. Recommendations live in a separate School Inspection Recommendations event program without registration, with its own data elements and an option set for the status (done or not done). The app keeps two kinds of data store entries: a global one for the settings (validation rules, priority rules and the comparison with school records), and a user data store entry for each inspector's visit plans.

**Visit planning and priority.** Planned visits are stored per user in DHIS2's userDataStore, and the app warns about date and time clashes. The priority of each school (High, Medium or Low) is calculated in the app from the inspection history, the problems recorded in the last inspection and unresolved recommendations.

**Validation, review and submit.** Answers are validated in the form against the question types and the limits in the settings. The review step shows the new answers next to the last inspection and the school's census records, so unusual values stand out. A submission is one Tracker import with the inspection and its recommendations, and the app checks the import report before it tells the inspector that the inspection was saved.

**Offline work and drafts.** The App Platform's PWA support caches the app itself. IndexedDB stores the data that was loaded while online (schools, inspection history and census data), saved drafts and the inspections waiting to be sent. Queued inspections are sent automatically when DHIS2 is reachable again, and the inspector can see what is pending, sent or failed.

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
- A school's priority is based on the inspection data: how long since the last inspection, problems found in basic facilities, and recommendations that are still open. We did not use other factors, such as exam results, requests from schools or accessibility, because the app only works with the inspection program.

## Missing functionality and limitations

- Visit plans cannot be changed or added offline.
- Drafts are stored only on the device, so they cannot be continued on another device. They are removed after seven days.
- The app needs the DHIS2 setup (settings entry and programs) to work.
- The app does not support a PDF export functionality for school inspection reports. This was a planned functionality, but was scrapped due to limited time.
- Offline, the app shows the data from the last online visit. Inspections made by others, or changes in DHIS2 since then, are not visible until the inspector is back online.
- There are no reminders or notifications for planned visits. The inspector sees them on the dashboard.
- Schools, inspections and recommendations are fetched using paging: false to simplify client-side priority calculations. This is sufficient for the current cluster size, but larger datasets would require server-side pagination and more targeted queries. Tables currently use client-side pagination.
