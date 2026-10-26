import React from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { Button, ButtonStrip, CircularLoader, NoticeBox } from "@dhis2/ui";
import { useNavigate, useParams } from "react-router";

const query = {
  school: {
    resource: "organisationUnits",
    id: ({ id }) => id,
    params: { fields: "id,displayName" },
  },
};

export function SchoolPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const { loading, error, data } = useDataQuery(query, {
    variables: { id: schoolId },
  });

  if (loading) return <CircularLoader small />;
  if (error) {
    return (
      <NoticeBox error title="Could not load school">
        {error.message}
      </NoticeBox>
    );
  }

  return (
    <div>
      <h1>{data.school.displayName}</h1>
      <p>Previous inspection: (coming soon)</p>
      <ButtonStrip>
        <Button primary onClick={() => navigate(`/schools/${schoolId}/inspect`)}>
          Start inspection
        </Button>
        <Button onClick={() => navigate("/")}>Back to schools</Button>
      </ButtonStrip>
    </div>
  );
}
