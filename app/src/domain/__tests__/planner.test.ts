import { planJourney, type Network } from '../planner';
import { buildNetwork } from '../network';
import { lines, stations } from '../data';

/**
 * Synthetic network:
 *   Line A: a1 - a2 - X - a3 - a4      (a4 not operational)
 *   Line B: b1 - X - b2 - b3           (b3 not operational)
 * X is an interchange; transferVerified is varied per test.
 */
function net(transferVerified: boolean): Network {
  const op = 'OPERATIONAL' as const;
  return {
    stations: [
      { id: 'a1', status: op, lines: ['A'], transferVerified: false },
      { id: 'a2', status: op, lines: ['A'], transferVerified: false },
      { id: 'X', status: op, lines: ['A', 'B'], transferVerified },
      { id: 'a3', status: op, lines: ['A'], transferVerified: false },
      { id: 'a4', status: 'APPROVED', lines: ['A'], transferVerified: false },
      { id: 'b1', status: op, lines: ['B'], transferVerified: false },
      { id: 'b2', status: op, lines: ['B'], transferVerified: false },
      { id: 'b3', status: 'UNDER_CONSTRUCTION', lines: ['B'], transferVerified: false },
    ],
    lines: [
      { id: 'A', stationIds: ['a1', 'a2', 'X', 'a3', 'a4'], segmentKm: [1, 1.5, 2, 1] },
      { id: 'B', stationIds: ['b1', 'X', 'b2', 'b3'], segmentKm: [1, null, 1] },
    ],
  };
}

describe('planJourney (synthetic network)', () => {
  test('same line, forward', () => {
    const r = planJourney(net(true), 'a1', 'a3');
    expect(r.kind).toBe('route');
    if (r.kind !== 'route') return;
    expect(r.stationIds).toEqual(['a1', 'a2', 'X', 'a3']);
    expect(r.stopCount).toBe(3);
    expect(r.legs).toHaveLength(1);
    // Terminus is the furthest OPERATIONAL station, not the planned line end.
    expect(r.legs[0].towards).toBe('a3');
    expect(r.distanceKm).toBe(4.5);
    expect(r.interchangeStationIds).toEqual([]);
  });

  test('same line, reverse direction', () => {
    const r = planJourney(net(true), 'a3', 'a1');
    expect(r.kind).toBe('route');
    if (r.kind !== 'route') return;
    expect(r.stationIds).toEqual(['a3', 'X', 'a2', 'a1']);
    expect(r.legs[0].towards).toBe('a1');
  });

  test('cross line through a verified interchange', () => {
    const r = planJourney(net(true), 'a1', 'b2');
    expect(r.kind).toBe('route');
    if (r.kind !== 'route') return;
    expect(r.legs.map((l) => l.line)).toEqual(['A', 'B']);
    expect(r.interchangeStationIds).toEqual(['X']);
    expect(r.stopCount).toBe(3);
    expect(r.stationIds).toEqual(['a1', 'a2', 'X', 'b2']);
  });

  test('distance is null when any segment distance is unverified', () => {
    const r = planJourney(net(true), 'b1', 'b2');
    expect(r.kind).toBe('route');
    if (r.kind !== 'route') return;
    expect(r.distanceKm).toBeNull();
  });

  test('unverified interchange: no invented path', () => {
    const r = planJourney(net(false), 'a1', 'b2');
    expect(r).toEqual({ kind: 'no_route', reason: 'interchange_not_verified', viaStationIds: ['X'] });
  });

  test('non-operational destination is explained, with the open stations listed', () => {
    const r = planJourney(net(true), 'a1', 'a4');
    expect(r.kind).toBe('endpoint_not_operational');
    if (r.kind !== 'endpoint_not_operational') return;
    expect(r.endpoints).toEqual([{ stationId: 'a4', status: 'APPROVED' }]);
    expect(r.operationalStationIds).not.toContain('a4');
    expect(r.operationalStationIds).not.toContain('b3');
  });

  test('non-operational origin', () => {
    const r = planJourney(net(true), 'b3', 'a1');
    expect(r.kind).toBe('endpoint_not_operational');
  });

  test('same source and destination', () => {
    expect(planJourney(net(true), 'a2', 'a2')).toEqual({ kind: 'same_station', stationId: 'a2' });
  });

  test('unknown station id', () => {
    expect(planJourney(net(true), 'a1', 'zz')).toEqual({ kind: 'unknown_station', stationId: 'zz' });
  });

  test('unreachable: never routes through a non-operational station', () => {
    const n = net(true);
    // Close a3; a4 is already closed. Make a5 operational beyond them.
    n.stations.find((s) => s.id === 'a3')!.status = 'TEMPORARILY_CLOSED';
    n.stations.push({ id: 'a5', status: 'OPERATIONAL', lines: ['A'], transferVerified: false });
    n.lines[0].stationIds.push('a5');
    n.lines[0].segmentKm.push(1);
    expect(planJourney(n, 'a1', 'a5')).toEqual({ kind: 'no_route', reason: 'not_connected' });
  });
});

describe('planJourney (real Bhopal data)', () => {
  const real = buildNetwork(stations, lines);

  test('AIIMS to Subhash Nagar is a single Orange Line trip of 7 stops', () => {
    const r = planJourney(real, 'aiims', 'subhash-nagar');
    expect(r.kind).toBe('route');
    if (r.kind !== 'route') return;
    expect(r.legs).toHaveLength(1);
    expect(r.legs[0].line).toBe('orange');
    expect(r.stopCount).toBe(7);
    expect(r.legs[0].towards).toBe('subhash-nagar');
  });

  test('a Blue Line station is not reachable (not operational)', () => {
    expect(planJourney(real, 'aiims', 'piplani').kind).toBe('endpoint_not_operational');
  });

  test('Pul Bogda is not a transfer in the graph (interchange not operational)', () => {
    const pb = real.stations.find((s) => s.id === 'pul-bogda')!;
    expect(pb.transferVerified).toBe(false);
  });
});
