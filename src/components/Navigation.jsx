import React from "react";
import { Menu, MenuItem } from "@dhis2/ui";
import { useLocation, useNavigate } from "react-router";

export function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Menu>
      <MenuItem
        label="Schools"
        active={location.pathname === "/" || location.pathname.startsWith("/schools")}
        onClick={() => navigate("/")}
      />
    </Menu>
  );
}
