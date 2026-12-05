import { memo, useMemo } from 'react';
import Svg, { Circle, G, Line as SvgLine, Path, Rect, Text as SvgText } from 'react-native-svg';
import { getStation, lineStations } from '@/domain/data';
import type { ScheduledTrainPosition } from '@/domain/schedule';
import type { LineId, Station } from '@/domain/schemas';
import { colors, lineColors } from '@/theme';

const SP_ORANGE = 58; // vertical spacing between Orange Line stations
const SP_BLUE = 72; // horizontal spacing between Blue Line stations
const PAD_L = 160;
const PAD_T = 130;

type LabelSide = 'right' | 'left' | 'upLeft' | 'downRight' | 'cross';

export interface MapLayout {
  width: number;
  height: number;
  cross: { x: number; y: number };
  pos: Map<string, { x: number; y: number; labelSide: LabelSide }>;
}

/**
 * Schematic layout: Orange Line drawn vertically, Blue Line horizontally, crossing at the
 * station both lines share in the official sequence. Positions are diagrammatic only.
 */
export function computeLayout(): MapLayout {
  const orange = lineStations('orange');
  const blue = lineStations('blue');
  const io = orange.findIndex((s) => blue.some((b) => b.id === s.id));
  const ib = io >= 0 ? blue.findIndex((b) => b.id === orange[io].id) : -1;
  const cx = PAD_L + Math.max(ib, 0) * SP_BLUE;
  const cy = PAD_T + Math.max(io, 0) * SP_ORANGE;
  const pos: MapLayout['pos'] = new Map();
  orange.forEach((s, i) => pos.set(s.id, { x: cx, y: PAD_T + i * SP_ORANGE, labelSide: i === io ? 'cross' : i < io ? 'right' : 'left' }));
  blue.forEach((s, i) => {
    if (i === ib) return;
    pos.set(s.id, { x: PAD_L + i * SP_BLUE, y: cy, labelSide: i < ib ? 'upLeft' : 'downRight' });
  });
  return {
    width: PAD_L + (blue.length - 1) * SP_BLUE + 200,
    height: PAD_T + (orange.length - 1) * SP_ORANGE + 160,
    cross: { x: cx, y: cy },
    pos,
  };
}

/** Station under a point in map coordinates, within `radius` map units. */
export function hitTest(layout: MapLayout, x: number, y: number, radius: number): string | null {
  let best: { id: string; d: number } | null = null;
  for (const [id, p] of layout.pos) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= radius && (!best || d < best.d)) best = { id, d };
  }
  return best?.id ?? null;
}

export const SchematicMap = memo(function SchematicMap({
  layout,
  name,
  lineName,
  trains = [],
  highlight = [],
}: {
  layout: MapLayout;
  name: (s: Station) => string;
  lineName: (id: LineId) => string;
  trains?: ScheduledTrainPosition[];
  /** Station ids of a planned route, drawn on top. */
  highlight?: string[];
}) {
  const lines: LineId[] = ['blue', 'orange'];
  const hl = useMemo(() => new Set(highlight), [highlight]);
  const dim = highlight.length > 0;

  return (
    <Svg width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`}>
      <Rect x={0} y={0} width={layout.width} height={layout.height} fill={colors.card} />

      {/* track segments */}
      {lines.map((id) => {
        const st = lineStations(id);
        return st.slice(0, -1).map((a, i) => {
          const b = st[i + 1];
          const pa = layout.pos.get(a.id)!;
          const pb = layout.pos.get(b.id)!;
          const open = a.status === 'OPERATIONAL' && b.status === 'OPERATIONAL';
          const onRoute = hl.has(a.id) && hl.has(b.id);
          return (
            <SvgLine
              key={`${id}-${a.id}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke={lineColors[id]}
              strokeWidth={onRoute ? 14 : open ? 9 : 5}
              strokeOpacity={dim && !onRoute ? 0.25 : open ? 1 : 0.45}
              strokeDasharray={open ? undefined : '10 7'}
              strokeLinecap="round"
            />
          );
        });
      })}

      {/* line names */}
      <LineNames layout={layout} lineName={lineName} />

      {/* stations */}
      {[...layout.pos.entries()].map(([id, p]) => {
        const s = getStation(id)!;
        const open = s.status === 'OPERATIONAL';
        const lineColor = lineColors[s.lines[0].line];
        const faded = dim && !hl.has(id);
        return (
          <G key={id} opacity={faded ? 0.35 : 1}>
            {s.lines.length > 1 ? (
              <Rect
                x={p.x - 13}
                y={p.y - 13}
                width={26}
                height={26}
                rx={7}
                fill="#fff"
                stroke={open ? colors.text : colors.muted}
                strokeWidth={3}
                strokeDasharray={s.interchange?.transfer_operational.value ? undefined : '4 3'}
              />
            ) : open ? (
              <>
                <Circle cx={p.x} cy={p.y} r={10} fill="#fff" stroke={lineColor} strokeWidth={4} />
                <Circle cx={p.x} cy={p.y} r={4} fill={lineColor} />
              </>
            ) : (
              <Circle cx={p.x} cy={p.y} r={7} fill="#fff" stroke={colors.muted} strokeWidth={2} strokeDasharray="3 2" />
            )}
            <SvgText {...labelPlacement(p)} fontSize={open ? 15 : 13} fontWeight={open ? 'bold' : 'normal'} fill={open ? colors.text : colors.muted}>
              {name(s)}
            </SvgText>
          </G>
        );
      })}

      {/* scheduled train positions (not live) */}
      {trains.map((tr) => {
        const a = layout.pos.get(tr.from);
        const b = layout.pos.get(tr.to);
        if (!a || !b) return null;
        const x = a.x + (b.x - a.x) * tr.progress;
        const y = a.y + (b.y - a.y) * tr.progress;
        const down = b.y > a.y || (b.y === a.y && b.x > a.x);
        return (
          <G key={tr.key}>
            <Rect x={x - 11} y={y - 15} width={22} height={30} rx={7} fill={colors.text} stroke="#fff" strokeWidth={2} />
            {/* arrow shows direction of travel */}
            <Path d={down ? `M ${x - 6} ${y - 3} L ${x} ${y + 5} L ${x + 6} ${y - 3}` : `M ${x - 6} ${y + 3} L ${x} ${y - 5} L ${x + 6} ${y + 3}`} stroke="#fff" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </G>
        );
      })}
    </Svg>
  );
});

