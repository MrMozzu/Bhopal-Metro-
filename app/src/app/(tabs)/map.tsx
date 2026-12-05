import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { computeLayout, hitTest, LegendMarker, SchematicMap } from '@/components/SchematicMap';
import { Row, T, useLineName, useStationName } from '@/components/ui';
import { ZoomPanView } from '@/components/ZoomPanView';
import { lines, stations, stationsFile, timetable } from '@/domain/data';
import { buildNetwork } from '@/domain/network';
import { planJourney } from '@/domain/planner';
import { scheduledTrainPositions, serviceForDate } from '@/domain/schedule';
import { useApp } from '@/state/store';
import { colors, space } from '@/theme';

const network = buildNetwork(stations, lines);

/** Re-renders every `ms` so scheduled positions advance. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export default function MapScreen() {
  const { t } = useTranslation();
  const name = useStationName();
  const lineName = useLineName();
  const layout = useMemo(computeLayout, []);
  const { from, to } = useApp();
  const [showTrains, setShowTrains] = useState(true);
  const [showRoute, setShowRoute] = useState(true);
  const now = useNow(10_000);

  const trains = useMemo(
    () => (showTrains && timetable.status === 'PUBLISHED' ? scheduledTrainPositions(timetable, serviceForDate(now), now) : []),
    [showTrains, now],
  );
  const route = useMemo(() => {
    if (!from || !to) return null;
    const r = planJourney(network, from, to);
    return r.kind === 'route' ? r : null;
  }, [from, to]);
  const highlight = useMemo(() => (showRoute && route ? route.stationIds : []), [showRoute, route]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.banner}>
        <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
        <T size={13} color={colors.muted} style={{ flex: 1 }}>
          {t('map.schematic')}
        </T>
      </View>

      <View style={styles.toggles}>
        <Toggle on={showTrains} onPress={() => setShowTrains((v) => !v)} icon="train-outline" label={t('map.trainsToggle', { count: trains.length })} />
        {route && <Toggle on={showRoute} onPress={() => setShowRoute((v) => !v)} icon="navigate-outline" label={t('map.routeToggle')} />}
      </View>

      <ZoomPanView
        contentWidth={layout.width}
        contentHeight={layout.height}
        initialScale={0.85}
        focus={{ x: layout.cross.x - 40, y: layout.cross.y + 200 }}
        labels={{ zoomIn: t('map.zoomIn'), zoomOut: t('map.zoomOut'), reset: t('map.reset') }}
        onTap={(x, y, scale) => {
          const id = hitTest(layout, x, y, Math.max(20, 26 / scale));
          if (id) router.push({ pathname: '/station/[id]', params: { id } });
        }}
      >
        <SchematicMap layout={layout} name={name} lineName={lineName} trains={trains} highlight={highlight} />
      </ZoomPanView>

      <View style={styles.legend}>
        <Row style={{ flexWrap: 'wrap', columnGap: space.md, rowGap: 0 }}>
          <Legend kind="open" label={t('map.legendOperational')} />
          <Legend kind="closed" label={t('map.legendNotOperational')} />
          <Legend kind="interchange" label={t('map.legendInterchange')} />
          {showTrains && <Legend kind="train" label={t('map.legendTrain')} />}
        </Row>
        {showTrains && (
          <T size={12} color={colors.warn}>
            {trains.length ? t('map.trainsNote') : t('map.noTrainsNow')}
          </T>
        )}
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={12} color={colors.muted} style={{ flex: 1 }}>
            {t('common.source')}: Gazette S.O. 3587(E), PIB 2207030, MPMRCL timetable · {t('common.lastVerified')}: {stationsFile.verified_on}
          </T>
          <Pressable onPress={() => router.push('/geo-map')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingLeft: space.sm }}>
            <T size={14} weight="bold" color={colors.primary}>
              {t('map.geoMap')} ›
            </T>
          </Pressable>
        </Row>
      </View>
    </View>
  );
}

function Legend({ kind, label }: { kind: 'open' | 'closed' | 'interchange' | 'train'; label: string }) {
  return (
    <Row style={{ gap: 2 }}>
      <LegendMarker kind={kind} />
      <T size={12}>{label}</T>
    </Row>
  );
}

function Toggle({ on, onPress, icon, label }: { on: boolean; onPress: () => void; icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      style={[styles.toggle, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Ionicons name={icon} size={16} color={on ? colors.primaryText : colors.text} />
      <T size={13} weight="bold" color={on ? colors.primaryText : colors.text}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: colors.neutralBg },
  toggles: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: colors.card, flexWrap: 'wrap' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  legend: { backgroundColor: colors.card, paddingHorizontal: space.lg, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 2 },
});
