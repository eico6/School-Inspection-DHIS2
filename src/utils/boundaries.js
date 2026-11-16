// Turns DHIS2 district geometry (GeoJSON Polygon / MultiPolygon) into simple
// outlines for the map background.

// Drop points closer than this to the last kept point (degrees, about 150 m).
const TOLERANCE = 0.0015;

function simplifyRing(ring) {
  const kept = [];
  for (const point of ring) {
    const last = kept[kept.length - 1];
    if (
      !last ||
      Math.abs(point[0] - last[0]) + Math.abs(point[1] - last[1]) > TOLERANCE
    ) {
      kept.push(point);
    }
  }
  return kept.length >= 3 ? kept : [];
}

// Each polygon is a list of rings (outer ring first, then holes).
function polygonsOf(geometry) {
  if (geometry?.type === "Polygon") return [geometry.coordinates];
  if (geometry?.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

// Units with geometry -> [{ id, name, polygons, center: [lng, lat] }]
// center = middle of the biggest part, used for the label. Units without a
// polygon (for example a Point) are skipped.
export function buildOutlines(units = []) {
  const outlines = [];
  for (const unit of units) {
    const polygons = polygonsOf(unit.geometry)
      .map((polygon) => polygon.map(simplifyRing).filter((ring) => ring.length))
      .filter((polygon) => polygon.length);
    if (!polygons.length) continue;
    let center = null;
    let bestSize = -1;
    for (const polygon of polygons) {
      // plain loop: Math.max(...bigArray) overflows the stack on a country outline
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of polygon[0]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const size = (maxX - minX) * (maxY - minY);
      if (size > bestSize) {
        bestSize = size;
        center = [(minX + maxX) / 2, (minY + maxY) / 2];
      }
    }
    outlines.push({ id: unit.id, name: unit.displayName, polygons, center });
  }
  return outlines;
}

// District outlines from the bounds0, bounds1, ... results (see buildBoundariesQuery).
export function buildDistricts(areas, data) {
  const seen = new Set();
  const units = [];
  areas.forEach((area, index) => {
    for (const unit of data?.[`bounds${index}`]?.organisationUnits ?? []) {
      if (seen.has(unit.id)) continue;
      seen.add(unit.id);
      units.push(unit);
    }
  });
  return buildOutlines(units);
}
