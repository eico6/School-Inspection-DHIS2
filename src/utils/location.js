
export function coordinatesOf(geometry) {
  if (geometry?.type !== "Point") return null;
  const [lng, lat] = geometry.coordinates ?? [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export const formatCoordinates = ({ lat, lng }) =>
  `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

