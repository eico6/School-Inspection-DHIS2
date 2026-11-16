import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDataQuery } from "@dhis2/app-runtime";
import {
  Button,
  Checkbox,
  CircularLoader,
  InputField,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
} from "@dhis2/ui";
import { Page, Heading, Panel } from "../components/InspectionLayout";
import {
  DistrictFilter,
  PlannerTabs,
  PriorityTag,
  PrioritySummary,
  matchesFilters,
} from "../components/PriorityUi";
import { useSchools } from "../hooks/SchoolsProvider";
import { byPriority } from "../utils/priority";
import {
  PARENT_OUTLINES_QUERY,
  buildAreaOutlinesQuery,
  buildBoundariesQuery,
} from "../queries/schools";
import { buildDistricts, buildOutlines } from "../utils/boundaries";
import { usePlans } from "../hooks/PlansProvider";
import { displayDate } from "../preview/PreviewContext";
import { describeWhen, nextPlanBySchool } from "../utils/plans";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";
import styles from "./MapPage.module.css";

const MAX_LABELLED_DOTS = 25;
const MAX_UNLOCATED = 8;
const MAX_PARENT_OUTLINES = 20;
const shortName = (name) => (name.length > 30 ? name.slice(0, 29) + "…" : name);

// Soft fill colours so neighbouring areas and districts are easy to tell apart.
const TINTS = [
  "#e6f2ee",
  "#fbeedd",
  "#e8eefb",
  "#f6e8f1",
  "#eef5de",
  "#fdf3d6",
  "#e5f1f8",
  "#f1e9f9",
];

const WIDTH = 760;
const HEIGHT = 560;
const PADDING = 36;
const MAX_FOCUSABLE_DOTS = 60;

// Colour plus size, and the legend/panel always say the word.
const LOOK = {
  High: { fill: "#c0392b", r: 9 },
  Medium: { fill: "#b8730a", r: 7 },
  Low: { fill: "#2f7d6d", r: 5.5 },
  "No data": { fill: "#8a96a3", r: 6 },
};
// Draw High last so it ends up on top
const ORDER = ["No data", "Low", "Medium", "High"];

// Points (and district outlines) are placed from their coordinates only, so the
// map works offline. Longitude is shrunk by cos(latitude) so shapes are not
// stretched. The frame fits the schools that are shown.
const MIN_SPAN = 0.02; // degrees, so a single school does not zoom to infinity

