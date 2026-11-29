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
