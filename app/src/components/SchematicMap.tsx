import { useMemo } from 'react';
import Svg, { Circle, G, Line as SvgLine, Rect, Text as SvgText } from 'react-native-svg';
import { getStation, lineStations } from '@/domain/data';
import type { LineId, Station } from '@/domain/schemas';
import { colors, lineColors } from '@/theme';

const SP_ORANGE = 58; // vertical spacing between Orange Line stations
const SP_BLUE = 72; // horizontal spacing between Blue Line stations
const PAD_L = 160;
const PAD_T = 130;

export interface MapLayout {
  width: number;
  height: number;
  cross: { x: number; y: number };
  pos: Map<string, { x: number; y: number; labelSide: 'right' | 'left' | 'upLeft' | 'downRight' | 'cross' }>;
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

export function SchematicMap({
  scale,
  name,
  lineName,
  onStationPress,
}: {
  scale: number;
  name: (s: Station) => string;
  lineName: (id: LineId) => string;
  onStationPress: (id: string) => void;
}) {
  const layout = useMemo(computeLayout, []);
  const lines: LineId[] = ['blue', 'orange'];

  return (
    <Svg width={layout.width * scale} height={layout.height * scale} viewBox={`0 0 ${layout.width} ${layout.height}`}>
      <Rect x={0} y={0} width={layout.width} height={layout.height} fill={colors.card} />

      {/* track segments */}
      {lines.map((id) => {
        const st = lineStations(id);
        return st.slice(0, -1).map((a, i) => {
          const b = st[i + 1];
          const pa = layout.pos.get(a.id)!;
          const pb = layout.pos.get(b.id)!;
          const open = a.status === 'OPERATIONAL' && b.status === 'OPERATIONAL';
          return (
            <SvgLine
              key={`${id}-${a.id}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke={lineColors[id]}
              strokeWidth={open ? 9 : 5}
              strokeOpacity={open ? 1 : 0.45}
              strokeDasharray={open ? undefined : '10 7'}
              strokeLinecap="round"
            />
          );
        });
      })}

      {/* line names */}
      {(() => {
        const o = lineStations('orange')[0];
        const b = lineStations('blue')[0];
        const po = layout.pos.get(o.id)!;
        const pb = layout.pos.get(b.id)!;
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
      })()}

      {/* stations */}
      {[...layout.pos.entries()].map(([id, p]) => {
        const s = getStation(id)!;
        const open = s.status === 'OPERATIONAL';
        const lineColor = lineColors[s.lines[0].line];
        const label = name(s);
        const labelProps = labelPlacement(p);
        return (
          <G key={id} onPress={() => onStationPress(id)}>
            {/* generous invisible hit area */}
            <Circle cx={p.x} cy={p.y} r={22} fill="transparent" />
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
            <SvgText
              {...labelProps}
              fontSize={open ? 15 : 13}
              fontWeight={open ? 'bold' : 'normal'}
              fill={open ? colors.text : colors.muted}
            >
              {label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

function labelPlacement(p: { x: number; y: number; labelSide: string }) {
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
export function LegendMarker({ kind }: { kind: 'open' | 'closed' | 'interchange' }) {
  return (
    <Svg width={56} height={28}>
      {kind === 'open' && (
        <>
          <SvgLine x1={2} y1={14} x2={54} y2={14} stroke={lineColors.orange} strokeWidth={8} strokeLinecap="round" />
          <Circle cx={28} cy={14} r={9} fill="#fff" stroke={lineColors.orange} strokeWidth={4} />
          <Circle cx={28} cy={14} r={3.5} fill={lineColors.orange} />
        </>
      )}
      {kind === 'closed' && (
        <>
          <SvgLine x1={2} y1={14} x2={54} y2={14} stroke={lineColors.orange} strokeWidth={5} strokeOpacity={0.45} strokeDasharray="10 7" />
          <Circle cx={28} cy={14} r={7} fill="#fff" stroke={colors.muted} strokeWidth={2} strokeDasharray="3 2" />
        </>
      )}
      {kind === 'interchange' && <Rect x={16} y={2} width={24} height={24} rx={6} fill="#fff" stroke={colors.muted} strokeWidth={3} strokeDasharray="4 3" />}
    </Svg>
  );
}
