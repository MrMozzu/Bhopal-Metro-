import { useTranslation } from 'react-i18next';
import { Card, Notice, Screen, SourceInfo, T } from '@/components/ui';
import { notices } from '@/domain/data';
import { useApp } from '@/state/store';
import { colors } from '@/theme';

export default function Notices() {
  const { t } = useTranslation();
  const lang = useApp((s) => s.lang);
  const list = [...notices.notices].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Screen>
      {list.length === 0 && <Notice>{t('notices.empty')}</Notice>}
      {list.map((n) => (
        <Card key={n.id}>
          <T size={13} color={colors.muted}>
            {n.date}
          </T>
          <T weight="bold" size={18}>
            {lang === 'hi' ? n.title_hi : n.title_en}
          </T>
          <T>{lang === 'hi' ? n.body_hi : n.body_en}</T>
          <SourceInfo sources={[n.source]} verifiedOn={n.source.verified_on} />
        </Card>
      ))}
      <T size={13} color={colors.muted}>
        {t('common.authority')}
      </T>
    </Screen>
  );
}
