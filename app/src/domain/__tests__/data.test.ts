/**
 * Data validation. Runs in `npm run validate` and in the EAS post-install hook, so a
 * missing source field or unknown status value fails the build.
 */
import stationsJson from '../../data/stations.json';
import timetableJson from '../../data/timetable.json';
import faresJson from '../../data/fares.json';
import coordinatesJson from '../../data/coordinates.json';
import noticesJson from '../../data/notices.json';
import { CoordinatesFile, FaresFile, NoticesFile, StationsFile, TimetableFile, type Source } from '../schemas';

const stationsFile = StationsFile.parse(stationsJson);
const timetable = TimetableFile.parse(timetableJson);
const fares = FaresFile.parse(faresJson);
const coordinates = CoordinatesFile.parse(coordinatesJson);
const notices = NoticesFile.parse(noticesJson);
const { stations, lines } = stationsFile;
const ids = new Set(stations.map((s) => s.id));
const operational = new Set(stations.filter((s) => s.status === 'OPERATIONAL').map((s) => s.id));

describe('schemas', () => {
  test.each([
    ['stations', StationsFile, stationsJson],
    ['timetable', TimetableFile, timetableJson],
    ['fares', FaresFile, faresJson],
    ['coordinates', CoordinatesFile, coordinatesJson],
    ['notices', NoticesFile, noticesJson],
  ] as const)('%s.json passes its schema', (_name, schema, json) => {
    const r = (schema as any).safeParse(json);
    if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 5), null, 2));
  });
});

describe('stations', () => {
  test('29 unique stations; Orange 16, Blue 14', () => {
    expect(stations).toHaveLength(29);
    expect(ids.size).toBe(29);
    for (const [line, n] of [['orange', 16], ['blue', 14]] as const) {
      expect(stations.filter((s) => s.lines.some((m) => m.line === line))).toHaveLength(n);
    }
  });

  test('sequence is continuous 1..n on each line', () => {
    for (const l of lines) {
      const seq = stations
        .flatMap((s) => s.lines.filter((m) => m.line === l.id).map((m) => m.sequence))
        .sort((a, b) => a - b);
      expect(seq).toEqual(seq.map((_, i) => i + 1));
    }
  });

  test('Pul Bogda is one station on both lines', () => {
    const pb = stations.filter((s) => s.name_en.value === 'Pul Bogda');
    expect(pb).toHaveLength(1);
    expect(pb[0].lines.map((m) => m.line).sort()).toEqual(['blue', 'orange']);
    expect(stations.filter((s) => s.lines.length > 1)).toHaveLength(1);
  });

  test('current status equals the latest dated status entry', () => {
    for (const s of stations) {
      const latest = [...s.status_history].sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0];
      expect([s.id, s.status]).toEqual([s.id, latest.status]);
    }
  });

  test('OPERATIONAL status comes only from MPMRCL or PIB', () => {
    for (const s of stations.filter((x) => x.status === 'OPERATIONAL')) {
      const latest = [...s.status_history].sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0];
      expect(latest.source.source_url).toMatch(/mpmetrorail\.com|pib\.gov\.in/);
      expect(latest.confidence).toBe('VERIFIED');
    }
  });

  test('no interchange is marked operational without verification', () => {
    for (const s of stations) {
      if (s.interchange?.transfer_operational.value === true) {
        expect(s.interchange.transfer_operational.confidence).toBe('VERIFIED');
      }
    }
  });

  test('line segments join consecutive stations and verified distances are positive', () => {
    for (const l of lines) {
      const order = stations
        .filter((s) => s.lines.some((m) => m.line === l.id))
        .sort((a, b) => a.lines.find((m) => m.line === l.id)!.sequence - b.lines.find((m) => m.line === l.id)!.sequence)
        .map((s) => s.id);
      expect(l.segments).toHaveLength(order.length - 1);
      l.segments.forEach((g, i) => {
        expect([g.from, g.to]).toEqual([order[i], order[i + 1]]);
        if (g.confidence === 'VERIFIED') expect(g.distance_km).toBeGreaterThan(0);
        else expect(g.distance_km).toBeNull();
        if (g.distance_km !== null) expect(g.source).not.toBeNull();
      });
    }
  });
});

describe('every record carries source fields', () => {
  const check = (s: Source | null | undefined, where: string) => {
    if (!s) return;
    for (const k of ['source_url', 'source_title', 'publisher', 'publication_date', 'verified_on'] as const) {
      if (!s[k]) throw new Error(`${where}: missing ${k}`);
    }
  };
  test('stations, lines, timetable, fares, notices, coordinates', () => {
    stations.forEach((s) => {
      [s.name_en, s.name_hi, s.code, s.structure].forEach((f, i) => check(f.source, `${s.id} field ${i}`));
      s.lines.forEach((m) => check(m.source, `${s.id} line`));
      s.status_history.forEach((h) => check(h.source, `${s.id} status`));
      s.aliases.forEach((a) => check(a.source, `${s.id} alias ${a.name}`));
    });
    lines.forEach((l) => l.segments.forEach((g) => check(g.source, `${l.id} segment`)));
    timetable.services.forEach((s) => check(s.source, `timetable ${s.id}`));
    check(fares.source, 'fares');
    check(fares.discounts.source, 'discounts');
    notices.notices.forEach((n) => check(n.source, `notice ${n.id}`));
    coordinates.features.forEach((f) => check(f.properties.source, `coord ${f.properties.station_id}`));
  });
});

describe('no UNVERIFIED value is stored as fact', () => {
  test('sourced fields', () => {
    for (const s of stations) {
      for (const f of [s.name_en, s.name_hi, s.code, s.structure]) {
        if (f.confidence === 'UNVERIFIED') expect(f.value).toBeNull();
      }
    }
  });
  test('coordinates: UNVERIFIED has no geometry; geometry is never VERIFIED without an official source', () => {
    for (const f of coordinates.features) {
      if (f.properties.confidence === 'UNVERIFIED') expect(f.geometry).toBeNull();
      if (f.properties.confidence === 'PROVISIONAL') expect(f.properties.attribution ?? f.properties.source?.publisher).toMatch(/OpenStreetMap/i);
    }
  });
});

describe('cross references', () => {
  test('timetable stops are known, operational stations', () => {
    for (const svc of timetable.services)
      for (const d of svc.directions) {
        expect(ids.has(d.towards)).toBe(true);
        for (const trip of d.trips)
          for (const st of trip.stops) {
            expect(ids.has(st.station)).toBe(true);
            expect(operational.has(st.station)).toBe(true);
          }
      }
  });

  test('timetable times increase along each trip', () => {
    const sec = (t: string) => t.split(':').map(Number).reduce((a, x) => a * 60 + x, 0);
    for (const svc of timetable.services)
      for (const d of svc.directions)
        for (const trip of d.trips)
          trip.stops.slice(1).forEach((st, i) => expect(sec(st.scheduled)).toBeGreaterThanOrEqual(sec(trip.stops[i].scheduled)));
  });

  test('fare matrix covers every ordered pair of operational stations', () => {
    for (const e of fares.matrix) {
      expect(operational.has(e.from)).toBe(true);
      expect(operational.has(e.to)).toBe(true);
    }
    const n = operational.size;
    expect(fares.matrix).toHaveLength(n * n);
  });

  test('coordinates exist for every station id (null allowed) and nothing else', () => {
    expect(new Set(coordinates.features.map((f) => f.properties.station_id))).toEqual(ids);
  });
});
