import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
  SafeAreaView, StatusBar, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { getTransporterMissions, markAsDelivered, fixImageUrl } from '../api';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';

// ─── Status Badge ──────────────────────────────────────────────────────────────
const STATUS_MAP = {
  shipped: { label: 'In Transit', bg: '#dbeafe', text: '#1e40af', icon: 'car' },
  processing: { label: 'Processing', bg: '#fef9c3', text: '#854d0e', icon: 'time' },
  placed: { label: 'Order Placed', bg: '#fef9c3', text: '#854d0e', icon: 'time' },
  on_way: { label: 'On The Way', bg: '#dbeafe', text: '#1e40af', icon: 'car' },
  paid: { label: 'Paid', bg: '#ede9fe', text: '#5b21b6', icon: 'card' },
  delivered: { label: 'Delivered', bg: '#dcfce7', text: '#166534', icon: 'checkmark-circle' },
};
const getStatus = (s) => STATUS_MAP[s?.toLowerCase()] || { label: s || 'Unknown', bg: '#f1f5f9', text: '#475569', icon: 'ellipse' };

function StatusBadge({ status }) {
  const s = getStatus(status);
  return (
    <View style={[chip.wrap, { backgroundColor: s.bg }]}>
      <Ionicons name={s.icon} size={11} color={s.text} />
      <Text style={[chip.label, { color: s.text }]}>{s.label}</Text>
    </View>
  );
}
const chip = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start' },
  label: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
});

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({ icon, label, value, color = '#64748b' }) {
  return (
    <View style={ir.row}>
      <View style={[ir.iconWrap, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={ir.label}>{label}</Text>
        <Text style={ir.value} numberOfLines={2}>{value || '—'}</Text>
      </View>
    </View>
  );
}
const ir = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  label: { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  value: { fontSize: 14, fontWeight: '600', color: '#0f172a', lineHeight: 20 },
});

// ─── Leaflet Map HTML ─────────────────────────────────────────────────────────
const LeafletMapHTML = (mission) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet-routing-machine@latest/dist/leaflet-routing-machine.css" />
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" rel="stylesheet" />
  <style>
    body { margin: 0; padding: 0; background: #f1f5f9; }
    #map { width: 100vw; height: 100vh; }
    .custom-leaflet-marker { background: transparent; border: none; }
    .custom-marker { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 50%; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); border: 2px solid white; color: white;}
    .pickup { background-color: #16a34a; }
    .delivery { background-color: #f97316; }
    .live-wrap { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; position: relative; }
    .live-dot { width: 12px; height: 12px; border-radius: 50%; background-color: #2563eb; position: relative; z-index: 2; border: 2px solid white; }
    .live-ping { width: 16px; height: 16px; border-radius: 50%; background-color: #3b82f6; position: absolute; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite; opacity: 0.5; z-index: 1; }
    @keyframes ping { 75%, 100% { transform: scale(2.5); opacity: 0; } }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/leaflet-routing-machine@latest/dist/leaflet-routing-machine.js"></script>
  <script>
    const map = L.map('map', { zoomControl: false }).setView([36.0, 6.4], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    const geocode = async (addr) => {
      try {
        const res = await fetch(\`https://nominatim.openstreetmap.org/search?format=json&q=\${encodeURIComponent(addr)}\`);
        const data = await res.json();
        if (data && data.length > 0) return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      } catch(e) {}
      return null;
    };

    let routingControl;
    let liveMarker;
    let routeCoords = [];

    const createIcon = (type, iconName) => {
       if (type === 'live') {
          return L.divIcon({ className: 'custom-leaflet-marker', html: \`<div class="live-wrap"><div class="live-ping"></div><div class="live-dot"></div></div>\`, iconSize: [32, 32] });
       }
       return L.divIcon({ className: 'custom-leaflet-marker', html: \`<div class="custom-marker \${type}"><span class="material-symbols-outlined" style="font-size: 18px;">\${iconName}</span></div>\`, iconSize: [32, 32] });
    };

    const initMap = async () => {
      let pCoords = await geocode("${mission.pickup_address || mission.pickup || 'Batna, Algeria'}");
      let dCoords = await geocode("${mission.shipping_address || mission.delivery || 'Constantine, Algeria'}");
      if(!pCoords) pCoords = [35.55597, 6.17414];
      if(!dCoords) dCoords = [36.365, 6.61472];

      routingControl = L.Routing.control({
        waypoints: [ L.latLng(pCoords[0], pCoords[1]), L.latLng(dCoords[0], dCoords[1]) ],
        lineOptions: { styles: [{ color: '#16a34a', opacity: 0.8, weight: 5 }] },
        show: false, addWaypoints: false, routeWhileDragging: false, fitSelectedRoutes: true,
        createMarker: function(i, wp, nWps) {
          if (i === 0) return L.marker(wp.latLng, { icon: createIcon('pickup', 'warehouse') });
          if (i === nWps - 1) return L.marker(wp.latLng, { icon: createIcon('delivery', 'sports_score') });
        }
      }).addTo(map);

      routingControl.on('routesfound', function(e) {
        if (!routeCoords.length) {
          routeCoords = e.routes[0].coordinates;
          const dist = (e.routes[0].summary.totalDistance / 1000).toFixed(1);
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'DISTANCE', value: dist }));
        }
      });
    };

    initMap();

    window.updateLocation = function(lat, lng, speed, isTracking) {
      if (!liveMarker) {
         liveMarker = L.marker([lat, lng], { icon: createIcon('live'), zIndexOffset: 1000 }).addTo(map);
      } else {
         liveMarker.setLatLng([lat, lng]);
      }
      
      if (isTracking && routeCoords.length > 0) {
         let currentLatLng = L.latLng(lat, lng);
         let minD = Infinity; let minI = 0;
         routeCoords.forEach((c, i) => {
            let d = L.latLng(c).distanceTo(currentLatLng);
            if (d < minD) { minD = d; minI = i; }
         });
         let distMeters = 0;
         for (let i = minI; i < routeCoords.length - 1; i++) {
            distMeters += L.latLng(routeCoords[i]).distanceTo(L.latLng(routeCoords[i+1]));
         }
         let distKm = (distMeters / 1000).toFixed(1);
         window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'UPDATE', speed: speed, distance: distKm }));
         
         const dest = routeCoords[routeCoords.length - 1];
         map.fitBounds(L.latLngBounds(currentLatLng, dest), { padding: [50, 50], maxZoom: 14 });
      } else {
         map.panTo([lat, lng]);
      }
    };
  </script>
</body>
</html>
`;

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function TransporterMissions({ navigation }) {
  const [mission, setMission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Status & Tracking
  const [currentStatus, setCurrentStatus] = useState('placed');
  const [distanceLeft, setDistanceLeft] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [locationError, setLocationError] = useState(false);

  const webviewRef = useRef(null);

  const fetchMissions = useCallback(async () => {
    try {
      const data = await getTransporterMissions();
      const active = (Array.isArray(data) ? data : []).find(m => m.status?.toLowerCase() !== 'delivered');
      if (active) {
        setMission(active);
        setCurrentStatus(active.status === 'shipped' ? 'on_way' : 'placed');
      } else {
        setMission(null);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to load missions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchMissions(); }, []);

  // Geolocation Tracking
  useEffect(() => {
    if (!mission) return;

    let sub = null;
    const startTracking = async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError(true);
        return;
      }
      setLocationError(false);
      sub = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 3000,
        distanceInterval: 10
      }, (loc) => {
        const { latitude, longitude, speed: rawSpeed } = loc.coords;
        const spd = rawSpeed && rawSpeed > 0 ? Math.round(rawSpeed * 3.6) : 0;

        // Pass data to webview map
        if (webviewRef.current) {
          webviewRef.current.injectJavaScript(`window.updateLocation(${latitude}, ${longitude}, ${spd}, ${currentStatus === 'on_way'}); true;`);
        }
      });
    };
    startTracking();
    return () => { if (sub) sub.remove(); };
  }, [mission, currentStatus]);

  const handleUpdateStatus = async (newStatus) => {
    if (newStatus === 'delivered' && mission) {
      Alert.alert('Confirm', 'Mark as Delivered?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes', onPress: async () => {
            try {
              await markAsDelivered(mission.id);
              setCurrentStatus('delivered');
              Alert.alert('Success', 'Mission delivered!');
            } catch (e) {
              Alert.alert('Error', e?.response?.data?.error || 'Failed to update');
            }
          }
        }
      ]);
    } else {
      setCurrentStatus(newStatus);
      if (newStatus === 'placed' && webviewRef.current) {
        setSpeed(0);
      }
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading your missions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchMissions(); }}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {mission ? (
          <View style={styles.container}>
            {/* ── Mission Details Card ── */}
            <View style={card.wrap}>
              {/* Product Image */}
              <Image
                source={{ uri: fixImageUrl(mission.product_image) }}
                style={card.image}
                resizeMode="cover"
              />
              <View style={card.inner}>
                <View style={card.header}>
                  <View>
                    <Text style={card.id}>Order #ORD-{mission.id}</Text>
                    <View style={{ marginTop: 8 }}><StatusBadge status={currentStatus} /></View>
                  </View>
                  <Text style={card.fee}>{mission.total_amount} DZD</Text>
                </View>
                <View style={card.divider} />
                <InfoRow icon="person-outline" label="Farmer / Pickup" value={mission.farmer_name || 'Agri Farmer'} color="#16a34a" />
                <InfoRow icon="location-outline" label="Buyer / Delivery" value={mission.buyer_name || 'Market Buyer'} color="#f59e0b" />
                <InfoRow icon="cube-outline" label="Product" value={mission.product_name || 'Agri Product'} color="#7c3aed" />
              </View>
            </View>

            {/* ── Map Container ── */}
            <View style={styles.mapWrap}>
              <WebView
                ref={webviewRef}
                source={{ html: LeafletMapHTML(mission) }}
                style={styles.webview}
                onMessage={(event) => {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data.type === 'DISTANCE') setDistanceLeft(data.value);
                  if (data.type === 'UPDATE') {
                    setSpeed(data.speed);
                    setDistanceLeft(data.distance);
                  }
                }}
                scrollEnabled={false}
                javaScriptEnabled={true}
                originWhitelist={['*']}
              />

              {/* Live Tracking Overlay */}
              <View style={styles.overlay}>
                <View style={styles.overlayHeader}>
                  <View style={[styles.pulseDot, currentStatus === 'delivered' && { backgroundColor: '#94a3b8' }]} />
                  <Text style={styles.overlayTitle}>Live Tracking</Text>
                </View>
                {locationError ? (
                  <Text style={styles.errorText}>GPS access denied. Enable permissions.</Text>
                ) : (
                  <>
                    <View style={styles.overlayRow}>
                      <Text style={styles.overlayLabel}>Speed</Text>
                      <Text style={styles.overlayVal}>{currentStatus === 'delivered' ? 0 : speed} km/h</Text>
                    </View>
                    <View style={styles.overlayRow}>
                      <Text style={styles.overlayLabel}>Distance Left</Text>
                      <Text style={styles.overlayVal}>{currentStatus === 'delivered' ? 0 : distanceLeft} km</Text>
                    </View>
                    <View style={styles.progressBar}>
                      <View style={[styles.progressFill, { width: currentStatus === 'delivered' ? '100%' : currentStatus === 'on_way' ? '65%' : '10%' }]} />
                    </View>
                  </>
                )}
              </View>
            </View>

            {/* ── Status Update Buttons ── */}
            <View style={styles.statusBox}>
              <Text style={styles.statusBoxTitle}>Select Current Status</Text>
              <View style={styles.statusGrid}>
                {['placed', 'on_way', 'delivered'].map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={[styles.statusBtn, currentStatus === status && styles.statusBtnActive]}
                    onPress={() => handleUpdateStatus(status)}
                  >
                    <Text style={[styles.statusBtnText, currentStatus === status && styles.statusBtnTextActive]}>
                      {status === 'placed' ? 'Order Placed' : status === 'on_way' ? 'On the Way' : 'Delivered'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyAll}>
            <Ionicons name="car-outline" size={72} color="#e2e8f0" />
            <Text style={styles.emptyTitle}>No Missions Yet</Text>
            <Text style={styles.emptyText}>You haven't been assigned to any missions. Browse the Requests tab.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  scroll: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: '#64748b', fontSize: 14, fontWeight: '600' },
  container: { gap: 16 },

  // Empty States
  emptyAll: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#334155' },
  emptyText: { fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 20, maxWidth: 280 },

  // Map Wrap
  mapWrap: { height: 380, borderRadius: 20, overflow: 'hidden', backgroundColor: '#e2e8f0', borderWidth: 1, borderColor: '#e2e8f0', position: 'relative' },
  webview: { flex: 1 },
  overlay: { position: 'absolute', top: 16, left: 16, backgroundColor: 'rgba(255,255,255,0.95)', padding: 16, borderRadius: 16, width: 220, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 4 },
  overlayHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  pulseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#22c55e' },
  overlayTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  errorText: { fontSize: 12, color: '#dc2626', fontWeight: '500' },
  overlayRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  overlayLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  overlayVal: { fontSize: 13, color: '#0f172a', fontWeight: '800' },
  progressBar: { height: 6, backgroundColor: '#e2e8f0', borderRadius: 3, marginTop: 8, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: Colors.primary },

  // Status Box
  statusBox: { backgroundColor: '#fff', borderRadius: 20, padding: 18, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  statusBoxTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 14 },
  statusGrid: { gap: 10 },
  statusBtn: { backgroundColor: '#f8fafc', paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  statusBtnActive: { backgroundColor: Colors.primary + '10', borderColor: Colors.primary },
  statusBtnText: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  statusBtnTextActive: { color: Colors.primary, fontWeight: '800' }
});

const card = StyleSheet.create({
  wrap: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  image: { width: '100%', height: 140 },
  inner: { padding: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  id: { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: -0.3 },
  fee: { fontSize: 16, fontWeight: '900', color: Colors.primary },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginBottom: 16 },
});
