import React, { useMemo, useState } from "react";
import { explainProblem } from "../utils/plans";
import { useNavigate, useSearchParams } from "react-router";
import {
  Button,
  CircularLoader,
  IconArchive24,
  IconDashboardWindow24,
  IconDimensionOrgUnit16,
  IconFlag24,
  IconUserGroup24,
  NoticeBox,
  Tab,
  TabBar,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  BackLink,
  Actions,
  BackButton,
  TypeTag,
  MissingSchool,
} from "../components/InspectionLayout";
import {
  AssessmentGrid,
  FindingsToolbar,
  RecommendationsPanel,
  SummaryCards,
} from "../components/ReportCards";
import { useSchoolPreview } from "../preview/PreviewContext";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useSchoolCensus } from "../hooks/useSchoolCensus";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import { buildAssessment } from "../utils/assessment";
import classes from "../App.module.css";

const SECTION_ICONS = {
  administration: <IconUserGroup24 />,
  infrastructure: <IconDimensionOrgUnit16 />,
  resources: <IconArchive24 />,
};

const iconFor = (label) => SECTION_ICONS[label.toLowerCase()];

export function ReportPage() {
  const { school } = useSchoolPreview();
  if (!school) return <MissingSchool />;
  return <SchoolReport key={school.id} school={school} />;
}

function SchoolReport({ school }) {
  const { entries, loading, error, refetch } = useSchoolHistory(school.id);
  const { census } = useSchoolCensus(school.id);
  const { form, loading: formLoading, error: formError } = useInspectionForm();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");

  // The inspection chosen in the school log (?event=), or the latest; the
  // one before it (entries are newest first) is what it is compared with.
  const entry =
    entries.find((item) => item.id === params.get("event")) ?? entries[0];
  const previous = entry ? entries[entries.indexOf(entry) + 1] : undefined;
  const recommendations = entry?.recommendations ?? [];

  const assessment = useMemo(
    () => buildAssessment(form, entry, previous, census),
    [form, entry, previous, census],
  );

  const base = "/schools/" + school.id;

  const sectionTab = assessment.sections.find((item) => item.id === tab);
  const cards = (
    sectionTab ? [sectionTab] : assessment.sections
  ).flatMap((item) => item.cards);
  const title = sectionTab ? sectionTab.label + " findings" : "Inspection findings";
  const tabLabel =
    tab === "recommendations"
      ? "Recommendations"
      : sectionTab
        ? sectionTab.label
        : "Overview";

  let body;
  if (loading || formLoading) {
    body = <CircularLoader aria-label="Loading" />;
  } else if (error) {
    body = (
      <NoticeBox error title="Could not load previous inspections">
        {explainProblem(error)}
        <div>
          <Button small onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </NoticeBox>
    );
  } else if (!entry) {
    body = (
      <NoticeBox title="No report available">
        This school has no previous inspection.
      </NoticeBox>
    );
  } else if (!form) {
    body = (
      <NoticeBox error title="Could not load the inspection form">
        {explainProblem(formError)}
      </NoticeBox>
    );
  } else {
    body = (
      <>
        <SummaryCards
          assessment={assessment}
          hasPrevious={Boolean(previous)}
          recommendations={recommendations}
        />
        <TabBar scrollable>
          <Tab
            selected={tab === "overview"}
            icon={<IconDashboardWindow24 />}
            onClick={() => setTab("overview")}
          >
            Overview
          </Tab>
          {assessment.sections.map((item) => (
            <Tab
              key={item.id}
              selected={tab === item.id}
              icon={iconFor(item.label)}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Tab>
          ))}
          <Tab
            selected={tab === "recommendations"}
            icon={<IconFlag24 />}
            onClick={() => setTab("recommendations")}
          >
            Recommendations
          </Tab>
        </TabBar>
        <div role="tabpanel" aria-label={tabLabel}>
        {tab === "recommendations" ? (
          <RecommendationsPanel recommendations={recommendations} full />
        ) : (
          <>
            <FindingsToolbar
              title={title}
              previous={previous}
              recordYears={assessment.recordYears}
            />
            <AssessmentGrid
              cards={cards}
              recordYears={assessment.recordYears}
            />
            {tab === "overview" && (
              <RecommendationsPanel
                recommendations={recommendations}
                onOpen={() => setTab("recommendations")}
              />
            )}
          </>
        )}
        </div>
      </>
    );
  }

  return (
    <Page>
      <BackLink to={base}>{school.name}</BackLink>
      <Heading
        title="Inspection report"
        subtitle={
          school.name +
          (entry
            ? " · " + entry.date + (entry.inspector ? " · " + entry.inspector : "")
            : loading || formLoading || error ? "" : " · No previous inspection")
        }
      >
        {entry?.type && <TypeTag type={entry.type} />}
      </Heading>
      {body}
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
