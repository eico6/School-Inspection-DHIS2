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

All requests use `https://research.im.dhis2.org/in5320g12` and require login. `fields` selects what the response includes.

API reads and metadata were verified on **4 November 2026**, against **DHIS2 2.42.7.1**. The current Inspection Type ID and option codes follow the app configuration in `src/utils/form.js`. The current field metadata has not been independently verified against DHIS2. Creation (including the new type answer) and note-update requests below still need write testing; read access and reported permissions alone do not prove an import will succeed.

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
- `compulsory`: whether an answer is required. The original 17 questions were optional in the verified metadata. The app records the chosen Inspection Type along with the answers.
- `optionSet`: allowed choices. Display the label and save the code: **Good → `"3"`**. All rating questions share this scale.

### Question order and validation

The stage has one API section, **Inspection form**. Request `programStages[programStageSections[id,displayName,sortOrder,dataElements[id]]]` along with the question metadata to get its ordered question IDs. Match these IDs to `programStageDataElements`; do not assume their returned array is in presentation order. Individual field `sortOrder` values have gaps and a duplicate. The API does not define the prototype's separate sections. Section membership/order for the newly added Inspection Type field has not been re-verified. The app should bind its existing setup selection to that field without displaying it twice.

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
| Option set | `nuXzgK5uk2o` — Inspection Type |
| Routine option | `ROUTINE_INSPECTION` — Routine inspection |
| Follow-up option | `FOLLOWUP_INSPECTION` — Follow up |

Save the inspector's setup selection as one item in the event's `dataValues`:

```json
{ "dataElement": "hf7hPfFGfch", "value": "ROUTINE_INSPECTION" }
```

Use `FOLLOWUP_INSPECTION` for a follow-up. Send the option code, not its display label or option-set ID. `ROUTINE` is not a valid code for this field. The six-month suggestion does not replace the inspector's choice, and event status such as `COMPLETED` is unrelated to inspection type.

History reads must request `dataValues[dataElement,value]` and locate this data element to display the recorded type. Do not infer a missing value from the inspection date. Earlier inspections may have no type answer; legacy note fallback/migration remains a product decision to agree before implementation.

The data element must be assigned to the School Inspection stage for DHIS2 to accept it on import. Treat a missing type answer as an unknown recorded type. The earlier `[INSPECTION type=ROUTINE]` / `[INSPECTION type=FOLLOW_UP]` note convention is superseded for new submissions.

### Recommendations stored in notes

Recommendations use this prefix:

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
        { "dataElement": "hf7hPfFGfch", "value": "ROUTINE_INSPECTION" },
        { "dataElement": "ya5SyA5hej4", "value": "20" },
        { "dataElement": "Nvp4hIbXrzF", "value": "true" },
        { "dataElement": "gzhjCMe7OyS", "value": "4" }
      ],
      "notes": [
        { "value": "[REC id=abc123 status=NOT_STARTED] Repair the library roof." }
      ]
    }
  ]
}
```

Replace `orgUnit`, `occurredAt` and `dataValues` with the selected school, inspection date and entered answers. Send values as strings, including numbers and booleans.

Include the chosen inspection type in `dataValues` and any new recommendations in `notes`. `buildEvent()` in `src/utils/inspection.js` builds the event and `SUBMIT_INSPECTION` in `src/queries/inspection.js` sends it. DHIS2 generates each note's ID, timestamp and author. The recommendation ID in the prefix is generated by our app and is independent of the note ID.

`async=false` returns the import report in the same request. Check the report before showing success. Keep the draft if saving fails.

## 5. Update a recommendation's status

Append a new note to the **original inspection**, even when the recommendation is completed during a follow-up visit. Keep its recommendation ID and text, changing only the status. This gives the app an updated recommendation while retaining the original note in DHIS2.

1. Load the original event and preserve its scalar fields, including its UID, school, program, stage, occurrence date, and completion status. Do not replace them with the current follow-up's values.
2. Send it to `POST /api/tracker?async=false&importStrategy=UPDATE`, with the new status note in `notes`. Unchanged collection items, including existing answers and notes, can be omitted; do not resend old notes as new comments. See the [Tracker update contract](https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-242/tracker.html#update).
3. Check the import report, then reload notes to derive the displayed recommendation status. Preserve the pending change and show the error if the update fails.

The program has expiry settings (`expiryDays: 15`, `completeEventsExpiryDays: 0`). The current account reports program/stage data write access and has `ALL` and `F_EDIT_EXPIRED` authorities, so it is suitable for testing older-event updates. Do not assume every inspector account has those privileges. Handle rejected updates without showing the recommendation as successfully saved. This path has not yet been write-tested.

## Form fields

Ratings: **1 = Inadequate · 2 = Needs Improvement · 3 = Good · 4 = Outstanding**. The `SI -` label prefix is omitted below.

| Question | Data element ID | Input |
| --- | --- | --- |
| Inspection Type | `hf7hPfFGfch` | Text option: `ROUTINE_INSPECTION` or `FOLLOWUP_INSPECTION` |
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
| Inspection type | `hf7hPfFGfch` | `ROUTINE_INSPECTION` or `FOLLOWUP_INSPECTION` |
| Anti-bullying policies and interventions availability | `nKaKsAC77ZF` | Yes/no |
| Electricity availability | `StSl5ec9ROz` | Yes/no |
| Clean water availability | `I5QJq5pVF4N` | Yes/no |
| Clean water availability condition | `SGbTS4E9ou3` | Rating 1–4 |
| Toilets for learners and teachers condition | `IVFiIObhvFO` | Rating 1–4 |

## In the app

Use `useDataQuery` to read and `useDataMutation` to submit. Resource names omit `/api/`: use `programs` or `tracker`.
