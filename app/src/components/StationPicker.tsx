import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getStation, stations } from '@/domain/data';
import { searchStations } from '@/domain/search';
import { colors, minTap, radius, space } from '@/theme';
import { LineChip, StatusBadge, T, useStationName } from './ui';

/** Searchable station selector. Shows every station; non-operational ones are labelled, not hidden. */
export function StationPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const name = useStationName();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const results = useMemo(() => searchStations(stations, q), [q]);
  const selected = value ? getStation(value) : undefined;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected ? name(selected) : t('home.choose')}`}
        style={({ pressed }) => [styles.field, pressed && { backgroundColor: colors.neutralBg }]}
      >
        <View style={{ flex: 1 }}>
          <T size={13} color={colors.muted}>
            {label}
          </T>
          <T weight="bold" size={17} color={selected ? colors.text : colors.muted}>
            {selected ? name(selected) : t('home.choose')}
          </T>
        </View>
        <Ionicons name="chevron-down" size={20} color={colors.muted} />
      </Pressable>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <T weight="bold" size={18} style={{ flex: 1 }}>
              {label}
            </T>
            <Pressable onPress={() => setOpen(false)} accessibilityRole="button" style={styles.cancel}>
              <T weight="bold" color={colors.primary}>
                {t('common.cancel')}
              </T>
            </Pressable>
          </View>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color={colors.muted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('stations.searchPlaceholder')}
              placeholderTextColor={colors.muted}
              autoFocus
              autoCorrect={false}
              style={styles.input}
              accessibilityLabel={t('common.search')}
            />
          </View>
          <FlatList
            data={results}
            keyExtractor={(s) => s.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <T color={colors.muted} style={{ padding: space.lg }}>
                {t('stations.noResults', { q })}
              </T>
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.id);
                  setOpen(false);
                  setQ('');
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.neutralBg }, item.id === value && { backgroundColor: '#E8F0FB' }]}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <T weight="bold">{name(item)}</T>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {item.lines.map((m) => (
                      <LineChip key={m.line} line={m.line} />
                    ))}
                    <StatusBadge status={item.status} />
                  </View>
                </View>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 64,
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.md },
  cancel: { minHeight: minTap, justifyContent: 'center', paddingHorizontal: space.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    margin: space.lg,
    paddingHorizontal: space.md,
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, minHeight: minTap, fontSize: 17, color: colors.text },
  item: {
    minHeight: 64,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    justifyContent: 'center',
  },
});
