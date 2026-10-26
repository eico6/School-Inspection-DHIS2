import React from "react";
import { Button, ButtonStrip } from "@dhis2/ui";
import { useNavigate, useParams } from "react-router";

export function InspectionPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Inspection</h1>
      <p>Inspection form: (coming soon)</p>
      <ButtonStrip>
        <Button primary onClick={() => navigate(`/schools/${schoolId}/review`)}>
          Review
        </Button>
        <Button onClick={() => navigate(`/schools/${schoolId}`)}>Back</Button>
      </ButtonStrip>
    </div>
  );
}
