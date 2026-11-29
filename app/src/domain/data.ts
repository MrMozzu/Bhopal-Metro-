import stationsJson from '@/data/stations.json';
import timetableJson from '@/data/timetable.json';
import faresJson from '@/data/fares.json';
import coordinatesJson from '@/data/coordinates.json';
import noticesJson from '@/data/notices.json';
import {
  CoordinatesFile,
  FaresFile,
  NoticesFile,
  StationsFile,
  TimetableFile,
  type Line,
  type LineId,
  type Station,
} from './schemas';

// Parsed once at startup. A schema failure throws, which the root layout shows as a data error.
export const stationsFile = StationsFile.parse(stationsJson);
export const timetable = TimetableFile.parse(timetableJson);
export const fares = FaresFile.parse(faresJson);
export const coordinates = CoordinatesFile.parse(coordinatesJson);
export const notices = NoticesFile.parse(noticesJson);

export const stations: Station[] = stationsFile.stations;
export const lines: Line[] = stationsFile.lines;

const byId = new Map(stations.map((s) => [s.id, s]));

export function getStation(id: string): Station | undefined {
  return byId.get(id);
}

export function getLine(id: LineId): Line {
  const line = lines.find((l) => l.id === id);
  if (!line) throw new Error(`unknown line ${id}`);
  return line;
}

/** Stations of a line in official sequence. */
export function lineStations(id: LineId): Station[] {
  return stations
    .filter((s) => s.lines.some((m) => m.line === id))
    .sort((a, b) => a.lines.find((m) => m.line === id)!.sequence - b.lines.find((m) => m.line === id)!.sequence);
}

export function coordinateFor(stationId: string) {
  return coordinates.features.find((f) => f.properties.station_id === stationId);
}
