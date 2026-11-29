import { useTranslation } from 'react-i18next';
import { Card, ConfidenceBadge, Row, Screen, SectionTitle, SourceInfo, T } from '@/components/ui';
import { coordinates, fares, notices, stations, stationsFile, timetable, lines } from '@/domain/data';
import { colors } from '@/theme';

/** Every source referenced anywhere in the bundled data. */
function allSources() {
  return [
    ...stations.flatMap((s) => [
      s.name_en.source,
      s.name_hi.source,
      s.code.source,
      s.structure.source,
      ...s.lines.map((m) => m.source),
      ...s.status_history.map((h) => h.source),
      ...s.aliases.map((a) => a.source),
    ]),
    ...lines.flatMap((l) => [l.length_km.source, ...l.segments.map((g) => g.source)]),
    ...timetable.services.map((s) => s.source),
    fares.source,
    fares.discounts.source,
    ...notices.notices.map((n) => n.source),
    ...coordinates.features.map((f) => f.properties.source),
  ].map((s) => (s ? { ...s, page: undefined } : s));
}

export default function About() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Card>
        <T>{t('about.rules')}</T>
        <T size={13} color={colors.muted}>
          {t('about.dataset', { v: stationsFile.dataset_version })}
        </T>
      </Card>
      <Card>
        <SectionTitle>{t('about.confidence')}</SectionTitle>
        <Row>
          <T weight="bold" color={colors.ok}>
            ✓
          </T>
          <T size={15} style={{ flex: 1 }}>
            {t('about.VERIFIED')}
          </T>
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <ConfidenceBadge confidence="PROVISIONAL" />
          <T size={15} style={{ flex: 1 }}>
            {t('about.PROVISIONAL')}
          </T>
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <ConfidenceBadge confidence="UNVERIFIED" />
          <T size={15} style={{ flex: 1 }}>
            {t('about.UNVERIFIED')}
          </T>
        </Row>
      </Card>
      <T size={14}>{t('about.disclaimer')}</T>
      <SourceInfo sources={allSources()} verifiedOn={stationsFile.verified_on} />
    </Screen>
  );
}