function makeProjection(schools) {
  if (!schools.length) return null;
  const lats = schools.map((school) => school.lat);
  const lngs = schools.map((school) => school.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const shrink = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max((maxLng - minLng) * shrink, MIN_SPAN * shrink);
  const spanY = Math.max(maxLat - minLat, MIN_SPAN);
  const scale = Math.min(
    (WIDTH - 2 * PADDING) / spanX,
    (HEIGHT - 2 * PADDING) / spanY,
  );
  // centre the schools' own extent (not the minimum span) in the frame
  const offsetX = (WIDTH - (maxLng - minLng) * shrink * scale) / 2;
  const offsetY = (HEIGHT - (maxLat - minLat) * scale) / 2;
  return (lng, lat) => ({
    x: offsetX + (lng - minLng) * shrink * scale,
    y: offsetY + (maxLat - lat) * scale,
  });
}

// SVG path for one district: every ring of every part, closed.
function districtPath(district, place) {
  return district.polygons
    .flatMap((polygon) => polygon)
    .map(
      (ring) =>
        "M" +
        ring
          .map(([lng, lat]) => {
            const { x, y } = place(lng, lat);
            return x.toFixed(1) + " " + y.toFixed(1);
          })
          .join("L") +
        "Z",
    )
    .join("");
}

function Legend() {
  return (
    <ul className={styles.legend} aria-label="Legend">
      {["High", "Medium", "Low", "No data"].map((level) => (
        <li key={level}>
          <svg width="20" height="20" aria-hidden="true">
            <circle
              cx="10"
              cy="10"
              r={LOOK[level].r}
              fill={LOOK[level].fill}
              stroke="#fff"
              strokeWidth="1.5"
            />
          </svg>
          {level === "No data" ? "No data (never inspected)" : level}
        </li>
      ))}
      <li>
        <svg width="20" height="20" aria-hidden="true">
          <circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            stroke="#212934"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        </svg>
        Visit already planned
      </li>
    </ul>
  );
}

// Why a school is in its colour group (the rules live in utils/priority.js).
const MEANING = {
  High: "High: an important problem (handwashing, toilets or clean water), or no inspection for over 12 months.",
  "No data": "No data: this school has never been inspected, so its condition is unknown.",
  Medium: "Medium: no important problem, but 6–12 months since the last inspection, or a problem with anti-bullying, electricity, classrooms or the computer lab.",
  Low: "Low: inspected in the last 6 months, with no problem in the important or medium items.",
};

function SchoolPanel({ school, entry }) {
  const navigate = useNavigate();
  if (!school) {
    return (
      <p className={classes.muted}>
        Select a school on the map to see why it needs a visit.
      </p>
    );
  }
  const { priority } = school;
  return (
    <div className={styles.details}>
      <div>
        <h2 className={styles.schoolName}>{school.name}</h2>
        <span className={classes.muted}>{school.path}</span>
      </div>
      <div>
        <PriorityTag level={priority.level} />
        <p className={classes.muted + " " + styles.meaning}>
          {MEANING[priority.level]}
        </p>
      </div>
      <div>
        <h3 className={styles.small}>Why it is in this group</h3>
        {priority.reasons.length ? (
          <ul className={styles.reasons}>
            {priority.reasons.map((reason) => (
              <li key={reason.text}>
                {reason.text}
                <span className={classes.muted}> ({reason.tier})</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={classes.muted}>
            No problems found in the last inspection.
          </p>
        )}
      </div>
      <div>
        <h3 className={styles.small}>Previous inspection</h3>
        <p>
          {school.date
            ? `${school.date} · ${school.type ? school.type + " · " : ""}${
                school.ago
              }`
            : "Never inspected"}
        </p>
        {priority.findings?.length > 0 && (
          <dl className={styles.findings}>
            {priority.findings.map((item) => (
              <React.Fragment key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
        {school.date && (
          <Link to={"/schools/" + school.id + "/report"}>View full report</Link>
        )}
      </div>
      <div>
        <h3 className={styles.small}>Planned visit</h3>
        <p>
          {entry
            ? `${displayDate(entry.plan.date)}${
                entry.plan.time ? " · " + entry.plan.time : ""
              } (${describeWhen(entry.plan.date)})`
            : "Not planned"}
        </p>
      </div>
      <div className={classes.inline}>
        <Button
          primary
          small
          onClick={() => navigate("/plan/new?school=" + school.id)}
        >
          Plan visit
        </Button>
        <Button
          small
          onClick={() => navigate("/schools/" + school.id + "/inspect")}
        >
          Start inspection
        </Button>
      </div>
      <Link to={"/schools/" + school.id}>Open school page</Link>
    </div>
  );
}

export function MapPage() {
  const { schools, areas, loading, error, refetch } = useSchools();
  const { plans } = usePlans();
  const planned = nextPlanBySchool(plans);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("any");
  const [areaId, setAreaId] = useState("all");
  const [district, setDistrict] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const drag = useRef(null);
  const svg = useRef(null);

  const query = search.trim().toLowerCase();
  const matches = useMemo(
    () =>
      schools.filter((school) =>
        matchesFilters(school, { query, priority, areaId, district }),
      ),
    [schools, query, priority, areaId, district],
  );
  const located = useMemo(
    () => matches.filter((school) => school.lat !== null),
    [matches],
  );
  const missing = matches.length - located.length;
  // Schools without coordinates cannot be drawn, but their priority still matters.
  const unlocated = useMemo(
    () =>
      matches
        .filter((school) => school.lat === null)
        .sort(byPriority)
        .slice(0, MAX_UNLOCATED),
    [matches],
  );
  // Outlines are only a background: if they fail to load, the map still works
  // with the dots alone. Areas (e.g. Banjul, Kanifing) load at once; the
  // districts inside them only when the user asks, because they are many.
  const [showDistricts, setShowDistricts] = useState(false);
  const areaQuery = useMemo(() => buildAreaOutlinesQuery(areas), [areas]);
  const { data: areaData } = useDataQuery(areaQuery, { lazy: !areas.length });
  const rawAreas = useMemo(
    () => (areaData ? buildOutlines(areaData.areaOutlines?.organisationUnits) : []),
    [areaData],
  );
  // If the assigned units are schools (a single point, no shape), draw the
  // district(s) they belong to instead, so the map still shows the territory.
  const needParents = Boolean(areaData) && rawAreas.length === 0;
  const parentIds = useMemo(
    () =>
      needParents
        ? [...new Set(schools.map((school) => school.parentId).filter(Boolean))].slice(
            0,
            MAX_PARENT_OUTLINES,
          )
        : [],
    [needParents, schools],
  );
  const { data: parentData, refetch: loadParents } = useDataQuery(
    PARENT_OUTLINES_QUERY,
    { lazy: true },
  );
  useEffect(() => {
    if (parentIds.length) loadParents({ ids: parentIds.join(",") });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentIds.join(",")]);
  const rawParents = useMemo(
    () =>
      parentIds.length && parentData
        ? buildOutlines(parentData.areaOutlines?.organisationUnits)
        : [],
    [parentData, parentIds],
  );
  const baseOutlines = rawAreas.length ? rawAreas : rawParents;
  // The frame fits the dots, and also the district when it stands in for the area.
  const fitPoints = useMemo(
    () =>
      located.length
        ? [
            ...located,
            ...(rawAreas.length
              ? []
              : rawParents.flatMap((outline) =>
                  outline.bounds
                    ? [
                        { lat: outline.bounds[1], lng: outline.bounds[0] },
                        { lat: outline.bounds[3], lng: outline.bounds[2] },
                      ]
                    : [],
                )),
          ]
        : [],
    [located, rawAreas, rawParents],
  );
  const place = useMemo(() => makeProjection(fitPoints), [fitPoints]);
  const positions = useMemo(
    () =>
      new Map(
        place ? located.map((school) => [school.id, place(school.lng, school.lat)]) : [],
      ),
    [located, place],
  );
  const districtQuery = useMemo(() => buildBoundariesQuery(areas), [areas]);
  const { data: districtData, refetch: loadDistricts } = useDataQuery(
    districtQuery,
    { lazy: true },
  );
  useEffect(() => {
    if (showDistricts && areas.length) loadDistricts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDistricts, areas.length]);

  const toOutlines = (list, kind) =>
    place
      ? list.map((item, index) => ({
          id: kind + item.id,
          kind,
          name: item.name,
          tint: TINTS[index % TINTS.length],
          path: districtPath(item, place),
          label: item.corner
            ? place(item.corner[0], item.corner[1])
            : item.center
              ? place(item.center[0], item.center[1])
              : null,
        }))
      : [];
  const areaOutlines = useMemo(
    () => toOutlines(baseOutlines, "area"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseOutlines, place],
  );
  const districtOutlines = useMemo(
    () =>
      showDistricts && districtData
        ? toOutlines(buildDistricts(areas, districtData), "district")
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showDistricts, districtData, areas, place],
  );
  const outlines = [...areaOutlines, ...districtOutlines];
  const selected = schools.find((school) => school.id === selectedId);
  const keyboard = located.length <= MAX_FOCUSABLE_DOTS;
  // Names next to the dots: always when there are few, otherwise once zoomed in.
  const showLabels = located.length <= MAX_LABELLED_DOTS || view.zoom >= 3;

  const zoomBy = (factor) =>
    setView(({ zoom, x, y }) => {
      const next = Math.min(40, Math.max(1, zoom * factor));
      const ratio = next / zoom;
      // keep the centre of the map where it is
      return {
        zoom: next,
        x: WIDTH / 2 - (WIDTH / 2 - x) * ratio,
        y: HEIGHT / 2 - (HEIGHT / 2 - y) * ratio,
      };
    });
  const reset = () => setView({ zoom: 1, x: 0, y: 0 });

  // Do not capture the pointer on press: that would redirect the click away
  // from the dot. Capture only once the user is really dragging the map.
  const onPointerDown = (event) => {
    drag.current = { px: event.clientX, py: event.clientY, moved: false };
  };
  const onPointerMove = (event) => {
    const start = drag.current;
    if (!start) return;
    const box = svg.current.getBoundingClientRect();
    const dx = event.clientX - start.px;
    const dy = event.clientY - start.py;
    if (!start.moved && Math.hypot(dx, dy) > 10) {
      start.moved = true;
      svg.current.setPointerCapture?.(event.pointerId);
    }
    if (!start.moved) return;
    start.px = event.clientX;
    start.py = event.clientY;
    setView((current) => ({
      ...current,
      x: current.x + (dx * WIDTH) / box.width,
      y: current.y + (dy * HEIGHT) / box.height,
    }));
  };
  const onPointerUp = () => {
    // keep "moved" until the click event after the drag has been ignored
    setTimeout(() => (drag.current = null), 0);
  };
  const choose = (id) => {
    if (drag.current?.moved) return;
    setSelectedId(id);
  };

  let subtitle = "Loading schools…";
  if (!loading && !error) {
    subtitle =
      areas.map((area) => area.displayName).join(", ") +
      " · " +
      schools.length +
      " schools";
  } else if (error) {
    subtitle = "Schools could not be loaded";
  }

  return (
    <Page>
      <Heading title="Assigned schools" subtitle={subtitle} />
      <PlannerTabs />
      {!loading && !error && <PrioritySummary schools={schools} />}
      <Panel>
        <div className={styles.filters}>
          <InputField
            label="Search schools"
            name="search-map-schools"
            value={search}
            onChange={({ value }) => setSearch(value)}
            placeholder="School name or code"
            prefixIcon={<img src={searchIcon} alt="" />}
          />
          <SingleSelectField
            label="Priority"
            selected={priority}
            onChange={({ selected: value }) => setPriority(value)}
          >
            <SingleSelectOption value="any" label="Any" />
            <SingleSelectOption value="High" label="High" />
            <SingleSelectOption value="Medium" label="Medium" />
            <SingleSelectOption value="Low" label="Low" />
            <SingleSelectOption value="No data" label="No data (never inspected)" />
          </SingleSelectField>
          {areas.length > 1 && (
            <SingleSelectField
              label="Area"
              selected={areaId}
              onChange={({ selected: value }) => {
                setAreaId(value);
                setDistrict("all");
                reset();
              }}
            >
              <SingleSelectOption
                value="all"
                label={`All areas (${schools.length})`}
              />
              {areas.map((area) => (
                <SingleSelectOption
                  key={area.id}
                  value={area.id}
                  label={`${area.displayName} (${
                    schools.filter((school) => school.areaId === area.id).length
                  })`}
                />
              ))}
            </SingleSelectField>
          )}
          <DistrictFilter
            schools={schools.filter(
              (school) => areaId === "all" || school.areaId === areaId,
            )}
            value={district}
            onChange={(value) => {
              setDistrict(value);
              reset();
            }}
          />
        </div>
      </Panel>
      {loading && <CircularLoader />}
      {error && (
        <NoticeBox error title="Could not load your schools">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {!loading && !error && !located.length && (
        <NoticeBox title="No schools to show on the map">
          {matches.length
            ? "None of these schools has a location in DHIS2. You can still find them in the School list."
            : "No schools match these filters."}
        </NoticeBox>
      )}
      {!loading && !error && located.length > 0 && (
        <div className={styles.layout}>
          <Panel>
            <div className={styles.toolbar}>
              <div className={classes.inline}>
                <Button small onClick={() => zoomBy(1.6)} aria-label="Zoom in">
                  +
                </Button>
                <Button small onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out">
                  −
                </Button>
                <Button small onClick={reset}>
                  Reset view
                </Button>
              </div>
              <div className={classes.inline}>
                <Checkbox
                  label="Show districts"
                  checked={showDistricts}
                  onChange={({ checked }) => setShowDistricts(checked)}
                />
                <span className={classes.muted}>
                  {located.length} schools on the map
                </span>
              </div>
            </div>
            <svg
              ref={svg}
              className={styles.map}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              role="group"
              aria-label="Map of schools by priority"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(event) => {
                if (event.target === svg.current && !drag.current?.moved) {
                  setSelectedId(null);
                }
              }}
            >
              <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
                <g aria-hidden="true">
                  {areaOutlines.map((outline) => (
                    <path
                      key={outline.id}
                      d={outline.path}
                      className={styles.area}
                      style={showDistricts ? undefined : { fill: outline.tint }}
                    />
                  ))}
                  {districtOutlines.map((outline) => (
                    <path
                      key={outline.id}
                      d={outline.path}
                      className={styles.district}
                      style={{ fill: outline.tint }}
                    />
                  ))}
                  {outlines.map(
                    (outline) =>
                      outline.label && (
                        <text
                          key={outline.id}
                          x={outline.label.x + 8 / view.zoom}
                          y={outline.label.y + 16 / view.zoom}
                          fontSize={(outline.kind === "area" ? 13 : 11) / view.zoom}
                          textAnchor="start"
                          className={
                            outline.kind === "area" ? styles.areaName : styles.districtName
                          }
                        >
                          {outline.name}
                        </text>
                      ),
                  )}
                </g>
                {ORDER.flatMap((level) =>
                  located
                    .filter((school) => school.priority.level === level)
                    .map((school) => {
                      const spot = positions.get(school.id);
                      const look = LOOK[level];
                      const isSelected = school.id === selectedId;
                      const isPlanned = planned.get(school.id)?.state === "upcoming";
                      return (
                        <g
                          key={school.id}
                          role="button"
                          tabIndex={keyboard ? 0 : -1}
                          aria-label={`${school.name}, ${level === "No data" ? "never inspected" : level + " priority"}${
                            isPlanned ? ", visit planned" : ""
                          }`}
                          aria-pressed={isSelected}
                          className={styles.dot}
                          onPointerUp={() => choose(school.id)}
                          onClick={() => choose(school.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedId(school.id);
                            }
                          }}
                        >
                          <title>{`${school.name} · ${level}`}</title>
                          {showLabels && (
                            <text
                              x={spot.x + (look.r + 6) / view.zoom}
                              y={spot.y + 4 / view.zoom}
                              fontSize={12 / view.zoom}
                              className={styles.dotLabel}
                            >
                              {shortName(school.name)}
                              {isPlanned ? " · planned" : ""}
                            </text>
                          )}
                          {isPlanned && (
                            <circle
                              cx={spot.x}
                              cy={spot.y}
                              r={(look.r + 4) / view.zoom}
                              fill="none"
                              stroke="#212934"
                              strokeWidth={1.5 / view.zoom}
                              strokeDasharray={`${3 / view.zoom} ${2 / view.zoom}`}
                            />
                          )}
                          <circle
                            cx={spot.x}
                            cy={spot.y}
                            r={(isSelected ? look.r + 2 : look.r) / view.zoom}
                            fill={look.fill}
                            stroke={isSelected ? "#212934" : "#fff"}
                            strokeWidth={(isSelected ? 3 : 1.5) / view.zoom}
                          />
                        </g>
                      );
                    }),
                )}
              </g>
            </svg>
            <Legend />
            <p className={classes.muted}>
              Schools are placed by their coordinates. There is no base map, so
              this works without internet.
              {outlines.length > 0 &&
                (showDistricts
                  ? " Coloured shapes are the districts, the dark outline is your area."
                  : " The coloured shape is your area.")} Drag to move, use + and − to zoom.
              {!keyboard &&
                " Too many schools to tab through: narrow the filters, or use the School list."}
              {missing > 0 &&
                ` ${missing} schools have no location and are only in the School list.`}
            </p>
            {unlocated.length > 0 && (
              <div>
                <h3 className={styles.small}>Not on the map (no location)</h3>
                <ul className={styles.unlocated}>
                  {unlocated.map((school) => (
                    <li key={school.id}>
                      <button
                        type="button"
                        className={styles.linkButton}
                        onClick={() => setSelectedId(school.id)}
                      >
                        {school.name}
                      </button>
                      <PriorityTag level={school.priority.level} />
                    </li>
                  ))}
                </ul>
                {missing > unlocated.length && (
                  <p className={classes.muted}>
                    and {missing - unlocated.length} more, see the School list.
                  </p>
                )}
              </div>
            )}
          </Panel>
          <Panel title="School">
            <SingleSelectField
              label="Find a school"
              filterable
              noMatchText="No school found"
              placeholder="Type a school name"
              selected={located.some((school) => school.id === selectedId) ? selectedId : ""}
              onChange={({ selected: id }) => setSelectedId(id)}
            >
              {[...located]
                .sort((a, b) => byPriority(a, b))
                .slice(0, 300)
                .map((school) => (
                  <SingleSelectOption
                    key={school.id}
                    value={school.id}
                    label={`${school.name} (${school.priority.level})`}
                  />
                ))}
            </SingleSelectField>
            <SchoolPanel school={selected} entry={planned.get(selectedId)} />
          </Panel>
        </div>
      )}
    </Page>
  );
}
