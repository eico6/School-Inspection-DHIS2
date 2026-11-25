# School inspection API

Use this reference when implementing school selection, form loading, history, submission, and recommendation updates. It defines the API contract and the app's note formats.

| Request | What we use it for |
| --- | --- |
| `GET /api/organisationUnits/{SCOPE_ID}` | The area the app works in (Banjul district, `SCOPE_ID` in `src/constants.js`). |
| `GET /api/organisationUnits?filter=path:like:{id}&filter=level:eq:4` | The schools below that area. |
| `GET /api/programs/UxK2o06ScIe?fields=organisationUnits[id]` | The schools the program is assigned to; only those are shown. |
| `GET /api/system/id?limit=n` | New event UIDs, kept on the device for inspections finished offline. |
| `GET /api/programs/UxK2o06ScIe` | Get the inspection form: sections, questions and answer choices. |
| `GET /api/programStages/eJiBjm9Rl7E` | Get questions separately, if needed. |
| `GET /api/optionSets/{id}` | Get answer choices separately, if needed. |
| `GET /api/tracker/events?program=UxK2o06ScIe&orgUnit={schoolId}` | Get a school's previous inspections. |
| `GET /api/tracker/events/{eventId}` | Get one inspection. |
| `POST /api/tracker?async=false` | Save a new inspection. |
| `GET /api/tracker/events?program=UTyQNH9E9Hy&orgUnit={id}&orgUnitMode=DESCENDANTS` | Read the recommendations (one event each) of a school or a district. |
| `GET /api/userDataStore/school-inspection/visit-plans` | Read the inspector's visit plan. |
| `PUT /api/userDataStore/school-inspection/visit-plans` | Save the inspector's visit plan. |

All requests use `https://research.im.dhis2.org/in5320g12` and require login. `fields` selects what the response includes.

API reads and metadata were verified on **4 November 2026**, against **DHIS2 2.42.7.1**. The Inspection Type ID, option set and option codes were checked against the instance on **16 November 2026**. Which schools accept inspections (section 1) and the visit plan requests (section 6) were checked on 10 November 2026. Creation (including the new type answer) and note-update requests below still need write testing; read access and reported permissions alone do not prove an import will succeed.

## How the data fits together

| Term | Meaning in our app |
| --- | --- |
| Organisation unit | A school, district or region. |
| Program | School Inspection: the overall inspection configuration. |
| Program stage | The questionnaire. Our program has one stage, also called School Inspection. |
| Data element | A question in the questionnaire. |
| Option set | The allowed choices for a question. |
| Event | One inspection: a school, a date and answers linked to question IDs. |
| Note | A free-text comment attached to an inspection, separate from the question answers. |

Every inspection uses the same program and stage. Each visit creates a new event.

## 1. Find the school

The app works in one area on purpose: the district Banjul (`RlPlK44dtoo`, `SCOPE_ID` in `src/constants.js`), for one inspector with five schools. It does not use what `GET /api/me` returns. The account still has to be able to see Banjul. (The account is assigned to Banjul and Kanifing; Kanifing is out of scope.)

