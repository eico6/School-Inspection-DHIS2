import React, { useRef } from "react";
import { NavLink } from "react-router";
import { IconCross24 } from "@dhis2/ui";
import { usePreview } from "../preview/PreviewContext";
import menuIcon from "../assets/inspection/menu.svg";
import classes from "../App.module.css";

export function Navigation() {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const { currentSchoolId } = usePreview();
  const close = () => dialog.current.close();
  return (
    <>
      <div className={classes.previewBar}>
        <button
          ref={trigger}
          className={classes.menuButton}
          onClick={() => dialog.current.showModal()}
          aria-label="Open navigation"
        >
          <img src={menuIcon} alt="" />
          <span>Menu</span>
        </button>
        <span className={classes.developerNote}>
          Layout preview · Example data · Nothing is saved to DHIS2
        </span>
      </div>
      <dialog
        className={classes.drawer}
        ref={dialog}
        onClose={() => trigger.current?.focus()}
        aria-label="Main navigation"
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        <div className={classes.drawerContent}>
          <div className={classes.panelHeading}>
            <h2>Inspections</h2>
            <button
              className={classes.menuButton}
              onClick={close}
              aria-label="Close navigation"
            >
              <IconCross24 />
            </button>
          </div>
          <nav>
            <NavLink to="/" end onClick={close}>
              Assigned schools
            </NavLink>
            <NavLink to="/map" onClick={close}>
              Map
            </NavLink>
            <NavLink to="/plan" onClick={close}>
              Inspection plan
            </NavLink>
            <NavLink to="/inspect" onClick={close}>
              New inspection
            </NavLink>
            {currentSchoolId && (
              <NavLink
                to={"/schools/" + currentSchoolId + "/inspect/form"}
                onClick={close}
              >
                Current inspection{" "}
                <span className={classes.developerNote}>Preview</span>
              </NavLink>
            )}
          </nav>
          <p className={classes.drawerNote + " " + classes.developerNote}>
            This is a layout preview. Refreshing clears your example entries.
          </p>
        </div>
      </dialog>
    </>
  );
}
