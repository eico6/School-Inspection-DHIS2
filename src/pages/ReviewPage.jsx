import React from "react";
import { Button, ButtonStrip } from "@dhis2/ui";
import { useNavigate, useParams } from "react-router";

export function ReviewPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();

  return (
    <div>
      <h1>Review inspection</h1>
      <p>Compare with previous inspection and submit: (coming soon)</p>
      <ButtonStrip>
        <Button primary disabled>
          Submit
        </Button>
        <Button onClick={() => navigate(`/schools/${schoolId}/inspect`)}>
          Back to inspection
        </Button>
      </ButtonStrip>
    </div>
  );
}
