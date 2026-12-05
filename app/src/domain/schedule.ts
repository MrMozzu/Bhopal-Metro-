import type { FaresFile, TimetableFile } from './schemas';

export type ServiceId = TimetableFile['services'][number]['id'];

/** Sundays use the Sunday/Holiday table. Public holidays are not in the data, so the UI notes that. */
export function serviceForDate(d: Date): ServiceId {
  return d.getDay() === 0 ? 'sunday_holiday' : 'weekday';
}

const toSec = (t: string) => {
  const [h, m, s] = t.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

export const formatTime = (t: string) => t.slice(0, 5);

export interface ScheduledTrip {
  departs: string;
  arrives: string;
  minutes: number;
}

/** Scheduled trips that call at `from` and later at `to`. */
export function tripsBetween(tt: TimetableFile, service: ServiceId, from: string, to: string): ScheduledTrip[] {
  const svc = tt.services.find((s) => s.id === service);
  if (!svc) return [];
  const out: ScheduledTrip[] = [];
  for (const dir of svc.directions) {
    for (const trip of dir.trips) {
      const a = trip.stops.findIndex((s) => s.station === from);
      const b = trip.stops.findIndex((s) => s.station === to);
      if (a < 0 || b < 0 || b <= a) continue;
      const dep = trip.stops[a].scheduled;
      const arr = trip.stops[b].scheduled;
      out.push({ departs: dep, arrives: arr, minutes: Math.round((toSec(arr) - toSec(dep)) / 60) });
    }
  }
  return out.sort((x, y) => toSec(x.departs) - toSec(y.departs));
}

export function nextTrips(trips: ScheduledTrip[], now: Date, count: number): ScheduledTrip[] {
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  return trips.filter((t) => toSec(t.departs) >= nowSec).slice(0, count);
}

/** The scheduled travel time between two stations, if every trip in the table agrees on it. */
export function scheduledMinutes(trips: ScheduledTrip[]): { min: number; max: number } | null {
  if (!trips.length) return null;
  const mins = trips.map((t) => t.minutes);
  return { min: Math.min(...mins), max: Math.max(...mins) };
}

export interface FareLookup {
  fareInr: number;
  asymmetric: boolean;
}

export function fareFor(f: FaresFile, from: string, to: string): FareLookup | null {
  const entry = f.matrix.find((e) => e.from === from && e.to === to);
  if (!entry) return null;
  const asymmetric = f.known_issues.some(
    (i) => (i.from === from && i.to === to) || (i.from === to && i.to === from),
  );
  return { fareInr: entry.fare_inr, asymmetric };
}

/* ---------- scheduled train positions ---------- */

export interface ScheduledTrainPosition {
  /** Stable id for this trip within the service day. */
  key: string;
  towards: string;
  /** Train is between `from` and `to` (or standing at `from` when progress is 0). */
  from: string;
  to: string;
  /** 0..1 along the segment, interpolated linearly between scheduled times. */
  progress: number;
}

/**
 * Where trains should be right now according to the published timetable.
 * This is NOT live tracking: it interpolates between scheduled stop times.
 */
export function scheduledTrainPositions(tt: TimetableFile, service: ServiceId, now: Date): ScheduledTrainPosition[] {
  const svc = tt.services.find((s) => s.id === service);
  if (!svc) return [];
  const t = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const out: ScheduledTrainPosition[] = [];
  svc.directions.forEach((dir, di) => {
    dir.trips.forEach((trip, ti) => {
      const stops = trip.stops;
      const first = toSec(stops[0].scheduled);
      const last = toSec(stops[stops.length - 1].scheduled);
      if (t < first || t > last) return;
      for (let i = 0; i < stops.length - 1; i++) {
        const a = toSec(stops[i].scheduled);
        const b = toSec(stops[i + 1].scheduled);
        if (t >= a && t <= b) {
          out.push({
            key: `${service}-${di}-${ti}`,
            towards: dir.towards,
            from: stops[i].station,
            to: stops[i + 1].station,
            progress: b === a ? 0 : (t - a) / (b - a),
          });
          return;
        }
      }
    });
  });
  return out;
}
