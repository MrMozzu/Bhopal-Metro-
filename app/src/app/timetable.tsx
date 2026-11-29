import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Notice, Screen, Segmented, SectionTitle, SourceInfo, T, useStationName } from '@/components/ui';
import { getStation, timetable } from '@/domain/data';
import { formatTime, serviceForDate, type ServiceId } from '@/domain/schedule';
import { colors, space } from '@/theme';

const pad = (x: string) => x.padStart(8, '0');

export default function Timetable() {
  const { t } = useTranslation();
  const name = useStationName();
  const [service, setService] = useState<ServiceId>(serviceForDate(new Date()));
  const svc = timetable.services.find((s) => s.id === service);
  const [dirIdx, setDirIdx] = useState(0);
  const dir = svc?.directions[dirIdx];

  // Stations served in this direction, in calling order (from the longest trip).
  const order = useMemo(() => {
    if (!dir) return [];
    const longest = [...dir.trips].sort((a, b) => b.stops.length - a.stops.length)[0];
    return longest ? longest.stops.slice(0, -1).map((s) => s.station) : [];
  }, [dir]);
  const [stationId, setStationId] = useState<string | null>(null);
  const at = stationId && order.includes(stationId) ? stationId : order[0];

  const times = useMemo(
    () =>
      !dir || !at
        ? []
        : dir.trips
            .map((trip) => {
              const i = trip.stops.findIndex((s) => s.station === at);
              return i >= 0 && i < trip.stops.length - 1 ? trip.stops[i].scheduled : null;
            })
            .filter((x): x is string => !!x)
            .sort((a, b) => pad(a).localeCompare(pad(b))),
    [dir, at],
  );

  if (timetable.status !== 'PUBLISHED' || !svc) {
    return (
      <Screen>
        <Notice>{t('common.notPublished')}</Notice>
      </Screen>
    );
  }

  return (
    <Screen>
      <Segmented
        value={service}
        onChange={(v) => {
          setService(v);
          setDirIdx(0);
        }}
        options={timetable.services.map((s) => ({ value: s.id, label: s.id === 'weekday' ? t('timetable.weekday') : t('timetable.sunday') }))}
      />
      {svc.effective_from && (
        <T size={13} color={colors.muted}>
          {t('timetable.effective', { date: svc.effective_from })}
        </T>
      )}

      <SectionTitle>{t('timetable.direction')}</SectionTitle>
      <Segmented
        value={String(dirIdx)}
        onChange={(v) => setDirIdx(Number(v))}
        options={svc.directions.map((d, i) => ({ value: String(i), label: t('station.towards', { name: name(getStation(d.towards)) }) }))}
      />

      <SectionTitle>{t('timetable.station')}</SectionTitle>
      <View style={styles.chips}>
        {order.map((id) => {
          const active = id === at;
          return (
            <Pressable
              key={id}
              onPress={() => setStationId(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            >
              <T size={14} weight="bold" color={active ? colors.primaryText : colors.text}>
                {name(getStation(id))}
              </T>
            </Pressable>
          );
        })}
      </View>

      <Card>
        <T weight="bold" size={17}>
          {name(getStation(at))} → {name(getStation(dir!.towards))}
        </T>
        <T size={14} color={colors.muted}>
          {t('timetable.trips', { count: times.length })}
          {times.length ? ` · ${t('timetable.firstLast', { first: formatTime(times[0]), last: formatTime(times[times.length - 1]) })}` : ''}
        </T>
        <View style={styles.grid}>
          {times.map((x, i) => (
            <View key={i} style={styles.cell}>
              <T size={17}>{formatTime(x)}</T>
            </View>
          ))}
        </View>
      </Card>

      <Notice>{t('common.scheduledNote')}</Notice>
      {svc.header_note && (
        <T size={13} color={colors.muted}>
          {svc.header_note}
        </T>
      )}
      <SourceInfo sources={[svc.source]} verifiedOn={timetable.verified_on} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.sm },
  cell: { width: '25%', paddingVertical: 6 },
});
