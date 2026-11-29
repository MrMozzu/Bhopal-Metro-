/**
 * Journey planner. Pure TypeScript, no UI or data imports, so it can be unit tested
 * against any network.
 *
 * Search state is (station, line). Moving to an adjacent station on the same line costs
 * one stop. Changing line is only possible at a station whose transfer is verified.
 * Search is fewest stops first (unit weights), with fewer line changes as tie-break.
 */
import type { StationStatus } from './schemas';

export interface PlannerStation {
  id: string;
  status: StationStatus;
  lines: string[];
  /** True only when the physical transfer between this station's lines is verified operational. */
  transferVerified: boolean;
}

export interface PlannerLine {
  id: string;
  /** Station ids in official sequence. */
  stationIds: string[];
  /** Distance in km between stationIds[i] and stationIds[i + 1]; null if not verified. */
  segmentKm: (number | null)[];
}

export interface Network {
  stations: PlannerStation[];
  lines: PlannerLine[];
}

export interface Leg {
  line: string;
  stationIds: string[];
  /** Furthest operational station in the direction of travel (the train's terminus). */
  towards: string;
  stops: number;
  distanceKm: number | null;
}

export type PlanResult =
  | { kind: 'unknown_station'; stationId: string }
  | { kind: 'same_station'; stationId: string }
  | {
      kind: 'endpoint_not_operational';
      endpoints: { stationId: string; status: StationStatus }[];
      operationalStationIds: string[];
    }
  | { kind: 'no_route'; reason: 'interchange_not_verified'; viaStationIds: string[] }
  | { kind: 'no_route'; reason: 'not_connected' }
  | {
      kind: 'route';
      legs: Leg[];
      stationIds: string[];
      stopCount: number;
      interchangeStationIds: string[];
      distanceKm: number | null;
    };

type State = { station: string; line: string };
type Step = State & { prev: Step | null; stops: number; transfers: number; viaUnverified: string[] };

const key = (s: State) => `${s.station}|${s.line}`;

function search(net: Network, from: string, to: string, allowUnverifiedTransfers: boolean): Step | null {
  const stations = new Map(net.stations.map((s) => [s.id, s]));
  const isOp = (id: string) => stations.get(id)?.status === 'OPERATIONAL';
  const lines = new Map(net.lines.map((l) => [l.id, l]));

  const queue: Step[] = stations
    .get(from)!
    .lines.map((line) => ({ station: from, line, prev: null, stops: 0, transfers: 0, viaUnverified: [] }));
  const best = new Map<string, Step>();
  const better = (a: Step, b: Step | undefined) =>
    !b || a.stops < b.stops || (a.stops === b.stops && a.transfers < b.transfers);

  while (queue.length) {
    queue.sort((a, b) => a.stops - b.stops || a.transfers - b.transfers);
    const cur = queue.shift()!;
    if (!better(cur, best.get(key(cur))) && best.get(key(cur)) !== cur) continue;
    best.set(key(cur), cur);
    if (cur.station === to) return cur;

    const line = lines.get(cur.line)!;
    const idx = line.stationIds.indexOf(cur.station);
    for (const nIdx of [idx - 1, idx + 1]) {
      const next = line.stationIds[nIdx];
      if (!next || !isOp(next)) continue;
      const step: Step = { ...cur, station: next, prev: cur, stops: cur.stops + 1 };
      if (better(step, best.get(key(step)))) {
        best.set(key(step), step);
        queue.push(step);
      }
    }

    const st = stations.get(cur.station)!;
    if (st.transferVerified || allowUnverifiedTransfers) {
      for (const other of st.lines) {
        if (other === cur.line) continue;
        const step: Step = {
          station: cur.station,
          line: other,
          prev: cur,
          stops: cur.stops,
          transfers: cur.transfers + 1,
          viaUnverified: st.transferVerified ? cur.viaUnverified : [...cur.viaUnverified, cur.station],
        };
        if (better(step, best.get(key(step)))) {
          best.set(key(step), step);
          queue.push(step);
        }
      }
    }
  }
  return null;
}

function operationalTerminus(net: Network, lineId: string, lastId: string, dir: 1 | -1): string {
  const ops = new Set(net.stations.filter((s) => s.status === 'OPERATIONAL').map((s) => s.id));
  const ids = net.lines.find((l) => l.id === lineId)!.stationIds;
  let i = ids.indexOf(lastId);
  while (ids[i + dir] && ops.has(ids[i + dir])) i += dir;
  return ids[i];
}

function toLegs(net: Network, end: Step): Leg[] {
  const path: Step[] = [];
  for (let s: Step | null = end; s; s = s.prev) path.unshift(s);

  const legs: Leg[] = [];
  for (const s of path) {
    const last = legs[legs.length - 1];
    if (last && last.line === s.line) {
      if (last.stationIds[last.stationIds.length - 1] !== s.station) last.stationIds.push(s.station);
    } else {
      legs.push({ line: s.line, stationIds: [s.station], towards: s.station, stops: 0, distanceKm: 0 });
    }
  }
  const real = legs.filter((l) => l.stationIds.length > 1);
  for (const leg of real) {
    const line = net.lines.find((l) => l.id === leg.line)!;
    const a = line.stationIds.indexOf(leg.stationIds[0]);
    const b = line.stationIds.indexOf(leg.stationIds[leg.stationIds.length - 1]);
    const dir = b > a ? 1 : -1;
    leg.stops = Math.abs(b - a);
    leg.towards = operationalTerminus(net, leg.line, leg.stationIds[leg.stationIds.length - 1], dir);
    let km: number | null = 0;
    for (let i = Math.min(a, b); i < Math.max(a, b); i++) {
      const seg = line.segmentKm[i];
      km = km === null || seg === null ? null : km + seg;
    }
    leg.distanceKm = km === null ? null : Math.round(km * 100) / 100;
  }
  return real;
}

export function planJourney(net: Network, from: string, to: string): PlanResult {
  const stations = new Map(net.stations.map((s) => [s.id, s]));
  for (const id of [from, to]) if (!stations.has(id)) return { kind: 'unknown_station', stationId: id };
  if (from === to) return { kind: 'same_station', stationId: from };

  const blocked = [from, to]
    .map((id) => stations.get(id)!)
    .filter((s) => s.status !== 'OPERATIONAL')
    .map((s) => ({ stationId: s.id, status: s.status }));
  if (blocked.length) {
    return {
      kind: 'endpoint_not_operational',
      endpoints: blocked,
      operationalStationIds: net.stations.filter((s) => s.status === 'OPERATIONAL').map((s) => s.id),
    };
  }

  const end = search(net, from, to, false);
  if (!end) {
    const loose = search(net, from, to, true);
    if (loose) return { kind: 'no_route', reason: 'interchange_not_verified', viaStationIds: loose.viaUnverified };
    return { kind: 'no_route', reason: 'not_connected' };
  }

  const legs = toLegs(net, end);
  const stationIds = legs.flatMap((l, i) => (i === 0 ? l.stationIds : l.stationIds.slice(1)));
  const distances = legs.map((l) => l.distanceKm);
  return {
    kind: 'route',
    legs,
    stationIds,
    stopCount: end.stops,
    interchangeStationIds: legs.slice(1).map((l) => l.stationIds[0]),
    distanceKm: distances.some((d) => d === null)
      ? null
      : Math.round(distances.reduce((a, d) => a! + d!, 0)! * 100) / 100,
  };
}
