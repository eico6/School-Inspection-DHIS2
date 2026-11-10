# School inspection API

Use this reference when implementing school selection, form loading, history, submission, and recommendation updates. It defines the API contract and the app's note formats.

| Request | What we use it for |
| --- | --- |
| `GET /api/me` | Find the areas assigned to the logged-in user. |
| `GET /api/organisationUnits/{id}` | Get school details or a district’s schools. |
| `GET /api/programs/UxK2o06ScIe` | Get the inspection form, questions and answer choices. |
| `GET /api/programStages/eJiBjm9Rl7E` | Get questions separately, if needed. |
| `GET /api/optionSets/{id}` | Get answer choices separately, if needed. |
| `GET /api/tracker/events?program=UxK2o06ScIe&orgUnit={schoolId}` | Get a school's previous inspections. |
| `GET /api/tracker/events/{eventId}` | Get one inspection. |
| `POST /api/tracker?async=false` | Save a new inspection. |
| `POST /api/tracker?async=false&importStrategy=UPDATE` | Append a recommendation status note to an existing inspection. |
| `GET /api/userDataStore/school-inspection/visit-plans` | Read the inspector's visit plan. |
| `PUT /api/userDataStore/school-inspection/visit-plans` | Save the inspector's visit plan. |

All requests use `https://research.im.dhis2.org/in5320g12` and require login. `fields` selects what the response includes.

API reads and metadata were verified on **4 November 2026**, against **DHIS2 2.42.7.1**. Creation and note-update requests below still need write testing; read access and reported permissions alone do not prove an import will succeed. The sections marked **10 November 2026** were checked on that date: which schools accept inspections (section 1), the Inspection Type question (section 3) and the visit plan requests (section 6).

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

