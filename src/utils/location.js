// Where a school is. DHIS2 has the district and region of every school, and a
// map position (GPS point) for some of them, shown as coordinates. There are no street addresses.

// Organisation unit geometry is GeoJSON: [longitude, latitude].
export function coordinatesOf(geometry) {
  if (geometry?.type !== "Point") return null;
  const [lng, lat] = geometry.coordinates ?? [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

// "13.4525, -16.5740" (latitude, longitude), about 10 metres precise.
export const formatCoordinates = ({ lat, lng }) =>
  `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

