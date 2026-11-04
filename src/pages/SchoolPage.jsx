import React from "react";
import { Link, useNavigate } from "react-router";
import { Button, IconAdd16, NoticeBox } from "@dhis2/ui";
import {
  Page,
  Heading,
  BackLink,
  PreviewTable,
  MissingSchool,
} from "../components/InspectionLayout";
import { useSchoolPreview } from "../preview/PreviewContext";
import classes from "../App.module.css";

export function SchoolPage() {
  const { school } = useSchoolPreview();
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;
  return (
    <Page>
      <BackLink />
      <Heading
        title={school.name}
        subtitle={
          "Example district / " +
          school.name +
          (school.date
            ? " · Last inspected " + school.date
            : " · Never inspected")
        }
      >
        <Button
          primary
          icon={<IconAdd16 />}
          onClick={() => navigate(base + "/inspect")}
        >
          Start inspection
        </Button>
      </Heading>
      {school.date ? (
        <>
          <h2>Latest inspection</h2>
          <PreviewTable
            label="Latest inspection"
            columns={[
              { key: "date", label: "Date" },
              { key: "inspector", label: "Inspector", width: "190px" },
              { key: "type", label: "Type", width: "150px" },
              {
                key: "recommendations",
                label: "Recommendations",
                width: "170px",
              },
              {
                key: "action",
                label: "Action",
                width: "180px",
                align: "right",
              },
            ]}
            rows={[
              {
                id: "latest",
                date: (
                  <div className={classes.cellStack}>
                    <Link to={base + "/report"}>{school.date}</Link>
                    <span className={classes.muted}>{school.ago}</span>
                  </div>
                ),
                inspector: "Example inspector",
                type: school.type,
                recommendations: (
                  <div className={classes.cellStack}>
                    2 not started<span className={classes.muted}>1 done</span>
                  </div>
                ),
                action: (
                  <Button small onClick={() => navigate(base + "/report")}>
                    View report
                  </Button>
                ),
              },
            ]}
          />
          <p className={classes.muted}>Showing the latest inspection</p>
        </>
      ) : (
        <NoticeBox title="No previous inspections">
          This school has not been inspected yet. Start a routine inspection to
          record its first visit.
        </NoticeBox>
      )}
    </Page>
  );
}