[Get the user’s assigned areas](https://research.im.dhis2.org/in5320g12/api/me?fields=organisationUnits%5Bid,displayName,children%5Bid,displayName%5D%5D)

An assigned area can be a district, region or the whole country. Its children are not necessarily schools.

The current account is assigned to Banjul and Kanifing districts. Read assignments from `me` rather than hard-coding those districts. Confirm the selected school is assigned to the inspection program through `organisationUnits/{id}?fields=id,displayName,programs[id]` before offering data entry.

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

### Which schools accept inspections (10 November 2026)

The program is assigned to **3 schools**, all in Banjul: Atta Awun Islamic LBS (`RVonF1pqAyH`), Albion LBS (`Shc3qNhrPAz`) and Bethel LBS (`UHeYtNeR3CM`). The other 534 schools in Banjul and Kanifing are not assigned. [List the assigned schools](https://research.im.dhis2.org/in5320g12/api/programs/UxK2o06ScIe?fields=organisationUnits%5Bid,displayName%5D).

DHIS2 rejects an inspection for a school that is not assigned. Checked with a validate-only import (`POST /api/tracker?async=false&importMode=VALIDATE`, which stores nothing): Campama LBS (`IT3x07NwCxd`) answers `409` with `E1029: Event OrganisationUnit: IT3x07NwCxd and Program: UxK2o06ScIe, do not match.`, and Atta Awun Islamic LBS answers `200 OK`.

The app reads the assigned schools together with the form (`school.canInspect` from `useSchools()`). Assigning the program to more schools is done in the Maintenance app and is a decision for the group.

Two things in the data to know about when testing:

- Albion LBS (`Shc3qNhrPAz`) has a closing date of 31 Aug 2026, and an inspection dated 15 Sep 2026.
- Albion LBS (Banjul) (`vCrGxfUrgMN`) is another organisation unit. It is not assigned to the program, but has one inspection that was never completed (status `ACTIVE`, 1 Aug 2026). That inspection answers 10 of the 17 questions, has a rating of `5` (not on the 1–4 scale) and a value for a question that is no longer on the form (`IKiSAA19Xvl`, "DELETE-CHK electricity supply").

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
- `compulsory`: whether an answer is required. All 17 questions have this set to `false`.
- `optionSet`: allowed choices. Display the label and save the code: **Good → `"3"`**. All rating questions share this scale.

### Question order and validation

The stage has one API section, **Inspection form**. Request `programStages[programStageSections[id,displayName,sortOrder,dataElements[id]]]` along with the question metadata to get its ordered question IDs. Match these IDs to `programStageDataElements`; do not assume their returned array is in presentation order. Individual field `sortOrder` values have gaps and a duplicate. The API does not define the prototype's separate sections.

Use each field's metadata for validation: availability fields are `BOOLEAN`, ratings use their option codes, the two classroom fields are `NUMBER`, and toilet count is `INTEGER_ZERO_OR_POSITIVE`. Do not silently turn an unanswered field into zero or false, or impose integer-only validation on a `NUMBER` field just because its label describes a count.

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

`notes` contains comments on the inspection. Each entry has its own note ID. Request these alongside answers when loading the school history so recommendations and inspection type can be decoded too.

[Get inspections with notes](https://research.im.dhis2.org/in5320g12/api/tracker/events?program=UxK2o06ScIe&orgUnit=RVonF1pqAyH&order=occurredAt:desc&pageSize=1&fields=event,notes%5Bnote,value,storedAt,createdBy%5BdisplayName%5D%5D)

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

### Inspection type (10 November 2026)

The form got an **Inspection Type** question on 10 November 2026 (created by `admin` at 11:13 server time): data element `H3KCOzXt2GQ`, value type `TEXT`, option set `nuXzgK5uk2o` with the codes `ROUTINE_INSPECTION` and `FOLLOW_UP`. It is on the program stage but not in the "Inspection form" section, and no inspection has an answer to it yet.

The app reads the type from this answer first, and from the type note below when there is no answer (`inspectionTypeOf` in `src/utils/inspection.js`). How a new inspection should save its type has to be decided before submission is built: as this answer, as the note, or both. The note format below was written before the question existed.

A validate-only import (`importMode=VALIDATE`, stores nothing) accepts `{ "dataElement": "H3KCOzXt2GQ", "value": "FOLLOW_UP" }` on a `COMPLETED` event. The same check rejects a rating outside the scale: `E1125: Value 5 is not a valid option code in OptionSet SGCIMWrjdpI`.

### App metadata stored in notes

When this was written the questionnaire had no routine/follow-up field (see above for the question that was added later). Save the inspector's chosen type as a separate note on the new inspection:

```text
[INSPECTION type=ROUTINE]
[INSPECTION type=FOLLOW_UP]
```

These are alternatives: write one type note, reflecting the inspector's choice rather than the suggestion. An older event without this prefix has an unknown recorded type; its DHIS2 `status` (`COMPLETED`, for example) is not an inspection type.

Recommendations use a different prefix:

```text
[REC id=abc123 status=NOT_STARTED] Repair the library roof.
[REC id=abc123 status=DONE] Repair the library roof.
```

Generate a unique recommendation ID when creating it; retain it in subsequent status notes. Group recommendation notes by this ID and use `storedAt` to find the latest status, displaying one recommendation. Do not group by text or confuse the recommendation ID with the DHIS2 note ID. Parse only recognized prefixes as app metadata; existing unprefixed comments are ordinary notes, not encoded recommendation records.

## 4. Save a new inspection

Send this example body to `POST /api/tracker?async=false`:

```json
{
  "events": [
    {
      "program": "UxK2o06ScIe",
      "programStage": "eJiBjm9Rl7E",
      "orgUnit": "RVonF1pqAyH",
      "occurredAt": "2026-10-28",
      "status": "COMPLETED",
      "dataValues": [
        { "dataElement": "ya5SyA5hej4", "value": "20" },
        { "dataElement": "Nvp4hIbXrzF", "value": "true" },
        { "dataElement": "gzhjCMe7OyS", "value": "4" }
      ],
      "notes": [
        { "value": "[INSPECTION type=ROUTINE]" },
        { "value": "[REC id=abc123 status=NOT_STARTED] Repair the library roof." }
      ]
    }
  ]
}
```

Replace `orgUnit`, `occurredAt` and `dataValues` with the selected school, inspection date and entered answers. Send values as strings, including numbers and booleans.

Include the chosen type note and any new recommendation notes alongside `dataValues`. DHIS2 generates each note's ID, timestamp and author. The recommendation ID in the prefix is generated by our app and is independent of the note ID.

`async=false` returns the import report in the same request. Check the report before showing success. Keep the draft if saving fails.

## 5. Update a recommendation's status

Append a new note to the **original inspection**, even when the recommendation is completed during a follow-up visit. Keep its recommendation ID and text, changing only the status. This gives the app an updated recommendation while retaining the original note in DHIS2.

1. Load the original event and preserve its scalar fields, including its UID, school, program, stage, occurrence date, and completion status. Do not replace them with the current follow-up's values.
2. Send it to `POST /api/tracker?async=false&importStrategy=UPDATE`, with the new status note in `notes`. Unchanged collection items, including existing answers and notes, can be omitted; do not resend old notes as new comments. See the [Tracker update contract](https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-242/tracker.html#update).
3. Check the import report, then reload notes to derive the displayed recommendation status. Preserve the pending change and show the error if the update fails.

The program has expiry settings (`expiryDays: 15`, `completeEventsExpiryDays: 0`). The current account reports program/stage data write access and has `ALL` and `F_EDIT_EXPIRED` authorities, so it is suitable for testing older-event updates. Do not assume every inspector account has those privileges. Handle rejected updates without showing the recommendation as successfully saved. This path has not yet been write-tested.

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
- An event can only be saved for a school the program is assigned to (3 schools, see section 1). A visit must be plannable for any school.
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
| `status` | `PLANNED`, `COMPLETED` or `CANCELLED`. A removed visit is kept as `CANCELLED` with a `cancelReason`. |
| `lastInspectionAt` | `occurredAt` of the school's latest inspection when the visit was planned, or `null`. |
| `eventId` | Only when `status` is `COMPLETED`: the inspection that completed the visit. |
| `rescheduleCount` | How many times the date was changed. |

"Upcoming" and "Missed" are not stored: a `PLANNED` visit is missed when its date has passed. A `PLANNED` visit is shown as completed when the school has an inspection with `occurredAt` later than `lastInspectionAt`, so a visit on another day than planned still counts, and a follow-up that was planned right after a routine inspection is not completed by that same inspection. One inspection completes one visit, the earliest planned (`resolvePlans` in `src/utils/plans.js`).

Before every save the app reads the document again and applies the change to what it just read. A plan that is open in two tabs or on two devices therefore keeps the visits from both. Check the result of the save; when it fails, keep what the inspector entered and say that it was not saved.

## Form fields

Ratings: **1 = Inadequate · 2 = Needs Improvement · 3 = Good · 4 = Outstanding** (option set `SGCIMWrjdpI`). The `SI -` label prefix is omitted below. The Inspection Type question (`H3KCOzXt2GQ`, see section 3) is not in this table.

| Question | Data element ID | Input |
| --- | --- | --- |
| Computer lab availability | `Nvp4hIbXrzF` | Yes/no |
| Computer lab condition | `gzhjCMe7OyS` | Rating 1–4 |
| Electricity supply condition | `MH2eDd7qWxR` | Rating 1–4 |
| Handwashing facility available | `n9KwS4rY2HC` | Yes/no |
| Handwashing facility condition | `ie3bFiVatHT` | Rating 1–4 |
| Library availability | `Y6DQqwTdhiZ` | Yes/no |
| Library condition | `IAomDvMcUDr` | Rating 1–4 |
| Number of classrooms | `ya5SyA5hej4` | Number |
| Classrooms clean and secure | `XIgpDhDC4Ol` | Number |
| Playground availability | `XThfmg6f2oC` | Yes/no |
| Playground condition | `JzZfwXtdL6G` | Rating 1–4 |
| Toilets for learners and teachers | `I13NTyLrHBm` | Integer ≥ 0 |
| Anti-bullying policies and interventions availability | `nKaKsAC77ZF` | Yes/no |
| Electricity availability | `StSl5ec9ROz` | Yes/no |
| Clean water availability | `I5QJq5pVF4N` | Yes/no |
| Clean water availability condition | `SGbTS4E9ou3` | Rating 1–4 |
| Toilets for learners and teachers condition | `IVFiIObhvFO` | Rating 1–4 |

## In the app

Use `useDataQuery` to read and `useDataMutation` to submit. Resource names omit `/api/`: use `programs` or `tracker`.