An area can be a district, region or the whole country, so schools are found by level (`level:eq:4` under the area's path), not through `children`.

The schools shown are the level 4 schools below Banjul that the program is assigned to. The five are chosen in DHIS2 (Maintenance → Program → Organisation units), not in code. The app reads the program's organisation units together with the schools (`programs/UxK2o06ScIe?fields=organisationUnits[id]`).

[Get schools under Banjul district](https://research.im.dhis2.org/in5320g12/api/organisationUnits/RlPlK44dtoo?fields=id,displayName,children%5Bid,displayName%5D)

Response excerpt:

```json
{
  "id": "RlPlK44dtoo",
  "displayName": "Banjul",
  "children": [
    { "id": "mZPX3GEYsZW", "displayName": "Rev. J.C. Faye Memorial SSS (Banjul)" }
  ]
}
```

Use the selected school’s `id` as `orgUnit` in inspection requests.

### Which schools accept inspections

On **13 November 2026** the program is assigned to all 537 schools in Banjul and Kanifing (3,550 organisation units in total). On 10 November it was assigned to only 3 schools: Atta Awun Islamic LBS (`RVonF1pqAyH`), Albion LBS (`Shc3qNhrPAz`) and Bethel LBS (`UHeYtNeR3CM`).

DHIS2 rejects an inspection for a school that is not assigned. On 10 November a validate-only import (`POST /api/tracker?async=false&importMode=VALIDATE`, which stores nothing) for Campama LBS (`IT3x07NwCxd`) answered `409` with `E1029: Event OrganisationUnit and Program do not match`.

The assigned schools are read with the schools (`programUnits` in `src/queries/schools.js`); `school.canInspect` from `useSchools()` is false when that list could not be read, and the app then warns. The group intends to leave only its five schools assigned.

Two things in the data to know about when testing:

- Albion LBS (`Shc3qNhrPAz`) has a closing date of 31 Aug 2026, and an inspection dated 15 Sep 2026.
- Albion LBS (Banjul) (`vCrGxfUrgMN`) is another organisation unit. It has one inspection that was never completed (status `ACTIVE`, 1 Aug 2026), with 10 of the 17 questions answered, a rating of `5` (not on the 1–4 scale) and a value for a question that is no longer on the form (`IKiSAA19Xvl`).

## 2. Load the inspection form

[Get the program and its stage](https://research.im.dhis2.org/in5320g12/api/programs/UxK2o06ScIe?fields=id,displayName,programType,programStages%5Bid,displayName%5D):

```json
{
  "id": "UxK2o06ScIe",
  "displayName": "School Inspection",
  "programType": "WITHOUT_REGISTRATION",
  "programStages": [{ "id": "eJiBjm9Rl7E", "displayName": "School Inspection" }]
}
```

`WITHOUT_REGISTRATION` means each inspection is a standalone event linked to the school. No tracked entity or enrollment is needed.

[Get all questions and answer choices](https://research.im.dhis2.org/in5320g12/api/programs/UxK2o06ScIe?fields=programStages%5Bid,programStageDataElements%5Bcompulsory,dataElement%5Bid,displayName,valueType,optionSet%5Bid,displayName,options%5BdisplayName,code%5D%5D%5D%5D%5D)

Questions are under `programStages[0].programStageDataElements`. One question looks like this:

```json
{
  "compulsory": false,
  "dataElement": {
    "id": "gzhjCMe7OyS",
    "displayName": "SI - Computer lab condition",
    "valueType": "INTEGER_POSITIVE",
    "optionSet": {
      "id": "SGCIMWrjdpI",
      "displayName": "Quality Condition - School Inspection",
      "options": [
        { "displayName": "Inadequate", "code": "1" },
        { "displayName": "Needs Improvement", "code": "2" },
        { "displayName": "Good", "code": "3" },
        { "displayName": "Outstanding", "code": "4" }
      ]
    }
  }
}
```

- `valueType`: the answer type, such as number or yes/no.
- `compulsory`: whether an answer is required. The original 17 questions were optional in the metadata verified on 4 November. Since then the yes/no and the "number of" questions have been made compulsory in DHIS2. The app reads the flag and does not let the inspector past a section until the questions that apply are answered. The chosen Inspection Type is recorded along with the answers.
- `optionSet`: allowed choices. Display the label and save the code: **Good → `"3"`**. All rating questions share this scale.

### Question order and validation

The stage has the sections **Administration**, **Infrastructure** and **Resources** (created 16 Nov 2026). The app requests `programStages[programStageSections[id,displayName,sortOrder,dataElements[id]]]` together with the question metadata (`src/queries/form.js`) and builds the form from it (`buildForm` in `src/utils/form.js`). Match the section's question IDs to `programStageDataElements`; do not assume the returned array is in presentation order. A question outside every section is shown under "Other questions". The Inspection Type question is found by its option codes, not by its UID, and is left out of the sections, because the inspector chooses it on the start page.

Use each field's metadata for validation: availability fields are `BOOLEAN`, ratings use their option codes, the two classroom fields are `NUMBER`, and toilet count is `INTEGER_ZERO_OR_POSITIVE`. Do not silently turn an unanswered field into zero or false, or impose integer-only validation on a `NUMBER` field just because its label describes a count.

Rules the app adds on top (`src/utils/form.js`):

- A rating (condition) question that follows a yes/no or a number question is asked only when that answer says the thing exists: Yes, or a number above 0. After No it is left blank and not sent. It is shown as "Not applicable", and it never blocks the inspector.
- A shown question needs a valid answer before the inspector can go to the next section, to recommendations or to the review. `0` is a valid number, a negative number is not.
- Classrooms clean and secure is asked only when the total number of classrooms is above 0. The answer cannot exceed that total (`NOT_MORE_THAN` in `src/constants.js`). Clearing the total or setting it to 0 clears the dependent answer.
- The date of an inspection cannot be in the future.

No program rules are currently configured (`programRules?filter=program.id:eq:UxK2o06ScIe`). Allow blank optional answers, but still handle server validation of types, dates, assignments, and permissions through the import report.

## 3. Read previous inspections

[Get the latest inspection for Atta Awun Islamic LBS](https://research.im.dhis2.org/in5320g12/api/tracker/events?program=UxK2o06ScIe&orgUnit=RVonF1pqAyH&order=occurredAt:desc&pageSize=1&fields=event,status,orgUnit,occurredAt,dataValues%5BdataElement,value%5D)

Response excerpt:

```json
{
  "events": [
    {
      "event": "c26Q3Att005",
      "status": "COMPLETED",
      "orgUnit": "RVonF1pqAyH",
      "occurredAt": "2026-09-15T09:00:00.000",
      "dataValues": [
        { "dataElement": "ya5SyA5hej4", "value": "20" },
        { "dataElement": "gzhjCMe7OyS", "value": "4" }
      ]
    }
  ]
}
```

The answers above mean **20 classrooms** and **Outstanding computer lab condition**. Use the question IDs to look up their labels in the form. An empty `events` array means no matching inspections.

`order=occurredAt:desc` sorts newest first. `pageSize=1` returns one inspection. Follow `pager.nextPage` for older results.

### Read inspection notes

`notes` contains comments on the inspection. Each entry has its own note ID. Request these alongside answers when loading the school history to decode recommendations. Inspection type is read from `dataValues`, not from new notes.

[Get inspections with notes](https://research.im.dhis2.org/in5320g12/api/tracker/events?program=UxK2o06ScIe&orgUnit=RVonF1pqAyH&order=occurredAt:desc&pageSize=1&fields=event,dataValues%5BdataElement,value%5D,notes%5Bnote,value,storedAt,createdBy%5BdisplayName%5D%5D)

One of the `"test"` notes, with only the requested properties:

```json
{
  "note": "wX5RUQISSMJ",
  "value": "test",
  "storedAt": "2026-10-26T09:55:04.916",
  "createdBy": { "displayName": "admin admin" }
}
```

The earlier history query does not request `notes`, so it leaves them out even when they exist. A missing property alone does not prove there are no notes. Request `notes` explicitly and handle both a missing property and an empty array:

```js
const notes = event.notes ?? [];
```

Notes work like a logbook: saved notes cannot be edited or deleted individually. Add a new note to correct an earlier one. [DHIS2 notes reference](https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-242/tracker.html#notes)

### Inspection type stored as an answer

The app uses the dedicated Inspection Type data element for the inspector's selection.

| Property | Value |
| --- | --- |
| Data element | `hf7hPfFGfch` — Inspection Type |
| Value type | `TEXT` |
| Option set | `fiSfU2rTNyu` — Inspection Type |
| Routine option | `ROUTINE_INSPECTION` — Routine |
| Follow-up option | `FOLLOWUP_INSPECTION` — Followup |

Save the inspector's setup selection as one item in the event's `dataValues`:

```json
{ "dataElement": "hf7hPfFGfch", "value": "ROUTINE_INSPECTION" }
```

Use `FOLLOWUP_INSPECTION` for a follow-up. Send the option code, not its display label or option-set ID. `ROUTINE` is not a valid code for this field. The six-month suggestion does not replace the inspector's choice, and event status such as `COMPLETED` is unrelated to inspection type.

History reads must request `dataValues[dataElement,value]` and locate this data element to display the recorded type. Do not infer a missing value from the inspection date. Earlier inspections may have no type answer; legacy note fallback/migration remains a product decision to agree before implementation.

The data element must be assigned to the School Inspection stage for DHIS2 to accept it on import. Treat a missing type answer as an unknown recorded type. The earlier `[INSPECTION type=ROUTINE]` / `[INSPECTION type=FOLLOW_UP]` note convention is superseded for new submissions.

### Recommendations: a program of their own

Each recommendation is one event of the **School Inspection Recommendations** program (`UTyQNH9E9Hy`, an event program, `WITHOUT_REGISTRATION`, one non-repeatable stage). The program UID is the only UID in `src/constants.js`; its questions are read from the program and found by their type (`buildRecommendationForm` in `src/utils/recommendations.js`):

| Question | Value type | Holds |
| --- | --- | --- |
| Recommendation text | `LONG_TEXT` | What should be improved. |
| Recommendation status | `TEXT` with option set (`NOT_DONE`, `DONE`) | Whether it is done. |
| Recommendation inspection | `TEXT`, no option set | The UID of the inspection event it came from. |

The event's `orgUnit` is the school and its `occurredAt` the date of the inspection that made it. A recommendation has two states, `NOT_DONE` and `DONE`.

[Read a school's recommendations](https://research.im.dhis2.org/in5320g12/api/tracker/events?program=UTyQNH9E9Hy&orgUnit=RVonF1pqAyH&fields=event,status,orgUnit,occurredAt,dataValues%5BdataElement,value%5D). The planner reads them for the whole district with `orgUnitMode=DESCENDANTS`. A recommendation belongs to an inspection through its inspection value, and an open one (`NOT_DONE`) stays on the follow-up checklist until it is ticked done, whichever inspection it came from.

The earlier convention of `[REC id=… status=…]` notes on the inspection event is not used any more. An old note is an ordinary comment.

## 4. Save a new inspection

Send this example body to `POST /api/tracker?async=false`:

```json
{
  "events": [
    {
      "program": "UxK2o06ScIe",
      "event": "<uid of the inspection>",
      "programStage": "eJiBjm9Rl7E",
      "orgUnit": "RVonF1pqAyH",
      "occurredAt": "2026-10-28",
      "status": "COMPLETED",
      "dataValues": [
        { "dataElement": "hf7hPfFGfch", "value": "ROUTINE_INSPECTION" },
        { "dataElement": "ya5SyA5hej4", "value": "20" },
        { "dataElement": "XIgpDhDC4Ol", "value": "15" },
        { "dataElement": "Nvp4hIbXrzF", "value": "true" },
        { "dataElement": "gzhjCMe7OyS", "value": "4" }
      ]
    },
    {
      "event": "<uid of the recommendation>",
      "program": "UTyQNH9E9Hy",
      "programStage": "vNiRndtOEia",
      "orgUnit": "RVonF1pqAyH",
      "occurredAt": "2026-10-28",
      "status": "COMPLETED",
      "dataValues": [
        { "dataElement": "TWUCk5q1c11", "value": "Repair the library roof" },
        { "dataElement": "zOqGSI5t5j8", "value": "NOT_DONE" },
        { "dataElement": "eFRHDX2SWFD", "value": "<uid of the inspection event>" }
      ]
    }
  ]
}
```

Replace `orgUnit`, `occurredAt` and `dataValues` with the selected school, inspection date and entered answers. Send values as strings, including numbers and booleans.

When the classroom total is zero, omit the hidden clean and secure classroom count from `dataValues`. Its program stage data element must have `compulsory: false` in DHIS2, like the other conditional questions. The app requires an answer when the total is above zero.

Include the chosen inspection type in `dataValues`. One request saves the inspection, one recommendation event for each new recommendation, and, for follow-up inspections, the earlier recommendations the inspector ticked as done (section 5). The import is all or nothing: if any event is refused, none is saved. Every event has its own `event` UID (section 7), which the recommendation events carry in their inspection value. `buildSubmission()` in `src/utils/inspection.js` builds the events and `SUBMIT_INSPECTION` in `src/queries/inspection.js` sends them. Both programs must be assigned to the school, or the whole request is refused with `E1029`.

`async=false` returns the import report in the same request. Check the report before showing success. Keep the draft if saving fails.

## 5. Update a recommendation's status

A recommendation is marked done by sending its event again with the status `DONE`, in the same request that saves the inspection (`updatedRecommendationEvent` in `src/utils/recommendations.js`):

- Send the whole event: its UID, program, stage, school, `occurredAt`, `status`, and all three data values (text and inspection unchanged, status `DONE`). The import strategy is `CREATE_AND_UPDATE`, so the same request creates the new events and updates the old ones.
- Only ticked recommendations are sent. An unticked one is not touched.
- The recommendation program has no expiry (`expiryDays: 0`, `completeEventsExpiryDays: 0`), so older events can be updated. This was set up on 18 Nov 2026 and has not been write-tested yet; read access and reported permissions alone do not prove an import will succeed.

## 6. Visit plans

Checked on **10 November 2026**, with a throwaway key that was deleted again.

The visit plan is one JSON document per inspector in the user data store:

```text
GET /api/userDataStore/school-inspection/visit-plans
PUT /api/userDataStore/school-inspection/visit-plans
```

- `GET` answers `404` (`E1005`) until the first visit has been planned. Read that as an empty plan, not as an error.
- `PUT` creates the document the first time (`201`) and replaces it afterwards (`200`). There is no need for a separate `POST`.
- The user data store belongs to the logged-in user. Everyone who logs in as `in5320` shares one plan.

The plan is not stored as scheduled events, for these reasons:

- An event of an event program must have `occurredAt`, the date it happened. Without it the import fails with `E1031`. A planned visit would need a made-up `occurredAt` in the future, and would then be read as an inspection by every request for a school's inspections.
- Our server (2.42.7.1) does accept status `SCHEDULE` on such a future-dated event, but the DHIS2 2.43 documentation allows only `ACTIVE` and `COMPLETED` for event programs.
- An event can only be saved for a school the program is assigned to (see section 1), and a visit must be plannable for any school.
- A plan belongs to one inspector, and needs a type and a note. Events are shared and have no fields for those.

Both statements about the server were checked with validate-only imports, which store nothing.

```json
{
  "version": 1,
  "plans": [
    {
      "id": "plan-mhs3k2x1ab12cd",
      "schoolId": "RVonF1pqAyH",
      "date": "2026-11-14",
      "time": "09:00",
      "type": "FOLLOW_UP",
      "note": "Meet the head teacher",
      "status": "PLANNED",
      "lastInspectionAt": "2026-09-15T09:00:00.000",
      "knownInspectionIds": ["DJYl3sYCF19"],
      "rescheduleCount": 0,
      "createdAt": "2026-11-10T11:30:00.000Z",
      "updatedAt": "2026-11-10T11:30:00.000Z"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `id` | Made by the app. |
| `schoolId` | Organisation unit of the school. |
| `date`, `time` | Local date (`YYYY-MM-DD`) and time (`HH:MM`) of the visit. `time` is `""` when no time was planned. |
| `type` | `ROUTINE` or `FOLLOW_UP`. |
| `status` | `PLANNED`, `COMPLETED` or `CANCELLED`. Removing a visit requires confirmation and keeps the record as `CANCELLED`; no cancellation reason is collected. Older records may retain an unused `cancelReason` field. |
| `lastInspectionAt` | `occurredAt` of the school's latest inspection when the visit was planned, or `null`. |
| `knownInspectionIds` | Event ids of all the school's inspections when the visit was planned (`[]` if none). Missing in visits saved before 16 Nov 2026. |
| `eventId` | Only when `status` is `COMPLETED`: the inspection that completed the visit. |
| `rescheduleCount` | How many times the date was changed. |

"Upcoming" and "Missed" are not stored: a `PLANNED` visit is missed when its date has passed. A `PLANNED` visit is shown as completed when the school has an inspection that is not in `knownInspectionIds`, so a visit on another day than planned still counts, and a follow-up that was planned right after a routine inspection is not completed by that same inspection. The ids are needed because DHIS2 stores `occurredAt` without a time: two inspections on one day have the same `occurredAt`. A visit without `knownInspectionIds` (saved earlier) is completed by an inspection with `occurredAt` later than `lastInspectionAt`. One inspection completes one visit, the earliest planned (`resolvePlans` in `src/utils/plans.js`).

Before every save the app reads the document again and applies the change to what it just read. A plan that is open in two tabs or on two devices therefore keeps the visits from both. Check the result of the save; when it fails, keep what the inspector entered and say that it was not saved.

## 7. Offline work

Inspections can be finished without a connection. The data is kept on the device in IndexedDB (`src/offline/`, via `idb`); the app files themselves are cached by the platform (`pwa: { enabled: true }`).

| Store | Holds |
| --- | --- |
| `outbox` | A finished inspection with its exact `POST /api/tracker` event, status (`waiting`, `sending`, `failed`), attempts and the last error. |
| `eventIds` | Event UIDs from `GET /api/system/id`, used for new inspections. |
| `snapshot` | The last successful answer of the form, the schools, a school's history and its census values. |

How a submit works (`useSubmitInspection`, `src/offline/sync.js`):

1. The event gets a UID from the stock and is saved in the outbox before anything is sent.
2. It is sent with `importStrategy=CREATE_AND_UPDATE`. A retry carries the same UID, so a response that got lost on the way cannot create a second inspection.
3. A response with `status: OK` removes it from the outbox.
4. A refused import (HTTP 409 with a report, for example `E1029`) is shown to the inspector, and the item is removed again so the form can be corrected and sent anew. A refusal found by the background sync stays in the outbox as `failed`, with the reason, until the inspector tries again or deletes it.
5. No connection, an expired login or a server error leave the item `waiting`. The background sync sends it when `useDhis2ConnectionStatus` says DHIS2 can be reached, oldest first.

The inspector sees DHIS2's Online/Offline badge with a short message ("2 waiting to send"), a "Waiting to send" list on the planner, and "Last sent". When the planner shows the saved copy, a notice says when it was saved.

Not built yet: drafts that survive a reload, loading every school's history in advance (a school's history is only available offline after its page was opened online), clearing the saved data at sign-out.

## 8. School census (baseline)

The yearly school census is the aggregate data set **EMIS Toolkit - Primary Tool** (`x0V4c4DxJHE`, period type Yearly). The app reads the raw values of one school for the five data elements it can compare, over the last 5 years:

```
GET /api/dataValueSets?orgUnit=IT3x07NwCxd&dataElement=n0wlUuIV7ff,jsIM64TwSUm,b0YUzqNJf5v,v02n6FHpyKe,Cm2qphUpUuS&startDate=2021-01-01&endDate=2026-12-31
```

Raw values, not `/api/analytics`: only a few cells are needed, and analytics only has what was there when its tables were last built (13 Nov 2026 at the time of writing).

| Inspection question | Census data element | Census value |
| --- | --- | --- |
| Toilets for learners and teachers `I13NTyLrHBm` | Toilet stances `n0wlUuIV7ff` | Number per category (Male, Female, Special needs), added up |
| Electricity availability `StSl5ec9ROz` | Electricity `jsIM64TwSUm` | 1 or 0, shown as Yes or No |
| Clean water availability `I5QJq5pVF4N` | Drinking water `b0YUzqNJf5v` | 1 or 0 |
| Handwashing facility available `n9KwS4rY2HC` | Handwashing facilities `v02n6FHpyKe` | 1 or 0 |
| Computer lab availability `Nvp4hIbXrzF` | Computers `Cm2qphUpUuS` | 1 or 0 |

The mapping is `CENSUS_QUESTIONS` in `src/constants.js`. For each question the app uses the latest year with a value. Checked 22 Nov 2026: Campama, Wesley, St. Mary's, Methodist and Albion have values for 2020–2025; Garba Jahumpa only for 2020, which is outside the 5 years, so it shows none; Gambia SSS has none of them. The data set also has classrooms (`gAncEUIftwu`), library (`L1oRLuJzDXN`) and computer lab (`Pb97gs6xIlm`), but only Garba Jahumpa has values, for 2020 (checked 23 Nov 2026).

Two questions do not measure quite the same as the census, so the app points out a difference in one direction only (`CENSUS_DIRECTION`):

- Toilets: the census counts toilet stances (17–42 per school), inspections count toilets (2–6 in 2025). Only an answer **higher** than the census is pointed out.
- Computer lab: the census counts computers. Only **Yes** when the census has none is pointed out.

### Checks while answering

`src/utils/warnings.js` checks each answer against the census, the latest inspection (in both inspection types) and the limits in `src/constants.js`. Warnings are shown under the question and listed on the review; they never block.

| Check | Rule |
| --- | --- |
| Highest possible answer (`MAX_ANSWER`, an error) | Classrooms 100, toilets 200: about twice the highest value in the census and earlier inspections in Banjul and Kanifing (classrooms at most 23 in inspections, toilet stances at most 148) |
| Unusually high (`WARN_ABOVE`) | Classrooms over 40, toilets over 50 |
| Change since the latest inspection | Numbers: more than double or less than half, classrooms 25 % (`MAX_CHANGE`); always at least 3 apart. Yes/No: a grey note when it changed |
| Census | Yes/No different from the census; toilets and computer lab as above |

## Form fields

Ratings: **1 = Inadequate · 2 = Needs Improvement · 3 = Good · 4 = Outstanding** (option set `SGCIMWrjdpI`). The `SI -` label prefix is omitted below (the app also cuts it off). The app reads the form from DHIS2. Assigned schools priority uses the data element IDs for the answers it checks.

| Section | Question | Data element ID | Input |
| --- | --- | --- | --- |
| (start page) | Inspection Type | `hf7hPfFGfch` | Text option: `ROUTINE_INSPECTION` or `FOLLOWUP_INSPECTION` |
| Administration | Anti-bullying policies and interventions availability | `nKaKsAC77ZF` | Yes/no |
| Infrastructure | Number of classrooms | `ya5SyA5hej4` | Number |
| Infrastructure | Classrooms clean and secure | `XIgpDhDC4Ol` | Number, at most the number of classrooms |
| Infrastructure | Electricity availability | `StSl5ec9ROz` | Yes/no |
| Infrastructure | Electricity supply condition | `MH2eDd7qWxR` | Rating 1–4 |
| Infrastructure | Toilets for learners and teachers | `I13NTyLrHBm` | Integer ≥ 0 |
| Infrastructure | Toilets for learners and teachers condition | `IVFiIObhvFO` | Rating 1–4 |
| Infrastructure | Clean water availability | `I5QJq5pVF4N` | Yes/no |
| Infrastructure | Clean water availability condition | `SGbTS4E9ou3` | Rating 1–4 |
| Infrastructure | Handwashing facility available | `n9KwS4rY2HC` | Yes/no |
| Infrastructure | Handwashing facility condition | `ie3bFiVatHT` | Rating 1–4 |
| Resources | Library availability | `Y6DQqwTdhiZ` | Yes/no |
| Resources | Library condition | `IAomDvMcUDr` | Rating 1–4 |
| Resources | Computer lab availability | `Nvp4hIbXrzF` | Yes/no |
| Resources | Computer lab condition | `gzhjCMe7OyS` | Rating 1–4 |
| Resources | Playground availability | `XThfmg6f2oC` | Yes/no |
| Resources | Playground condition | `JzZfwXtdL6G` | Rating 1–4 |

The sections are the ones in DHIS2 and their names can change there without any change in the app.

## School priority

| Priority | When a school gets it |
|---|---|
| **High** | The school has never been inspected, its last inspection was **more than 183 days ago**, or that inspection recorded a problem with **handwashing, toilets, or clean water**. |
| **Medium** | No High rule applies, and the last inspection was below **183 days ago** or recorded a problem with **anti-bullying policy, electricity, classroom cleanliness and security, or the computer lab**. |
| **Low** | Neither High nor Medium applies. |

## In the app

Use `useDataQuery` to read and `useDataMutation` to submit. Resource names omit `/api/`: use `programs` or `tracker`.
