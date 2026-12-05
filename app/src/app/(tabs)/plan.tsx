import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { TripTracker } from '@/components/Location';
import { StationPicker } from '@/components/StationPicker';
import { Button, Card, LineChip, Notice, Row, SectionTitle, Screen, SourceInfo, T, useLineName, useStationName } from '@/components/ui';
import { fares, getStation, lines, stations, stationsFile, timetable } from '@/domain/data';
import { buildNetwork } from '@/domain/network';
import { planJourney, type Leg, type PlanResult } from '@/domain/planner';
import { fareFor, formatTime, nextTrips, scheduledMinutes, serviceForDate, tripsBetween } from '@/domain/schedule';
import type { LineId } from '@/domain/schemas';
import { useApp } from '@/state/store';
import { colors, lineColors, space } from '@/theme';

const network = buildNetwork(stations, lines);

export default function Plan() {
  const { t } = useTranslation();
  const { from, to, setFrom, setTo, swap } = useApp();
  const result = useMemo<PlanResult | null>(() => (from && to ? planJourney(network, from, to) : null), [from, to]);

  return (
    <Screen>
      <Card>
        <StationPicker label={t('home.from')} value={from} onChange={setFrom} />
        <Row style={{ justifyContent: 'flex-end' }}>
          <Pressable onPress={swap} accessibilityRole="button" accessibilityLabel={t('plan.swap')} style={styles.swap}>
            <Ionicons name="swap-vertical" size={22} color={colors.primary} />
            <T size={14} weight="bold" color={colors.primary}>
              {t('plan.swap')}
            </T>
          </Pressable>
        </Row>
        <StationPicker label={t('home.to')} value={to} onChange={setTo} />
      </Card>

      {!result && <Notice>{t('plan.pickBoth')}</Notice>}
      {result && <ResultView result={result} from={from!} to={to!} />}
    </Screen>
  );
}

function ResultView({ result, from, to }: { result: PlanResult; from: string; to: string }) {
  const { t } = useTranslation();
  const name = useStationName();
  const { setFrom, setTo } = useApp();

  switch (result.kind) {
    case 'unknown_station':
      return <Notice tone="warn">{t('plan.noRoute')}</Notice>;
    case 'same_station':
      return <Notice>{t('plan.same')}</Notice>;
    case 'no_route':
      return (
        <Notice tone="warn">
          {result.reason === 'interchange_not_verified'
            ? t('plan.noRouteInterchange', { via: result.viaStationIds.map((id) => name(getStation(id))).join(', ') })
            : t('plan.noRoute')}
        </Notice>
      );
    case 'endpoint_not_operational': {
      const fromBlocked = result.endpoints.some((e) => e.stationId === from);
      return (
        <>
          {result.endpoints.map((e) => (
            <Notice key={e.stationId} tone="warn">
              {t('plan.notOperational', { name: name(getStation(e.stationId)), status: t(`statusShort.${e.status}`) })}
            </Notice>
          ))}
          <Card>
            <SectionTitle>{t('plan.openStations')}</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {result.operationalStationIds.map((id) => (
                <Pressable
                  key={id}
                  onPress={() => (fromBlocked ? setFrom(id) : setTo(id))}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.neutralBg }]}
                >
                  <T size={14} weight="bold">
                    {name(getStation(id))}
                  </T>
                </Pressable>
              ))}
            </View>
            <SourceInfo sources={[getStation(result.operationalStationIds[0])?.status_history.at(-1)?.source]} verifiedOn={stationsFile.verified_on} />
          </Card>
        </>
      );
    }
    case 'route':
      return <RouteView result={result} from={from} to={to} />;
  }
}

