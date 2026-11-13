// Where a school is. DHIS2 has the district and region of every school, and a
// map position (GPS point) for some of them. There are no street addresses.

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

// Opens the position on OpenStreetMap. A link, not an API call: it only works
// with an internet connection, so the coordinates are always shown as text too.
export const mapUrl = ({ lat, lng }) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
