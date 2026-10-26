import React from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router";
import classes from "./App.module.css";

import { Navigation } from "./components/Navigation";
import { PlannerPage } from "./pages/PlannerPage";
import { SchoolPage } from "./pages/SchoolPage";
import { InspectionPage } from "./pages/InspectionPage";
import { ReviewPage } from "./pages/ReviewPage";

// DHIS2 serves the app as static files, so routing must use the URL hash
// (#/schools/abc). A normal browser router would break on page refresh.
function MyApp() {
  return (
    <HashRouter>
      <div className={classes.container}>
        <div className={classes.left}>
          <Navigation />
        </div>
        <div className={classes.right}>
          <Routes>
            <Route path="/" element={<PlannerPage />} />
            <Route path="/schools/:schoolId" element={<SchoolPage />} />
            <Route
              path="/schools/:schoolId/inspect"
              element={<InspectionPage />}
            />
            <Route
              path="/schools/:schoolId/review"
              element={<ReviewPage />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </HashRouter>
  );
}

export default MyApp;
