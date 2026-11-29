import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { Confidence, LineId, Source, Station, StationStatus } from '@/domain/schemas';
import { getLine } from '@/domain/data';
import { useApp } from '@/state/store';
import { colors, lineColors, minTap, radius, space, statusTone } from '@/theme';

/* ---------- text ---------- */

type TProps = TextProps & { weight?: 'regular' | 'bold'; size?: number; color?: string };

/** Text that switches to Noto Sans Devanagari when the UI language is Hindi. */
export function T({ weight = 'regular', size = 16, color = colors.text, style, ...rest }: TProps) {
  const lang = useApp((s) => s.lang);
  const base: TextStyle =
    lang === 'hi'
      ? { fontFamily: weight === 'bold' ? 'NotoSansDevanagari_700Bold' : 'NotoSansDevanagari_400Regular' }
      : { fontWeight: weight === 'bold' ? '700' : '400' };
  return <Text {...rest} style={[base, { fontSize: size, color, lineHeight: Math.round(size * 1.45) }, style]} />;
}

/* ---------- names ---------- */

export function useStationName() {
  const lang = useApp((s) => s.lang);
  return (s: Pick<Station, 'name_en' | 'name_hi'> | undefined) =>
    !s ? '' : (lang === 'hi' ? s.name_hi.value : null) ?? s.name_en.value ?? s.name_hi.value ?? '';
}

export function useLineName() {
  const lang = useApp((s) => s.lang);
  return (id: LineId) => {
    const l = getLine(id);
    return (lang === 'hi' ? l.name_hi.value : null) ?? l.name_en.value ?? id;
  };
}

/* ---------- layout ---------- */

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={[{ padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 }, style]}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <T weight="bold" size={14} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {children}
    </T>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

/* ---------- badges ---------- */

export function StatusBadge({ status, short = true }: { status: StationStatus; short?: boolean }) {
  const { t } = useTranslation();
  const tone = statusTone(status);
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]} accessibilityLabel={t(`status.${status}`)}>
      <Ionicons name={tone.icon} size={14} color={tone.fg} />
      <T size={13} weight="bold" color={tone.fg}>
        {short ? t(`statusShort.${status}`) : t(`status.${status}`)}
      </T>
    </View>
  );
}

export function LineChip({ line, label }: { line: LineId; label?: string }) {
  const lineName = useLineName();
  return (
    <View style={[styles.badge, { backgroundColor: lineColors[line] }]}>
      <T size={13} weight="bold" color="#fff">
        {label ?? lineName(line)}
      </T>
    </View>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  const { t } = useTranslation();
  if (confidence === 'VERIFIED') return null;
  const provisional = confidence === 'PROVISIONAL';
  return (
    <View style={[styles.badge, { backgroundColor: provisional ? colors.warnBg : colors.neutralBg }]}>
      <Ionicons name={provisional ? 'alert-circle-outline' : 'help-circle-outline'} size={14} color={provisional ? colors.warn : colors.muted} />
      <T size={13} weight="bold" color={provisional ? colors.warn : colors.muted}>
        {provisional ? t('common.provisional') : t('common.unverified')}
      </T>
    </View>
  );
}

/* ---------- source footer ---------- */

/** Every data screen shows its source and last-verified date. */
export function SourceInfo({ sources, verifiedOn }: { sources: (Source | null | undefined)[]; verifiedOn: string }) {
  const { t } = useTranslation();
  const unique = dedupeSources(sources);
  return (
    <View style={styles.source}>
      <T size={13} weight="bold" color={colors.muted}>
        {unique.length > 1 ? t('common.sources') : t('common.source')}
      </T>
      {unique.map((s) => (
        <Pressable
          key={s.source_url + String(s.page ?? '')}
          onPress={() => Linking.openURL(s.source_url)}
          accessibilityRole="link"
          accessibilityHint={t('common.openSource')}
          style={{ paddingVertical: space.xs }}
        >
          <T size={13} color={colors.primary} style={{ textDecorationLine: 'underline' }}>
            {s.publisher}: {s.source_title}
            {s.page !== undefined ? ` (${t('common.page', { page: s.page })})` : ''}
          </T>
          <T size={12} color={colors.muted}>
            {t('common.published')} {s.publication_date}
          </T>
        </Pressable>
      ))}
      <T size={12} color={colors.muted}>
        {t('common.lastVerified')}: {verifiedOn}
      </T>
    </View>
  );
}

export function dedupeSources(sources: (Source | null | undefined)[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const s of sources) {
    if (!s) continue;
    const k = s.source_url + '|' + String(s.page ?? '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

/* ---------- controls ---------- */

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const primary = variant === 'primary';
  const fg = primary ? colors.primaryText : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        primary ? { backgroundColor: colors.primary } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.8 },
      ]}
    >
      {icon && <Ionicons name={icon} size={20} color={fg} />}
      <T weight="bold" color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: colors.primary }]}
          >
            <T weight="bold" size={14} color={active ? colors.primaryText : colors.text} style={{ textAlign: 'center' }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ListRow({ children, onPress, accessibilityLabel }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.listRow, pressed && onPress && { backgroundColor: colors.neutralBg }]}
    >
      {children}
      {onPress && <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
    </Pressable>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  const warn = tone === 'warn';
  return (
    <View style={[styles.notice, { backgroundColor: warn ? colors.warnBg : colors.neutralBg }]}>
      <Ionicons name={warn ? 'warning-outline' : 'information-circle-outline'} size={20} color={warn ? colors.warn : colors.muted} />
      <T size={14} color={warn ? colors.warn : colors.text} style={{ flex: 1 }}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: space.lg, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, alignSelf: 'flex-start' },
  source: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: space.md, marginTop: space.sm, gap: 2 },
  button: { minHeight: minTap, borderRadius: radius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  segmented: { flexDirection: 'row', backgroundColor: colors.neutralBg, borderRadius: radius, padding: 3, gap: 3 },
  segment: { flex: 1, minHeight: 44, borderRadius: radius - 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  listRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.lg, backgroundColor: colors.card },
  notice: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius, alignItems: 'flex-start' },
});
