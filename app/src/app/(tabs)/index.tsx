import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { NearestStationCard } from '@/components/Location';
import { StationPicker } from '@/components/StationPicker';
import { Button, Card, LineChip, Row, SectionTitle, Screen, SourceInfo, T, useStationName } from '@/components/ui';
import { lines, lineStations, notices, stations, stationsFile } from '@/domain/data';
import type { Station } from '@/domain/schemas';
import { useApp } from '@/state/store';
import { colors, space } from '@/theme';

/** Latest dated status entry for a station (the one that set its current status). */
const currentStatusEntry = (s: Station) => [...s.status_history].sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0];

export default function Home() {
  const { t } = useTranslation();
  const lang = useApp((s) => s.lang);
  const name = useStationName();
  const { from, to, setFrom, setTo, swap } = useApp();

  const operational = stations.filter((s) => s.status === 'OPERATIONAL');
  const statusSources = operational.map((s) => currentStatusEntry(s).source);
  const latest = statusSources.sort((a, b) => b.publication_date.localeCompare(a.publication_date))[0];
  const recent = [...notices.notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);

  return (
    <Screen>
      <Card>
        <SectionTitle>{t('home.networkStatus')}</SectionTitle>
        <T weight="bold" size={20}>
          {t('home.operationalCount', { op: operational.length, total: stations.length })}
        </T>
        {lines.map((l) => {
          const ls = lineStations(l.id);
          const open = ls.filter((s) => s.status === 'OPERATIONAL');
          return (
            <View key={l.id} style={{ gap: 2, paddingVertical: space.xs }}>
              <Row>
                <LineChip line={l.id} />
                <T size={15}>{open.length ? t('home.lineOperational', { op: open.length, total: ls.length }) : t('home.lineNone')}</T>
              </Row>
              {open.length > 0 && (
                <T size={14} color={colors.muted}>
                  {t('home.corridor', { from: name(open[0]), to: name(open[open.length - 1]) })}
                </T>
              )}
            </View>
          );
        })}
        {latest && (
          <T size={13} color={colors.muted}>
            {t('home.statusSince', { publisher: latest.publisher, date: latest.publication_date })}
          </T>
        )}
      </Card>

      <Card>
        <SectionTitle>{t('home.planTitle')}</SectionTitle>
        <StationPicker label={t('home.from')} value={from} onChange={setFrom} />
        <Row style={{ justifyContent: 'flex-end' }}>
          <Pressable onPress={swap} accessibilityRole="button" accessibilityLabel={t('plan.swap')} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}>
            <Ionicons name="swap-vertical" size={22} color={colors.primary} />
            <T size={14} weight="bold" color={colors.primary}>
              {t('plan.swap')}
            </T>
          </Pressable>
        </Row>
        <StationPicker label={t('home.to')} value={to} onChange={setTo} />
        <Button label={t('home.findRoute')} icon="navigate" onPress={() => router.navigate('/plan')} disabled={!from || !to} />
      </Card>

      <NearestStationCard />

      <Card>
        <SectionTitle>{t('home.notices')}</SectionTitle>
        {recent.length === 0 ? (
          <T color={colors.muted}>{t('notices.empty')}</T>
        ) : (
          recent.map((n) => (
            <View key={n.id} style={{ gap: 2, paddingVertical: space.xs }}>
              <T size={13} color={colors.muted}>
                {n.date}
              </T>
              <T weight="bold">{lang === 'hi' ? n.title_hi : n.title_en}</T>
            </View>
          ))
        )}
        <Button variant="secondary" label={t('home.allNotices')} onPress={() => router.push('/notices')} />
      </Card>

      <T size={13} color={colors.muted}>
        {t('common.authority')}
      </T>
      <SourceInfo sources={[latest]} verifiedOn={stationsFile.verified_on} />
    </Screen>
  );
}
