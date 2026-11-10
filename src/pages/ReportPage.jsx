import React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Button, CircularLoader, NoticeBox } from "@dhis2/ui";
import {
  Page,
  Panel,
  Heading,
  BackLink,
  Actions,
  BackButton,
  TypeTag,
  MissingSchool,
} from "../components/InspectionLayout";
import {
  InspectionDetails,
  InspectionSummary,
} from "../components/InspectionDetails";
import { useSchools } from "../hooks/SchoolsProvider";
import { useSchoolHistory } from "../hooks/useSchoolHistory";

export function ReportPage() {
  const { schoolId } = useParams();
  const { schools, form } = useSchools();
  const school = schools.find((item) => item.id === schoolId);
  if (!school) return <MissingSchool />;
  return <Report key={school.id} school={school} form={form} />;
}

// What was recorded at one inspection of a school. ?event=<id> picks the
// inspection; without it the latest one is shown.
function Report({ school, form }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { entries, loading, error, refetch } = useSchoolHistory(school.id);

  const base = "/schools/" + school.id;
  const eventId = params.get("event");
  const entry = eventId
    ? entries.find((item) => item.id === eventId)
    : entries[0];

  return (
    <Page>
      <BackLink to={base}>{school.name}</BackLink>
      <Heading
        title="Inspection report"
        subtitle={[school.name, entry?.date].filter(Boolean).join(" · ")}
      >
        {entry?.type && <TypeTag type={entry.type} />}
      </Heading>
      {loading && <CircularLoader />}
      {error && (
        <NoticeBox error title="Could not load the inspection">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {!loading && !error && !entry && (
        <NoticeBox title="No report available">
          {entries.length
            ? "This inspection was not found. It may have been deleted. Open the school to see all its inspections."
            : "This school has not been inspected yet."}
        </NoticeBox>
      )}
      {!loading && !error && entry && (
        <>
          <Panel>
            <InspectionSummary entry={entry} />
          </Panel>
          <Panel title="Answers">
            <InspectionDetails entry={entry} form={form} />
          </Panel>
        </>
      )}
      <Actions
        back={
          <BackButton onClick={() => navigate(base)}>
            Back to {school.name}
          </BackButton>
        }
      >
        <Button primary onClick={() => navigate(base + "/inspect")}>
          Start inspection
        </Button>
      </Actions>
    </Page>
  );
}
