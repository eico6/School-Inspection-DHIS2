# School inspection API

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

All requests use `https://research.im.dhis2.org/in5320g12` and require login. `fields` selects what the response includes.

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
- `compulsory`: whether an answer is required. All 17 questions have this set to `false`.
- `optionSet`: allowed choices. Display the label and save the code: **Good → `"3"`**. All rating questions share this scale.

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

`notes` contains comments on the inspection. Each entry is a separate note; the two `"test"` entries have different IDs, so they are two saved comments.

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
        { "value": "Two classrooms need roof repairs. Follow up next visit." }
      ]
    }
  ]
}
```

Replace `orgUnit`, `occurredAt` and `dataValues` with the selected school, inspection date and entered answers. Send values as strings, including numbers and booleans.

To add a note, include `notes: [{ "value": "Your comment" }]` alongside `dataValues`. DHIS2 generates the note ID, timestamp and author. Omit `notes` when there is no comment.

`async=false` returns the import report in the same request. Check the report before showing success. Keep the draft if saving fails.

## Form fields

Ratings: **1 = Inadequate · 2 = Needs Improvement · 3 = Good · 4 = Outstanding**. The `SI -` label prefix is omitted below.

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
