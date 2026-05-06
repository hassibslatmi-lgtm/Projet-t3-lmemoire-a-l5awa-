import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl, Linking,
  SafeAreaView, StatusBar, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { getTransporterMissions, markAsDelivered } from '../api';

// ─── Status helpers ────────────────────────────────────────────────────────────
const STATUS_MAP = {
  shipped:    { label: 'In Transit',  bg: '#dbeafe', text: '#1e40af', icon: 'car'              },
  processing: { label: 'Processing',  bg: '#fef9c3', text: '#854d0e', icon: 'time'             },
  paid:       { label: 'Paid',        bg: '#ede9fe', text: '#5b21b6', icon: 'card'             },
  delivered:  { label: 'Delivered',   bg: '#dcfce7', text: '#166534', icon: 'checkmark-circle' },
};
const getStatus = (s) => STATUS_MAP[s?.toLowerCase()] || { label: s || 'Unknown', bg: '#f1f5f9', text: '#475569', icon: 'ellipse' };

// ─── Status Badge ──────────────────────────────────────────────────────────────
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
  wrap:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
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
  row:      { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  label:    { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  value:    { fontSize: 14, fontWeight: '600', color: '#0f172a', lineHeight: 20 },
});

// ─── Mission Card ─────────────────────────────────────────────────────────────
function MissionCard({ mission, onDeliver, delivering, onNavigate }) {
  const isDelivered = mission.status?.toLowerCase() === 'delivered';

  const openMaps = () => {
    const q = encodeURIComponent(mission.shipping_address || '');
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
  };

  return (
    <View style={card.wrap}>
      {/* ── Card Header ── */}
      <View style={card.header}>
        <View style={{ flex: 1 }}>
          <Text style={card.id}>Order #ORD-{mission.id}</Text>
          <View style={{ marginTop: 6 }}>
            <StatusBadge status={mission.status} />
          </View>
        </View>
        <TouchableOpacity style={card.mapBtn} onPress={openMaps} activeOpacity={0.7}>
          <Ionicons name="navigate" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── Divider ── */}
      <View style={card.divider} />

      {/* ── Route ── */}
      <View style={card.routeWrap}>
        <View style={card.routeRow}>
          <View style={[card.routeDot, { backgroundColor: Colors.primary }]} />
          <View style={{ flex: 1 }}>
            <Text style={card.routeLabel}>Pickup — Farmer</Text>
            <Text style={card.routeValue}>{mission.farmer_name || 'Agri Farmer'}</Text>
            <Text style={card.routeAddress} numberOfLines={1}>{mission.farmer_address || 'Address on file'}</Text>
          </View>
        </View>
        <View style={card.routeLine} />
        <View style={card.routeRow}>
          <View style={[card.routeDot, { backgroundColor: '#f59e0b' }]} />
          <View style={{ flex: 1 }}>
            <Text style={card.routeLabel}>Delivery — Buyer</Text>
            <Text style={card.routeValue}>{mission.buyer_name || 'Market Buyer'}</Text>
            <Text style={card.routeAddress} numberOfLines={2}>{mission.shipping_address || 'Address on file'}</Text>
          </View>
        </View>
      </View>

      <View style={card.divider} />

      {/* ── Order Details ── */}
      <InfoRow icon="cube-outline"    label="Product"    value={mission.product_name || mission.items?.map(i => i.product_name).join(', ')} color="#7c3aed" />
      <InfoRow icon="scale-outline"   label="Quantity"   value={mission.total_quantity ? `${mission.total_quantity} units` : null}          color="#0891b2" />
      <InfoRow icon="calendar-outline" label="Order Date" value={mission.created_at ? new Date(mission.created_at).toLocaleString() : null}  color="#64748b" />
      <InfoRow icon="cash-outline"    label="Amount"     value={mission.total_amount ? `${parseFloat(mission.total_amount).toLocaleString()} DZD` : null} color="#16a34a" />

      {/* ── Actions ── */}
      <View style={card.actions}>
        <TouchableOpacity style={card.detailBtn} onPress={onNavigate} activeOpacity={0.7}>
          <Ionicons name="eye-outline" size={18} color={Colors.primary} />
          <Text style={[card.detailBtnText, { color: Colors.primary }]}>Full Details</Text>
        </TouchableOpacity>

        {!isDelivered ? (
          <TouchableOpacity
            style={[card.deliverBtn, delivering && { opacity: 0.6 }]}
            onPress={onDeliver}
            disabled={delivering}
            activeOpacity={0.8}
          >
            {delivering ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-done" size={18} color="#fff" />
                <Text style={card.deliverBtnText}>Mark as Delivered</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <View style={card.completedBadge}>
            <Ionicons name="checkmark-circle" size={18} color="#166534" />
            <Text style={card.completedText}>Delivered</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const card = StyleSheet.create({
  wrap:          { backgroundColor: '#fff', borderRadius: 20, padding: 18, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  header:        { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  id:            { fontSize: 18, fontWeight: '900', color: '#0f172a', letterSpacing: -0.3 },
  mapBtn:        { width: 44, height: 44, borderRadius: 12, backgroundColor: Colors.primary + '18', alignItems: 'center', justifyContent: 'center' },
  divider:       { height: 1, backgroundColor: '#f1f5f9', marginBottom: 16 },
  routeWrap:     { marginBottom: 16, paddingLeft: 4 },
  routeRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  routeDot:      { width: 12, height: 12, borderRadius: 6, marginTop: 4, flexShrink: 0 },
  routeLine:     { width: 2, height: 20, backgroundColor: '#e2e8f0', marginLeft: 5, marginVertical: 4 },
  routeLabel:    { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 },
  routeValue:    { fontSize: 14, fontWeight: '700', color: '#0f172a', marginTop: 1 },
  routeAddress:  { fontSize: 12, color: '#64748b', marginTop: 1 },
  actions:       { flexDirection: 'row', gap: 10, marginTop: 4 },
  detailBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.primary + '50', backgroundColor: Colors.primary + '08' },
  detailBtnText: { fontSize: 13, fontWeight: '800' },
  deliverBtn:    { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 12, backgroundColor: '#16a34a' },
  deliverBtnText:{ fontSize: 13, fontWeight: '800', color: '#fff' },
  completedBadge:{ flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 12, backgroundColor: '#dcfce7' },
  completedText: { fontSize: 13, fontWeight: '800', color: '#166534' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function TransporterMissions({ navigation }) {
  const [missions, setMissions]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deliveringId, setDeliveringId] = useState(null);

  // Only show the single active (non-delivered) mission at the top
  const activeMission  = missions.find(m => m.status?.toLowerCase() !== 'delivered');
  const pastMissions   = missions.filter(m => m.status?.toLowerCase() === 'delivered');

  const fetchMissions = useCallback(async () => {
    try {
      const data = await getTransporterMissions();
      setMissions(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', 'Failed to load missions. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchMissions(); }, []);

  const handleDeliver = async (mission) => {
    Alert.alert(
      'Confirm Delivery',
      `Are you sure you want to mark Order #ORD-${mission.id} as Delivered?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Delivered',
          style: 'default',
          onPress: async () => {
            setDeliveringId(mission.id);
            try {
              await markAsDelivered(mission.id);
              // Optimistically update status in local state
              setMissions(prev =>
                prev.map(m => m.id === mission.id ? { ...m, status: 'delivered' } : m)
              );
              Alert.alert('✅ Success', `Order #ORD-${mission.id} has been marked as Delivered!`);
            } catch (e) {
              Alert.alert('Error', e?.response?.data?.error || 'Failed to update status. Please try again.');
            } finally {
              setDeliveringId(null);
            }
          },
        },
      ]
    );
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
        {/* ── Active Mission Section ── */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionDot} />
          <Text style={styles.sectionTitle}>Active Mission</Text>
          <Text style={styles.sectionSub}>(Pull to refresh)</Text>
        </View>

        {activeMission ? (
          <MissionCard
            mission={activeMission}
            onDeliver={() => handleDeliver(activeMission)}
            delivering={deliveringId === activeMission.id}
            onNavigate={() => navigation.navigate('MissionDetails', { missionId: activeMission.id })}
          />
        ) : (
          <View style={styles.emptyActive}>
            <Ionicons name="checkmark-done-circle" size={56} color="#bbf7d0" />
            <Text style={styles.emptyTitle}>All caught up!</Text>
            <Text style={styles.emptyText}>No active missions right now. Browse the Requests tab to accept a new one.</Text>
            <TouchableOpacity
              style={styles.browseBtn}
              onPress={() => navigation.navigate('Requests')}
              activeOpacity={0.8}
            >
              <Ionicons name="list" size={16} color="#fff" />
              <Text style={styles.browseBtnText}>Browse Available Missions</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Completed Missions History ── */}
        {pastMissions.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 8 }]}>
              <View style={[styles.sectionDot, { backgroundColor: '#16a34a' }]} />
              <Text style={styles.sectionTitle}>Completed</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{pastMissions.length}</Text>
              </View>
            </View>
            {pastMissions.map(m => (
              <MissionCard
                key={m.id}
                mission={m}
                onDeliver={() => {}}
                delivering={false}
                onNavigate={() => navigation.navigate('MissionDetails', { missionId: m.id })}
              />
            ))}
          </>
        )}

        {missions.length === 0 && (
          <View style={styles.emptyAll}>
            <Ionicons name="car-outline" size={72} color="#e2e8f0" />
            <Text style={styles.emptyTitle}>No Missions Yet</Text>
            <Text style={styles.emptyText}>You haven't been assigned to any missions. Go to Requests to get started.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#f8fafc' },
  scroll:        { padding: 16, paddingBottom: 100 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText:   { color: '#64748b', fontSize: 14, fontWeight: '600' },

  // Section Headers
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionDot:    { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  sectionTitle:  { fontSize: 14, fontWeight: '900', color: '#0f172a', textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionSub:    { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
  countBadge:    { backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countText:     { fontSize: 11, fontWeight: '800', color: '#166534' },

  // Empty States
  emptyActive:   { backgroundColor: '#fff', borderRadius: 20, padding: 32, alignItems: 'center', gap: 10, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  emptyAll:      { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyTitle:    { fontSize: 17, fontWeight: '800', color: '#334155' },
  emptyText:     { fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 20, maxWidth: 280 },
  browseBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 4 },
  browseBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
