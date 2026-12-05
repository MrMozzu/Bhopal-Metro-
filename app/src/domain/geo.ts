import type { CoordinatesFile, Station } from './schemas';

/** Great-circle distance in metres. */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface NearestStation {
  stationId: string;
  /** Straight-line distance in metres to a PROVISIONAL (OSM) point. Not walking distance. */
  meters: number;
}

/**
 * Nearest station among `candidates` that have coordinates. Stations without
 * coordinates are skipped, never guessed.
 */
export function nearestStation(coords: CoordinatesFile, candidates: Pick<Station, 'id'>[], lat: number, lon: number): NearestStation | null {
  const ids = new Set(candidates.map((c) => c.id));
  let best: NearestStation | null = null;
  for (const f of coords.features) {
    if (!f.geometry || !ids.has(f.properties.station_id)) continue;
    const [flon, flat] = f.geometry.coordinates;
    const m = haversineM(lat, lon, flat, flon);
    if (!best || m < best.meters) best = { stationId: f.properties.station_id, meters: m };
  }
  return best;
}
