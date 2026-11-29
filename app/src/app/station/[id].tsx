import { router, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, ConfidenceBadge, LineChip, Notice, Row, SectionTitle, Screen, SourceInfo, StatusBadge, T, useLineName, useStationName } from '@/components/ui';
import { coordinateFor, getStation, lineStations, stationsFile, timetable } from '@/domain/data';
import { formatTime, serviceForDate } from '@/domain/schedule';
import { useApp } from '@/state/store';
import { colors, space } from '@/theme';

export default function StationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useApp((s) => s.lang);
  const { setFrom, setTo } = useApp();
  const name = useStationName();
  const lineName = useLineName();
  const s = getStation(id);

  if (!s) {
    return (
      <Screen>
        <Notice tone="warn">{t('plan.noRoute')}</Notice>
      </Screen>
    );
  }

  const other = lang === 'hi' ? s.name_en.value : s.name_hi.value;
  const open = s.status === 'OPERATIONAL';
  const coord = coordinateFor(s.id);
  const history = [...s.status_history].sort((a, b) => b.effective_date.localeCompare(a.effective_date));
  const departures = open && timetable.status === 'PUBLISHED' ? upcomingAt(s.id) : [];

  return (
    <Screen>
      <Stack.Screen options={{ title: name(s) }} />

      <Card>
        <T weight="bold" size={24}>
          {name(s)}
        </T>
        {other && (
          <T size={17} color={colors.muted}>
            {other}
          </T>
        )}
        <Row style={{ flexWrap: 'wrap' }}>
          <StatusBadge status={s.status} short={false} />
        </Row>
        {!open && <Notice>{t('station.notOperationalNote')}</Notice>}
      </Card>

      <Card>
        <SectionTitle>{t('station.lines')}</SectionTitle>
        {s.lines.map((m) => (
          <Row key={m.line}>
            <LineChip line={m.line} />
            <T size={15}>{t('station.sequence', { n: m.sequence, total: lineStations(m.line).length })}</T>
          </Row>
        ))}
        {s.interchange && (
          <>
            <SectionTitle>{t('station.interchange')}</SectionTitle>
            <T size={15}>
              {s.interchange.transfer_operational.value === true && s.interchange.transfer_operational.confidence === 'VERIFIED'
                ? s.interchange.lines.map((l) => lineName(l)).join(' ⇄ ')
                : t('station.interchangePlanned', { lines: s.interchange.lines.map((l) => lineName(l)).join(' / ') })}
            </T>
          </>
        )}
      </Card>

      <Card>
        <Field label={t('station.code')} value={s.code.value} confidence={s.code.confidence} />
        <Field label={t('station.structure')} value={s.structure.value ? t(`station.${s.structure.value}`) : null} confidence={s.structure.confidence} />
        <View style={{ gap: 4 }}>
          <T size={13} color={colors.muted}>
            {t('station.location')}
          </T>
          {coord?.geometry ? (
            <Row style={{ flexWrap: 'wrap' }}>
              <ConfidenceBadge confidence={coord.properties.confidence} />
              <T size={14}>{t('station.locationProvisional')}</T>
            </Row>
          ) : (
            <T size={15} color={colors.muted}>
              {t('station.locationNone')}
            </T>
          )}
        </View>
      </Card>

      {open && (
        <Card>
          <SectionTitle>
            {t('station.nextDepartures')} · {t('common.scheduled')}
          </SectionTitle>
          {departures.map((d) => (
            <View key={d.towards} style={{ gap: 2, paddingVertical: space.xs }}>
              <T weight="bold">{t('station.towards', { name: name(getStation(d.towards)) })}</T>
              <T size={18}>{d.times.length ? d.times.map(formatTime).join('   ') : t('station.noMoreToday')}</T>
            </View>
          ))}
          <T size={13} color={colors.muted}>
            {t('common.scheduledNote')}
          </T>
          <Row style={{ gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button variant="secondary" label={t('station.planFrom')} onPress={() => { setFrom(s.id); router.navigate('/plan'); }} />
            </View>
            <View style={{ flex: 1 }}>
              <Button variant="secondary" label={t('station.planTo')} onPress={() => { setTo(s.id); router.navigate('/plan'); }} />
            </View>
          </Row>
        </Card>
      )}

      <Card>
        <SectionTitle>{t('station.history')}</SectionTitle>
        {history.map((h, i) => (
          <View key={i} style={{ gap: 2 }}>
            <Row>
              <T size={14} color={colors.muted}>
                {h.effective_date}
              </T>
              <StatusBadge status={h.status} />
            </Row>
            <T size={13} color={colors.muted}>
              {h.source.publisher}
            </T>
          </View>
        ))}
      </Card>

      {s.aliases.length > 0 && (
        <Card>
          <SectionTitle>{t('station.aliases')}</SectionTitle>
          <T size={15}>{[...new Set(s.aliases.map((a) => a.name))].join(', ')}</T>
        </Card>
      )}

      <SourceInfo
        sources={[s.name_en.source, s.name_hi.source, ...s.lines.map((m) => m.source), ...history.map((h) => h.source), s.code.source, s.structure.source, coord?.properties.source]}
        verifiedOn={stationsFile.verified_on}
      />
      {coord?.properties.attribution && (
        <T size={12} color={colors.muted}>
          {coord.properties.attribution}
        </T>
      )}
    </Screen>
  );
}

function Field({ label, value, confidence }: { label: string; value: string | null; confidence: 'VERIFIED' | 'PROVISIONAL' | 'UNVERIFIED' }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 2 }}>
      <T size={13} color={colors.muted}>
        {label}
      </T>
      <Row>
        <T size={16} weight={value ? 'bold' : 'regular'} color={value ? colors.text : colors.muted}>
          {value ?? t('common.notAvailable')}
        </T>
        {value && <ConfidenceBadge confidence={confidence} />}
      </Row>
    </View>
  );
}

/** Next three scheduled departures at a station, per direction, from today's timetable. */
function upcomingAt(stationId: string) {
  const now = new Date();
  const nowHms = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
  const pad = (x: string) => x.padStart(8, '0');
  const svc = timetable.services.find((x) => x.id === serviceForDate(now));
  if (!svc) return [];
  return svc.directions
    .filter((d) => d.towards !== stationId)
    .map((d) => ({
      towards: d.towards,
      times: d.trips
        .map((trip) => {
          const i = trip.stops.findIndex((st) => st.station === stationId);
          // A train terminating here is not a departure.
          return i >= 0 && i < trip.stops.length - 1 ? trip.stops[i].scheduled : null;
        })
        .filter((x): x is string => !!x && pad(x) >= nowHms)
        .sort((a, b) => pad(a).localeCompare(pad(b)))
        .slice(0, 3),
    }));
}
