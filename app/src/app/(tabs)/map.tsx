import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { computeLayout, LegendMarker, SchematicMap } from '@/components/SchematicMap';
import { Row, T, useLineName, useStationName } from '@/components/ui';
import { stationsFile } from '@/domain/data';
import { colors, minTap, radius, space } from '@/theme';

const SCALES = [0.5, 0.65, 0.8, 1, 1.25, 1.5];

export default function MapScreen() {
  const { t } = useTranslation();
  const name = useStationName();
  const lineName = useLineName();
  const { width: winW } = useWindowDimensions();
  const layout = useMemo(computeLayout, []);
  const [scaleIdx, setScaleIdx] = useState(2);
  const scale = SCALES[scaleIdx];
  const hRef = useRef<ScrollViewInstance>(null);
  const vRef = useRef<ScrollViewInstance>(null);

  // Start centred on the crossing point, where the open section begins.
  const focus = () => {
    hRef.current?.scrollTo({ x: Math.max(0, layout.cross.x * scale - winW * 0.55), animated: false });
    vRef.current?.scrollTo({ y: Math.max(0, layout.cross.y * scale - 80), animated: false });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.banner}>
        <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
        <T size={13} color={colors.muted} style={{ flex: 1 }}>
          {t('map.schematic')}
        </T>
      </View>

      <ScrollView ref={vRef} style={{ flex: 1 }} onLayout={focus}>
        <ScrollView ref={hRef} horizontal>
          <SchematicMap
            scale={scale}
            name={name}
            lineName={lineName}
            onStationPress={(id) => router.push({ pathname: '/station/[id]', params: { id } })}
          />
        </ScrollView>
      </ScrollView>

      <View style={styles.zoom}>
        <Pressable
          onPress={() => setScaleIdx((i) => Math.min(SCALES.length - 1, i + 1))}
          accessibilityRole="button"
          accessibilityLabel={t('map.zoomIn')}
          style={styles.zoomBtn}
        >
          <Ionicons name="add" size={26} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setScaleIdx((i) => Math.max(0, i - 1))} accessibilityRole="button" accessibilityLabel={t('map.zoomOut')} style={styles.zoomBtn}>
          <Ionicons name="remove" size={26} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.legend}>
        <Row style={{ flexWrap: 'wrap', columnGap: space.lg, rowGap: 0 }}>
          <Row>
            <LegendMarker kind="open" />
            <T size={13}>{t('map.legendOperational')}</T>
          </Row>
          <Row>
            <LegendMarker kind="closed" />
            <T size={13}>{t('map.legendNotOperational')}</T>
          </Row>
          <Row>
            <LegendMarker kind="interchange" />
            <T size={13}>{t('map.legendInterchange')}</T>
          </Row>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={12} color={colors.muted} style={{ flex: 1 }}>
            {t('common.source')}: Gazette S.O. 3587(E), PIB 2207030 · {t('common.lastVerified')}: {stationsFile.verified_on}
          </T>
          <Pressable onPress={() => router.push('/geo-map')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingLeft: space.sm }}>
            <T size={14} weight="bold" color={colors.primary}>
              {t('map.geoMap')} ›
            </T>
          </Pressable>
        </Row>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: colors.neutralBg },
  zoom: { position: 'absolute', right: space.lg, top: 56, gap: space.sm },
  zoomBtn: {
    width: minTap,
    height: minTap,
    borderRadius: radius,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  legend: { backgroundColor: colors.card, paddingHorizontal: space.lg, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 2 },
});
