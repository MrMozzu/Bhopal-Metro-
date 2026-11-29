import type { Network } from './planner';
import type { Line, Station } from './schemas';

/** Builds the planner graph from validated data. Transfers come only from verified interchange records. */
export function buildNetwork(stations: Station[], lines: Line[]): Network {
  return {
    stations: stations.map((s) => ({
      id: s.id,
      status: s.status,
      lines: s.lines.map((m) => m.line),
      transferVerified:
        s.interchange?.transfer_operational.value === true &&
        s.interchange.transfer_operational.confidence === 'VERIFIED',
    })),
    lines: lines.map((l) => {
      const ids = stations
        .filter((s) => s.lines.some((m) => m.line === l.id))
        .sort((a, b) => a.lines.find((m) => m.line === l.id)!.sequence - b.lines.find((m) => m.line === l.id)!.sequence)
        .map((s) => s.id);
      return {
        id: l.id,
        stationIds: ids,
        segmentKm: ids.slice(0, -1).map((id, i) => {
          const seg = l.segments.find(
            (sg) => (sg.from === id && sg.to === ids[i + 1]) || (sg.to === id && sg.from === ids[i + 1]),
          );
          return seg && seg.confidence === 'VERIFIED' ? seg.distance_km : null;
        }),
      };
    }),
  };
}
