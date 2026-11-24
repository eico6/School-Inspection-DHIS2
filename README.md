# School Inspection — Group 12
DHIS2 application for school inspectors in Edutopia: see which schools need a visit, plan the visits, look up what the last inspection found, and record a routine or follow-up inspection.

See [SETUP.md](SETUP.md) for startup instructions and [inspection-api-overview.md](inspection-api-overview.md) for the API contract.

## Functionality

### School visit planner (works against DHIS2)

**Assigned schools (`#/`)** is the landing page. It lists the schools below Banjul district that the School Inspection program is assigned to (only those can be inspected). The five schools of the inspector are chosen in DHIS2, by assigning the program to them. Each school has one reason to visit, its priority, and by default the list is sorted by it:

| Order | Reason | Which schools | Why it has this place |
| --- | --- | --- | --- |
| 1 | Missed visit | A planned visit whose date passed without an inspection | The inspector already promised this visit. Longest overdue first. |
| 2 | Visit planned | An upcoming visit is in the inspection plan | The inspector has already decided to go. Soonest visit first. |
| 3 | Follow-up | Inspected in the last 6 months, and that inspection left points to follow up | A follow-up has to take place within 6 months, so these visits have a deadline. Earliest deadline first. |
| 4 | Never inspected | No inspection on record | Nothing is known about the school. Schools that opened in the last 3 years come first. |
| 5 | Routine | Last inspected more than 6 months ago | The follow-up window has closed. Longest wait first. |
| 6 | Up to date | Inspected in the last 6 months, nothing to follow up | No visit is needed now. |
| last | Closed | Registered as closed in DHIS2 | Should not be visited. |

A point to follow up is a facility the school does not have, a condition rated Inadequate or Needs Improvement, or a recommendation that is not done. Above the list, a "Next visit" card (the date as a tile, "Next visit · Tomorrow at 12:00", "Today's visit · 12:00" in blue, or "Missed visit · 2 days overdue" in red, then the school and the type) shows the next planned visit (a missed visit first) whatever the filters say, with a Start inspection button (with the planned type) and a "…" menu to reschedule or remove the visit. On a tablet (1024 px or narrower) Start inspection moves into the "…" menu. The inspector can search by name or code, choose in a dropdown to show All schools, Planned visits or Missed visits (each with its count), and sort by school name, priority, last inspection or next visit (both ways) with the column headers. Each row shows the school with its location, its priority, the last inspection, the next visit (date, time, how far away, note; "Not planned" when there is none), and the type of the planned visit (Routine or Follow-up) in the next visit cell. Each row has one "…" button that opens a menu with the actions for that school: Start inspection (with the planned type, also for a missed visit), Plan visit (a school without a visit), Reschedule and Remove visit. Plan visit, next to New inspection, opens the plan form and comes back to this list.

**Why these schools are prioritised.** The priority (High, Medium, Low) is calculated from the school's latest inspection, and the popover on each tag lists the reasons. It uses what the inspection records and is cheap to check:
- High: no inspection on record or the last one is over a year old; no handwashing facility, toilets or clean water, or one of them in poor condition. These affect the health of pupils.
- Medium: the last inspection is over 6 months old (the follow-up window has closed); no anti-bullying policy; no electricity or computer lab, or in poor condition; fewer classrooms clean and secure than classrooms.
- Low: inspected in the last 6 months, no problems found.

By default the list is sorted by priority, High first, and within a level the school that was inspected longest ago comes first. We left out parameters the data in our instance does not hold or that we could not justify: exam results, requests from schools, and how hard the school is to reach.

**School (`#/schools/:schoolId`)** lists every inspection of the school, newest first; each one opens as a report with its answers (`#/schools/:schoolId/report?event=…`). Above the list, a card shows the school's visit: a date tile, a green "Planned" box and how far away it is, the type, and the full date and time, with Reschedule and a "…" menu (Remove visit); a red "Missed" box and "3 days overdue" for a missed visit; or "No planned visit" with a Plan visit button. The inspector can also start an inspection from here.

A visit is marked Completed when the school gets a new inspection, also when the inspector came on another day than planned; completed visits are not listed anywhere, the inspection itself is in the school's history.

**Plan visit (`#/plan/new`)** takes the school, the date, an optional time, the type (Routine or Follow-up) and a note. It shows the school's location, last inspection and reason to visit. It suggests the type for the chosen date: Follow-up up to 6 months after the last inspection, otherwise Routine. It warns when a follow-up is planned after that deadline or at a school that was never inspected, when the school is closed, when inspections cannot be saved for the school, and when another school has a visit on the same day (stronger when it is at the same time); the inspector can still save after these. A school has one visit at a time, so the form does not save when the school already has a planned or missed visit: reschedule or remove that one first. Reschedule shows the same warning for the new date and time.

The plan is saved in DHIS2, so it is the same on every computer and tablet the inspector uses.

### Inspection

Start inspection, the grouped form, review and submit work against DHIS2.

