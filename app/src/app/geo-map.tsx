import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { ConfidenceBadge, Row, SourceInfo, T, useStationName } from '@/components/ui';
import { coordinates, getStation } from '@/domain/data';
import { colors, lineColors, space } from '@/theme';

export default function GeoMap() {
  const { t } = useTranslation();
  const name = useStationName();
  const [perm] = Location.useForegroundPermissions();
  const mapped = coordinates.features.filter((f) => f.geometry !== null);
  const missing = coordinates.features.length - mapped.length;

  const lats = mapped.map((f) => f.geometry!.coordinates[1]);
  const lons = mapped.map((f) => f.geometry!.coordinates[0]);
  const region = mapped.length
    ? {
        latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
        longitude: (Math.min(...lons) + Math.max(...lons)) / 2,
        latitudeDelta: Math.max(0.02, (Math.max(...lats) - Math.min(...lats)) * 1.6),
        longitudeDelta: Math.max(0.02, (Math.max(...lons) - Math.min(...lons)) * 1.6),
      }
    : { latitude: 23.2599, longitude: 77.4126, latitudeDelta: 0.15, longitudeDelta: 0.15 }; // Bhopal city centre, used only to frame an empty map

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <MapView style={{ flex: 1 }} initialRegion={region} toolbarEnabled={false} showsUserLocation={!!perm?.granted} showsMyLocationButton={!!perm?.granted}>
        {mapped.map((f) => {
          const s = getStation(f.properties.station_id);
          if (!s) return null;
          return (
            <Marker
              key={s.id}
              coordinate={{ latitude: f.geometry!.coordinates[1], longitude: f.geometry!.coordinates[0] }}
              title={name(s)}
              description={`${t(`statusShort.${s.status}`)} · ${t('common.provisional')}`}
              pinColor={lineColors[s.lines[0].line]}
              onCalloutPress={() => router.push({ pathname: '/station/[id]', params: { id: s.id } })}
            />
          );
        })}
      </MapView>
      <View style={styles.attribution} pointerEvents="none">
        <T size={11} color={colors.text}>
          {t('geo.attribution')}
        </T>
      </View>
      <View style={styles.panel}>
        <Row>
          <ConfidenceBadge confidence="PROVISIONAL" />
        </Row>
        <T size={13}>{t('geo.note')}</T>
        {missing > 0 && (
          <T size={13} color={colors.muted}>
            {t('geo.missing', { count: missing })}
          </T>
        )}
        <SourceInfo sources={mapped.slice(0, 1).map((f) => f.properties.source)} verifiedOn={coordinates.metadata.verified_on} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  attribution: { position: 'absolute', right: 6, top: 6, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  panel: { backgroundColor: colors.card, padding: space.lg, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
