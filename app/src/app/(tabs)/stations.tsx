import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { LineChip, ListRow, Segmented, StatusBadge, T, useStationName } from '@/components/ui';
import { stations, stationsFile } from '@/domain/data';
import { searchStations } from '@/domain/search';
import { useApp } from '@/state/store';
import { colors, minTap, radius, space } from '@/theme';

export default function Stations() {
  const { t } = useTranslation();
  const lang = useApp((s) => s.lang);
  const name = useStationName();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'op'>('all');

  const data = useMemo(() => {
    const base = filter === 'op' ? stations.filter((s) => s.status === 'OPERATIONAL') : stations;
    return searchStations(base, q);
  }, [q, filter]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, gap: space.md }}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('stations.searchPlaceholder')}
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={styles.input}
            accessibilityLabel={t('common.search')}
          />
        </View>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `${t('stations.all')} (${stations.length})` },
            { value: 'op', label: `${t('stations.operationalOnly')} (${stations.filter((s) => s.status === 'OPERATIONAL').length})` },
          ]}
        />
      </View>
      <FlatList
        data={data}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
        ListEmptyComponent={
          <T color={colors.muted} style={{ padding: space.lg }}>
            {t('stations.noResults', { q })}
          </T>
        }
        ListFooterComponent={
          <T size={12} color={colors.muted} style={{ padding: space.lg }}>
            {t('common.source')}: Gazette of India S.O. 3587(E); PIB 2207030 · {t('common.lastVerified')}: {stationsFile.verified_on}
          </T>
        }
        renderItem={({ item }) => {
          const other = lang === 'hi' ? item.name_en.value : item.name_hi.value;
          return (
            <ListRow onPress={() => router.push({ pathname: '/station/[id]', params: { id: item.id } })} accessibilityLabel={name(item)}>
              <View style={{ flex: 1, gap: 4 }}>
                <T weight="bold" size={17}>
                  {name(item)}
                </T>
                {other && (
                  <T size={14} color={colors.muted}>
                    {other}
                  </T>
                )}
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {item.lines.map((m) => (
                    <LineChip key={m.line} line={m.line} />
                  ))}
                  <StatusBadge status={item.status} />
                </View>
              </View>
            </ListRow>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, minHeight: minTap, fontSize: 17, color: colors.text },
});