- **The form** is read from the inspection program in DHIS2: its sections (Administration, Infrastructure, Resources), questions, answer choices and which questions are compulsory. A change there shows in the app without a new version. In a follow-up, each question shows the answer from the latest inspection ("Last time"). Toilets, electricity, clean water, handwashing and computer lab also show the school's latest census value ("School records 2025: 38"), in both inspection types. A rating (condition) question appears only after Yes to the question before it (or a number above 0); after No it is left blank and not sent.
- **Validation:** the inspector cannot go to the next section, to the recommendations or to the review until every shown question has a valid answer. Numbers must be 0 or more, whole numbers for counts, clean and secure classrooms cannot be more than the number of classrooms, and classrooms (100) and toilets (200) have a highest possible answer against typing mistakes (500 for 50); that error shows as soon as it is typed. The inspection date starts at today and cannot be in the future. Typing the address of a later step does not skip this.
- **Warnings while answering:** under a question, a yellow warning asks the inspector to check an unusual answer: a number above the usual (over 40 classrooms, over 50 toilets), a number much higher or lower than at the latest inspection (more than double or less than half, classrooms 25 %, at least 3 apart; in both inspection types), or an answer that differs from the school records (census). A Yes/No answer that changed since the latest inspection gets a grey note. Warnings never block. On the review, numbers above the usual are listed as "Higher than usual".
- **Start inspection** offers Follow-up only when the school was inspected at most 6 months before the inspection date. A school that has never been inspected, or whose last inspection is older, gets a routine inspection only, with a notice that says why.
- **Previous recommendations** (follow-up) are one checklist of every recommendation that is not done yet, from all earlier inspections, with the visit each came from. The inspector ticks the ones that are done; unticked means not done yet.
- **New recommendations** are one list on the Recommendations step. "New recommendation" opens a small form for the text, each one can be edited, and removing one asks for confirmation first. The review and confirmation pages show the same list.
- **How recommendations are saved:** each one is an event of its own DHIS2 program, School Inspection Recommendations (text, status Done or Not done, and the inspection it came from). One request saves the inspection, its new recommendations and the earlier ones that were ticked as done, all or nothing.
- **Review** compares the new answers with earlier data: with the latest inspection (follow-up) and with the yearly school records (the census, both types, for the five questions the census has). At the top, a "Check before you submit" box lists what to look at once more, grouped as "Different from the school records" (a different Yes/No, or a number at least 25 % and 2 away) and, in a follow-up, "Changed since the last visit" ("was 20, now 12"). Each line is a link that scrolls to its row, and the rows that differ from the school records have a pale yellow background. When nothing differs the box says "Nothing to check". It is a prompt, not an error: the school may have changed, so the inspector can still submit. In the sections, each question has two columns, the question and "This visit": the answer in bold, and in small print under it what it can be compared with ("Last visit: 20 · School records 2025: 38"). For a number in a follow-up, an arrow shows the change since the last visit ("▲ 4" up, "▼ 4" down). The Recommendations panel under the sections shows, for a follow-up, the earlier open recommendations with Done or Not done (as ticked) and the new ones from this visit, each group with its own Edit button, and "Still to do after this visit": the earlier ones not ticked plus the new ones, which is what the next follow-up will ask about. The sections can be opened and closed. Submit inspection asks "Are you sure?" first.
- **Feedback:** DHIS2 alerts say whether the inspection was saved (green) or not (red, with the reason from the import report). If DHIS2 rejects it, the entries are kept.

### Offline work

- The app opens without a connection after one online visit (PWA). The form, the schools and a school's history are kept on the device and used when DHIS2 cannot be reached; the planner says when the copy it shows was saved.
- Submit saves the inspection on the device first, then sends it. Without a connection it stays in the outbox and is sent automatically when DHIS2 can be reached. Each inspection has its own UID, so a retry cannot create a second one.
- DHIS2's Online/Offline badge shows how many inspections are waiting. The planner lists them under "Waiting to send", where a refused one can be tried again or deleted, and shows when the last one was sent. The confirmation page says when an inspection was only saved on the device.

Answers and recommendations that have not been submitted are lost on refresh.

## Implementation

React 18 on the DHIS2 App Platform, `@dhis2/ui`, CSS Modules, React Router with `HashRouter`. All requests go through `@dhis2/app-runtime`.

