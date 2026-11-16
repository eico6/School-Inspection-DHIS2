import React, { useEffect } from "react";
import { CssVariables } from "@dhis2/ui";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { Navigation } from "./components/Navigation";
import { PreviewProvider } from "./preview/PreviewContext";
import { OfflineProvider } from "./offline/OfflineProvider";
import { InspectionFormProvider } from "./hooks/InspectionFormProvider";
import { SchoolsProvider } from "./hooks/SchoolsProvider";
import { PlansProvider } from "./hooks/PlansProvider";
import { InspectionPlanPage } from "./pages/InspectionPlanPage";
import { PlanVisitPage } from "./pages/PlanVisitPage";
import { PlannerPage } from "./pages/PlannerPage";
import { SchoolPage } from "./pages/SchoolPage";
import { StartInspectionPage } from "./pages/StartInspectionPage";
import { InspectionPage } from "./pages/InspectionPage";
import {
  PreviousRecommendationsPage,
  RecommendationsPage,
} from "./pages/RecommendationsPage";
import { ReviewPage, ReportPage, ConfirmationPage } from "./pages/ReviewPage";
import classes from "./App.module.css";

function RouteFocus() {
  const { pathname } = useLocation();
  useEffect(() => {
    const heading = document.querySelector("main h1");
    heading?.focus({ preventScroll: true });
    document.querySelector(".app-shell-app")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function MyApp() {
  return (
    <HashRouter>
      <OfflineProvider>
        <InspectionFormProvider>
          <SchoolsProvider>
            <PlansProvider>
              <PreviewProvider>
                <CssVariables colors spacers theme />
                <div className={classes.app}>
                  <a
                    className={classes.skipLink}
                    href="#main-content"
                    onClick={(event) => {
                      event.preventDefault();
                      document.getElementById("main-content")?.focus();
                    }}
                  >
                    Skip to content
                  </a>
                  <Navigation />
                  <RouteFocus />
                  <Routes>
                    <Route path="/" element={<PlannerPage />} />
                    <Route path="/plan" element={<InspectionPlanPage />} />
                    <Route path="/plan/new" element={<PlanVisitPage />} />
                    <Route path="/inspect" element={<StartInspectionPage />} />
                    <Route path="/schools/:schoolId" element={<SchoolPage />} />
                    <Route
                      path="/schools/:schoolId/inspect"
                      element={<StartInspectionPage />}
                    />
                    <Route
                      path="/schools/:schoolId/inspect/previous"
                      element={<PreviousRecommendationsPage />}
                    />
                    <Route
                      path="/schools/:schoolId/inspect/form"
                      element={<InspectionPage />}
                    />
                    <Route
                      path="/schools/:schoolId/inspect/recommendations"
                      element={<RecommendationsPage />}
                    />
                    <Route
                      path="/schools/:schoolId/review"
                      element={<ReviewPage />}
                    />
                    <Route
                      path="/schools/:schoolId/report"
                      element={<ReportPage />}
                    />
                    <Route
                      path="/schools/:schoolId/confirmation-preview"
                      element={<ConfirmationPage />}
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </div>
              </PreviewProvider>
            </PlansProvider>
          </SchoolsProvider>
        </InspectionFormProvider>
      </OfflineProvider>
    </HashRouter>
  );
}
