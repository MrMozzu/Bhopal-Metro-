import { coordinates, stations, timetable } from '../data';
import { haversineM, nearestStation } from '../geo';
import { scheduledTrainPositions } from '../schedule';

const at = (h: number, m: number, s = 0) => new Date(2026, 10, 30, h, m, s); // a Monday

describe('scheduledTrainPositions', () => {
  test('nothing before the first or after the last scheduled trip', () => {
    expect(scheduledTrainPositions(timetable, 'weekday', at(6, 0))).toEqual([]);
    expect(scheduledTrainPositions(timetable, 'weekday', at(23, 30))).toEqual([]);
  });

  test('trains in service hours sit on a real segment of their own trip', () => {
    const svc = timetable.services.find((s) => s.id === 'weekday')!;
    const first = svc.directions[0].trips[0].stops;
    const [h, m] = first[0].scheduled.split(':').map(Number);
    const pos = scheduledTrainPositions(timetable, 'weekday', at(h, m, 30));
    expect(pos.length).toBeGreaterThan(0);
    for (const p of pos) {
      expect(p.progress).toBeGreaterThanOrEqual(0);
      expect(p.progress).toBeLessThanOrEqual(1);
      expect(p.from).not.toBe(p.to);
    }
  });

  test('exactly at a scheduled stop time the train is at that station', () => {
    const trip = timetable.services[0].directions[0].trips[0];
    const stop = trip.stops[1];
    const [h, m, s] = stop.scheduled.split(':').map(Number);
    const pos = scheduledTrainPositions(timetable, timetable.services[0].id, at(h, m, s));
    expect(pos.some((p) => (p.from === stop.station && p.progress === 0) || (p.to === stop.station && p.progress === 1))).toBe(true);
  });
});

describe('nearestStation', () => {
  const open = stations.filter((s) => s.status === 'OPERATIONAL');

  test('standing on a station point returns that station at ~0 m', () => {
    const f = coordinates.features.find((x) => x.geometry)!;
    const [lon, lat] = f.geometry!.coordinates;
    const r = nearestStation(coordinates, open, lat, lon)!;
    expect(r.stationId).toBe(f.properties.station_id);
    expect(r.meters).toBeLessThan(1);
  });

  test('stations without coordinates are never returned', () => {
    const closed = stations.filter((s) => s.status !== 'OPERATIONAL');
    expect(nearestStation(coordinates, closed, 23.25, 77.41)).toBeNull();
  });

  test('haversine is sane (1 degree of latitude is about 111 km)', () => {
    expect(haversineM(23, 77, 24, 77) / 1000).toBeCloseTo(111.2, 0);
  });
});