- `src/hooks/SchoolsProvider.jsx` reads the area the app works in (`SCOPE_ID`, Banjul district, in `src/constants.js`), then its schools, all inspection events and the schools the program is assigned to. `src/utils/schools.js` turns that into one object per school. `src/hooks/InspectionFormProvider.jsx` reads the form from the program (`src/queries/form.js`).
- `src/hooks/PlansProvider.jsx` reads and saves the visit plan: one JSON document in the user's own data store (`userDataStore`). Every change first reads the saved plan again, so two tabs or devices do not overwrite each other. Format and reasons are in [inspection-api-overview.md](inspection-api-overview.md#6-visit-plans).
- `src/hooks/usePlanner.jsx` combines the two: each school with its reason to visit and planned visit, each planned visit with its state.
- The rules are plain functions: `src/utils/priority.js` (reasons and order), `src/utils/plans.js` (dates, visit states, storage format), `src/utils/form.js` (questions, answers, points to follow up), `src/utils/inspection.js` (inspection type, follow-up deadline, recommendations).
- `src/utils/form.js` turns the program into the form (`buildForm`: sections, questions, choices; the Inspection Type question is found by its option codes, not its UID) and has the answer rules: which questions are shown, required and valid, and how an answer is displayed. `src/hooks/useFormGate.jsx` keeps the inspector from going past an incomplete form.
- `src/hooks/useSchoolCensus.jsx` reads the school's census values (`src/queries/census.js`: raw `dataValueSets` for the five census data elements over the last 5 years, not analytics, which can lag). `CENSUS_QUESTIONS` in `src/constants.js` says which inspection question matches which census data element, because DHIS2 has no link between the two. `src/utils/census.js` takes the latest year per question, adds up the categories (toilets for boys, girls and special needs) and decides when an answer differs. `src/utils/warnings.js` combines the census, the latest inspection and the limits in `src/constants.js` (`MAX_ANSWER`, `WARN_ABOVE`, `MAX_CHANGE`) into the warnings shown under a question and on the review. The census is kept on the device like a school's history. Details are in [inspection-api-overview.md](inspection-api-overview.md#8-school-census-baseline).
- `src/hooks/useSubmitInspection.jsx` saves an inspection through the outbox (`buildEvent` in `src/utils/inspection.js`, `SUBMIT_INSPECTION` in `src/queries/inspection.js`) and returns the messages of the import report when DHIS2 rejects it. After a submit the schools are read again, so the planner shows the new inspection.
- `src/offline/` is the offline work, kept in IndexedDB through `idb`: `db.js` (the database), `outbox.js` (inspections waiting to be sent), `eventIds.js` (UIDs for new inspections), `snapshot.js` (saved copies of what was read), `sync.js` (sending) and `OfflineProvider.jsx` (sends when DHIS2 can be reached and writes the message next to the Online/Offline badge). `src/hooks/useSnapshotQuery.jsx` is a read that falls back to the saved copy; `src/components/OutboxPanel.jsx` is the "Waiting to send" list. Details are in [inspection-api-overview.md](inspection-api-overview.md#7-offline-work).
- `src/components/SchoolVisit.jsx` has the small pieces the planner pages share (reason tag, location, row actions, warnings). `src/components/InspectionLayout.jsx` has the shared layout components.

### Assumptions

- **One inspector, five schools.** The app works in Banjul district on purpose (`SCOPE_ID`), not in the areas assigned to the user, and shows only the schools the program is assigned to. The "Kanifing Cluster" of the guide does not exist in our instance, and Kanifing is out of scope.
- **Six months** is 183 days, counted from the date of the inspection.
- **A follow-up is only due when there is something to follow up.** A school that was inspected recently and had no missing facility, no low rating and no open recommendation is Up to date.
- **A new school** opened less than 3 years ago. DHIS2 stores 1 Jan 1970 when the opening date is unknown; that is read as unknown.
- **Parameters we do not use**, because the database has no data for them: examination results, requests from schools, and how accessible a school is at different times of the year. The note of a planned visit is the place for such reasons ("Head teacher asked for a visit"). The school census is not used for the order either: its learner numbers stop in 2023 and jump between years (Campama: 175 in 2021, 29 in 2022).
- **The census is compared only where it means the same thing.** The baseline data set "EMIS Toolkit - Primary Tool" has values for 2020–2025 for most of our schools, but for the inspection questions only toilets, electricity, drinking water, handwashing and computers have values. Classrooms, library and computer lab have values only for one school in 2020 (checked 23 Nov 2026), so they are not compared. The census counts toilet stances (17–42 per school) where inspections count toilets (2–6), so only more toilets than stances is pointed out; and only a computer lab where the census has no computers. The ratings (condition) have no census counterpart.
- **Location** is the district and region of the school. DHIS2 has a map position (coordinates) for some schools (17 of the 35 in Banjul), which the app does not use. No school has an address.
- **The plan is personal.** Each inspector has their own plan, and the time of a visit is optional.

## Missing or not working

- **Albion LBS is registered as closed** since 31 Aug 2026 but has an inspection dated 15 Sep 2026. The planner lists it last, as Closed. (On 13 Nov the inspection program was assigned to all schools in Banjul and Kanifing; before that only 3 schools accepted inspections. Only the five schools of the inspector should stay assigned.)
- **Recommendations are not tested against DHIS2 yet.** The two programs and the recommendation events are built, but a real submit with new recommendations, and a tick that marks an older one done, still has to be tried. The planned visit is linked to its inspection by the rule above; `complete(planId, eventId)` from `usePlans()` is not called after a submit.
- **Offline work is partly done.** Not built yet: answers that survive a refresh (they are lost until submitted), loading every school's history in advance (a school's history is available offline only after its page was opened online), clearing the saved data at sign-out, and offline use of the visit plan (it needs a connection to load and save). The first visit must be online, and the offline behaviour should be tested on a built and deployed version, not only with `npm start`.
- **No map in the app.** A school's map position is not read or shown.
- **On a screen narrower than about 1000 px** the tables scroll sideways.
