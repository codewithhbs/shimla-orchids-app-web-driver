import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { decodePolyline } from '../lib/format';
import { useGlide } from '../hooks/useGlide';
import { haptic } from '../lib/haptics';
import { colors, shadow } from '../theme';

// Android rasterises custom marker views; let it draw once, then freeze (big perf win while gliding)
function useSettled(ms = 600) {
  const [tracking, setTracking] = useState(true);
  useEffect(() => { const t = setTimeout(() => setTracking(false), ms); return () => clearTimeout(t); }, [ms]);
  return tracking;
}

// Only this component re-renders while the rider glides
const RiderMarker = memo(({ target }) => {
  const p = useGlide(target);
  const tracking = useSettled();
  if (!p) return null;
  return (
    <Marker coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }} flat rotation={p.rot} tracksViewChanges={tracking} zIndex={10}>
      <View style={styles.rider}><MaterialCommunityIcons name="navigation" size={20} color="#fff" /></View>
    </Marker>
  );
});

const HomeMarker = memo(({ dest }) => {
  const tracking = useSettled();
  return (
    <Marker coordinate={{ latitude: dest.lat, longitude: dest.lng }} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={tracking}>
      <View style={styles.pin}><Ionicons name="home" size={16} color="#fff" /></View>
      <View style={styles.pinTail} />
    </Marker>
  );
});

// Rider + home markers and route. Camera follows the rider until the user pans; then a re-center
// button appears. `interactive=false` = static preview card.
export const TrackMap = memo(({ driver, dest, polyline, style, interactive = true, bottomInset = 220 }) => {
  const ref = useRef(null);
  const [follow, setFollow] = useState(true);
  const coords = polyline ? decodePolyline(polyline) : [];

  const fit = useCallback((animated = true) => {
    const pts = [driver, dest].filter(Boolean).map((p) => ({ latitude: p.lat, longitude: p.lng }));
    if (pts.length > 1) ref.current?.fitToCoordinates(pts, { edgePadding: { top: 110, bottom: bottomInset, left: 70, right: 70 }, animated });
    else if (pts.length) ref.current?.animateCamera({ center: pts[0], zoom: 16 }, { duration: animated ? 600 : 0 });
  }, [driver?.lat, driver?.lng, dest?.lat, dest?.lng, bottomInset]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (follow) fit(); }, [fit, follow]);

  const start = driver || dest || { lat: 28.7041, lng: 77.1025 };
  return (
    <View style={style}>
      <MapView ref={ref} style={StyleSheet.absoluteFill} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{ latitude: start.lat, longitude: start.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        onPanDrag={interactive ? () => follow && setFollow(false) : undefined}
        scrollEnabled={interactive} zoomEnabled={interactive} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false} showsCompass={false}>
        {coords.length > 1 && <Polyline coordinates={coords} strokeColor={colors.primary} strokeWidth={5} lineCap="round" lineJoin="round" />}
        {dest && <HomeMarker dest={dest} />}
        {driver && <RiderMarker target={driver} />}
      </MapView>
      {interactive && !follow && (
        <Pressable onPress={() => { haptic.tap(); setFollow(true); }} style={[styles.recenter, { bottom: bottomInset - 50 }]} accessibilityLabel="Re-center map">
          <Ionicons name="locate" size={22} color={colors.primary} />
        </Pressable>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  rider: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow(2) },
  pin: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  pinTail: { alignSelf: 'center', width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.red, marginTop: -2 },
  recenter: { position: 'absolute', right: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow(2) },
});