function LineNames({ layout, lineName }: { layout: MapLayout; lineName: (id: LineId) => string }) {
  const po = layout.pos.get(lineStations('orange')[0].id)!;
  const pb = layout.pos.get(lineStations('blue')[0].id)!;
  return (
    <>
      <SvgText x={po.x} y={po.y - 34} fontSize={16} fontWeight="bold" fill={lineColors.orange} textAnchor="middle">
        {lineName('orange')}
      </SvgText>
      <SvgText x={pb.x - 8} y={pb.y + 36} fontSize={16} fontWeight="bold" fill={lineColors.blue} textAnchor="start">
        {lineName('blue')}
      </SvgText>
    </>
  );
}

function labelPlacement(p: { x: number; y: number; labelSide: LabelSide }) {
  switch (p.labelSide) {
    case 'right':
      return { x: p.x + 18, y: p.y + 5, textAnchor: 'start' as const };
    case 'left':
      return { x: p.x - 18, y: p.y + 5, textAnchor: 'end' as const };
    case 'upLeft':
      return { x: p.x - 14, y: p.y + 4, textAnchor: 'end' as const, rotation: 45, originX: p.x, originY: p.y };
    case 'downRight':
      return { x: p.x + 14, y: p.y + 4, textAnchor: 'start' as const, rotation: 45, originX: p.x, originY: p.y };
    default:
      return { x: p.x + 20, y: p.y - 16, textAnchor: 'start' as const };
  }
}

/** Small marker samples for the legend, drawn with the same shapes as the map. */
export function LegendMarker({ kind }: { kind: 'open' | 'closed' | 'interchange' | 'train' }) {
  return (
    <Svg width={44} height={28}>
      {kind === 'open' && (
        <>
          <SvgLine x1={2} y1={14} x2={42} y2={14} stroke={lineColors.orange} strokeWidth={8} strokeLinecap="round" />
          <Circle cx={22} cy={14} r={9} fill="#fff" stroke={lineColors.orange} strokeWidth={4} />
          <Circle cx={22} cy={14} r={3.5} fill={lineColors.orange} />
        </>
      )}
      {kind === 'closed' && (
        <>
          <SvgLine x1={2} y1={14} x2={42} y2={14} stroke={lineColors.orange} strokeWidth={5} strokeOpacity={0.45} strokeDasharray="10 7" />
          <Circle cx={22} cy={14} r={7} fill="#fff" stroke={colors.muted} strokeWidth={2} strokeDasharray="3 2" />
        </>
      )}
      {kind === 'interchange' && <Rect x={10} y={2} width={24} height={24} rx={6} fill="#fff" stroke={colors.muted} strokeWidth={3} strokeDasharray="4 3" />}
      {kind === 'train' && (
        <>
          <Rect x={13} y={1} width={18} height={26} rx={6} fill={colors.text} />
          <Path d="M 17 11 L 22 17 L 27 11" stroke="#fff" strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}
