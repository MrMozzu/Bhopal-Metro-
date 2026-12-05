import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Vibration, View } from 'react-native';
import { coordinates, getStation, stations } from '@/domain/data';
import { haversineM, nearestStation } from '@/domain/geo';
import { useLocation, type LocationState } from '@/hooks/useLocation';
import { useApp } from '@/state/store';
import { colors, space } from '@/theme';
import { Button, Card, ConfidenceBadge, Notice, Row, SectionTitle, T, useStationName } from './ui';

export const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

function LocationProblem({ state }: { state: LocationState }) {
  const { t } = useTranslation();
  if (state.kind === 'requesting') return <T color={colors.muted}>{t('near.finding')}</T>;
  if (state.kind === 'denied') return <Notice tone="warn">{t('near.denied')}</Notice>;
  if (state.kind === 'unavailable') return <Notice tone="warn">{t('near.unavailable')}</Notice>;
  return null;
}

/** "Nearest open station" card. Location is only requested when the user taps the button. */
export function NearestStationCard() {
  const { t } = useTranslation();
  const name = useStationName();
  const setFrom = useApp((s) => s.setFrom);
  const loc = useLocation();
  const open = useMemo(() => stations.filter((s) => s.status === 'OPERATIONAL'), []);
  const nearest = loc.state.kind === 'ok' ? nearestStation(coordinates, open, loc.state.lat, loc.state.lon) : null;
  const station = nearest ? getStation(nearest.stationId) : undefined;

  return (
    <Card>
      <SectionTitle>{t('near.title')}</SectionTitle>
      {loc.state.kind === 'idle' && <Button variant="secondary" icon="locate" label={t('near.find')} onPress={loc.start} />}
      <LocationProblem state={loc.state} />
      {station && nearest && (
        <>
          <T weight="bold" size={20}>
            {name(station)}
          </T>
          <Row style={{ flexWrap: 'wrap' }}>
            <T size={15}>{t('near.result', { distance: formatDistance(nearest.meters) })}</T>
            <ConfidenceBadge confidence="PROVISIONAL" />
          </Row>
          <T size={13} color={colors.muted}>
            {t('near.note')}
          </T>
          <Button
            label={t('near.planFromHere')}
            icon="navigate"
            onPress={() => {
              setFrom(station.id);
              loc.stop();
              router.navigate('/plan');
            }}
          />
        </>
      )}
    </Card>
  );
}

/**
 * Journey progress using the passenger's own GPS. Snaps to the nearest station on the
 * planned route (only stations with coordinates) and alerts before the destination.
 */
export function TripTracker({ routeStationIds }: { routeStationIds: string[] }) {
  const { t } = useTranslation();
  const name = useStationName();
  const loc = useLocation();
  const alerted = useRef<string | null>(null);
  const dest = routeStationIds[routeStationIds.length - 1];

  const progress = useMemo(() => {
    if (loc.state.kind !== 'ok') return null;
    const { lat, lon } = loc.state;
    const near = nearestStation(coordinates, routeStationIds.map((id) => ({ id })), lat, lon);
    if (!near) return null;
    const idx = routeStationIds.indexOf(near.stationId);
    const destCoord = coordinates.features.find((f) => f.properties.station_id === dest)?.geometry;
    const toDest = destCoord ? haversineM(lat, lon, destCoord.coordinates[1], destCoord.coordinates[0]) : null;
    return { near, idx, toDest };
  }, [loc.state, routeStationIds, dest]);

  const stage: 'far' | 'arrived' | 'getOff' | 'riding' | null = !progress
    ? null
    : progress.near.meters > 1500
      ? 'far'
      : progress.idx === routeStationIds.length - 1 && progress.near.meters < 400
        ? 'arrived'
        : progress.idx >= routeStationIds.length - 2
          ? 'getOff'
          : 'riding';

  useEffect(() => {
    if ((stage === 'getOff' || stage === 'arrived') && alerted.current !== stage) {
      alerted.current = stage;
      Vibration.vibrate([0, 400, 200, 400]);
    }
  }, [stage]);

  if (!loc.active && loc.state.kind !== 'denied' && loc.state.kind !== 'unavailable') {
    return (
      <Card>
        <T size={14} color={colors.muted}>
          {t('trip.explain')}
        </T>
        <Button icon="locate" label={t('trip.start')} onPress={loc.start} />
      </Card>
    );
  }

  const next = progress ? routeStationIds[Math.min(progress.idx + 1, routeStationIds.length - 1)] : null;
  const left = progress ? routeStationIds.length - 1 - progress.idx : 0;
  const alert = stage === 'getOff' || stage === 'arrived';

  return (
    <Card style={alert ? { borderColor: colors.ok, borderWidth: 2, backgroundColor: colors.okBg } : undefined}>
      <LocationProblem state={loc.state} />
      {progress && stage === 'far' && <Notice>{t('trip.far', { distance: formatDistance(progress.near.meters), name: name(getStation(progress.near.stationId)) })}</Notice>}
      {progress && stage === 'arrived' && (
        <T weight="bold" size={20} color={colors.ok}>
          {t('trip.arrived', { name: name(getStation(dest)) })}
        </T>
      )}
      {progress && stage === 'getOff' && (
        <T weight="bold" size={20} color={colors.ok}>
          {t('trip.getOff', { name: name(getStation(dest)) })}
        </T>
      )}
      {progress && stage === 'riding' && next && (
        <View style={{ gap: 2 }}>
          <T weight="bold" size={18}>
            {t('trip.next', { name: name(getStation(next)) })}
          </T>
          <T size={15}>{t('trip.near', { name: name(getStation(progress.near.stationId)) })}</T>
          <T size={15}>{t('trip.stopsLeft', { count: left })}</T>
        </View>
      )}
      {loc.state.kind === 'ok' && loc.state.accuracyM !== null && (
        <T size={12} color={colors.muted}>
          {t('trip.accuracy', { m: Math.round(loc.state.accuracyM) })}
        </T>
      )}
      <View style={{ marginTop: space.xs }}>
        <Button variant="secondary" icon="stop-circle-outline" label={t('trip.stop')} onPress={loc.stop} />
      </View>
    </Card>
  );
}