function RouteView({ result, from, to }: { result: Extract<PlanResult, { kind: 'route' }>; from: string; to: string }) {
  const { t } = useTranslation();
  const lang = useApp((s) => s.lang);
  const name = useStationName();
  const lineName = useLineName();

  const now = new Date();
  const service = serviceForDate(now);
  const svc = timetable.services.find((s) => s.id === service);
  const single = result.legs.length === 1;
  const trips = single && timetable.status === 'PUBLISHED' ? tripsBetween(timetable, service, from, to) : [];
  const minutes = scheduledMinutes(trips);
  const upcoming = nextTrips(trips, now, 3);
  const fare = fares.status === 'PUBLISHED' ? fareFor(fares, from, to) : null;

  return (
    <>
      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Stat label={t('plan.stopCount')} value={t('common.stops', { count: result.stopCount })} />
          <Stat label={t('plan.distance')} value={result.distanceKm !== null ? t('common.km', { value: result.distanceKm }) : t('plan.distanceUnavailable')} />
        </Row>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Stat
            label={`${t('plan.travelTime')}`}
            value={minutes ? (minutes.min === minutes.max ? t('common.minutes', { count: minutes.min }) : `${minutes.min}–${t('common.minutes', { count: minutes.max })}`) : t('plan.distanceUnavailable')}
          />
          <Stat label={t('plan.fare')} value={fare ? `₹${fare.fareInr}` : t('common.notAvailable')} />
        </Row>
        {fare && <Notice tone={fare.asymmetric ? 'warn' : 'info'}>{fare.asymmetric ? t('plan.fareAsymmetric') : t('plan.fareConfirm')}</Notice>}
        {fare && <Button icon="ticket-outline" label={t('plan.book')} onPress={() => router.push('/book')} />}
      </Card>

      <Card>
        <SectionTitle>{t('plan.route')}</SectionTitle>
        {result.legs.map((leg, i) => (
          <View key={i} style={{ gap: space.sm }}>
            {i > 0 && (
              <Row style={styles.change}>
                <Ionicons name="swap-horizontal" size={18} color={colors.text} />
                <T weight="bold">{t('plan.change', { name: name(getStation(leg.stationIds[0])) })}</T>
              </Row>
            )}
            <LegView leg={leg} />
          </View>
        ))}
      </Card>

      <TripTracker key={result.stationIds.join('>')} routeStationIds={result.stationIds} />

      {single && trips.length > 0 && (
        <Card>
          <SectionTitle>
            {t('plan.nextTrains')} · {t('common.scheduled')}
          </SectionTitle>
          {upcoming.length === 0 ? (
            <T color={colors.muted}>{t('station.noMoreToday')}</T>
          ) : (
            upcoming.map((trip) => (
              <Row key={trip.departs} style={{ justifyContent: 'space-between', minHeight: 40 }}>
                <T weight="bold" size={18}>
                  {formatTime(trip.departs)} → {formatTime(trip.arrives)}
                </T>
                <T color={colors.muted}>{t('common.minutes', { count: trip.minutes })}</T>
              </Row>
            ))
          )}
          <T size={13} color={colors.muted}>
            {t('plan.service', { days: lang === 'hi' ? t(service === 'weekday' ? 'timetable.weekday' : 'timetable.sunday') : svc?.days_en })}
          </T>
          <T size={13} color={colors.muted}>
            {t('common.scheduledNote')}
          </T>
        </Card>
      )}

      <SourceInfo
        sources={[
          ...result.legs.flatMap((l) => stationsSource(l.line as LineId)),
          single && trips.length ? svc?.source : null,
          fare ? fares.source : null,
        ]}
        verifiedOn={stationsFile.verified_on}
      />
    </>
  );

  function stationsSource(line: LineId) {
    const l = lines.find((x) => x.id === line)!;
    return [getStation(from)?.status_history.at(-1)?.source, l.segments[0]?.source];
  }

  function LegView({ leg }: { leg: Leg }) {
    const color = lineColors[leg.line as LineId];
    return (
      <View style={{ gap: space.sm }}>
        <Row style={{ flexWrap: 'wrap' }}>
          <LineChip line={leg.line as LineId} />
          <T weight="bold">{t('plan.towards', { name: name(getStation(leg.towards)) })}</T>
        </Row>
        <T size={14} color={colors.muted}>
          {t('plan.take', { line: lineName(leg.line as LineId) })} · {t('common.stops', { count: leg.stops })}
          {leg.distanceKm !== null ? ` · ${t('common.km', { value: leg.distanceKm })}` : ''}
        </T>
        <View>
          {leg.stationIds.map((id, i) => {
            const end = i === 0 || i === leg.stationIds.length - 1;
            return (
              <Row key={id} style={{ alignItems: 'stretch', gap: space.md }}>
                <View style={{ width: 20, alignItems: 'center' }}>
                  <View style={{ flex: 1, width: 4, backgroundColor: i === 0 ? 'transparent' : color }} />
                  <View style={{ width: end ? 16 : 10, height: end ? 16 : 10, borderRadius: 8, backgroundColor: end ? color : '#fff', borderWidth: end ? 0 : 3, borderColor: color }} />
                  <View style={{ flex: 1, width: 4, backgroundColor: i === leg.stationIds.length - 1 ? 'transparent' : color }} />
                </View>
                <View style={{ paddingVertical: 6, flex: 1 }}>
                  <T weight={end ? 'bold' : 'regular'} size={end ? 16 : 15}>
                    {name(getStation(id))}
                  </T>
                </View>
              </Row>
            );
          })}
        </View>
      </View>
    );
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T size={13} color={colors.muted}>
        {label}
      </T>
      <T weight="bold" size={18}>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  swap: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  change: { backgroundColor: colors.neutralBg, padding: space.sm, borderRadius: 8 },
});

