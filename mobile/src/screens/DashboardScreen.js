import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions, StatusBar, SafeAreaView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Colors } from '../theme/colors';
import { getTransporterStats } from '../api';
import AgriGovLogo from '../components/AgriGovLogo';

const { width } = Dimensions.get('window');
const PRIMARY   = Colors.primary || '#16a34a';
const CHART_H   = 110; // chart drawing height in px

// ─── Tiny inline bar chart (no external library) ─────────────────────────────
function MiniBarChart({ data }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data.map(d => d.completed), 1);
  return (
    <View style={chart.wrap}>
      {data.map((item, i) => {
        const pct = item.completed / max;
        const barH = Math.max(Math.round(pct * CHART_H), 4);
        const isLast = i === data.length - 1;
        return (
          <View key={i} style={chart.col}>
            {item.completed > 0 && (
              <Text style={chart.val}>{item.completed}</Text>
            )}
            <View style={chart.track}>
              <LinearGradient
                colors={isLast ? [PRIMARY, '#0f6930'] : ['#86efac', '#4ade80']}
                style={[chart.bar, { height: barH }]}
              />
            </View>
            <Text style={[chart.label, isLast && { color: PRIMARY, fontWeight: '800' }]}>
              {item.month}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const chart = StyleSheet.create({
  wrap:  { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: CHART_H + 36, paddingTop: 16 },
  col:   { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  track: { width: '60%', height: CHART_H, justifyContent: 'flex-end' },
  bar:   { width: '100%', borderRadius: 6 },
  val:   { fontSize: 9, fontWeight: '800', color: '#334155' },
  label: { fontSize: 10, fontWeight: '600', color: '#94a3b8', marginTop: 4 },
});

// ─── Delivery Rate Arc (simple visual using Views) ────────────────────────────
function RateGauge({ rate }) {
  const color = rate >= 80 ? PRIMARY : rate >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <View style={gauge.wrap}>
      <View style={[gauge.ring, { borderColor: color + '30' }]}>
        <View style={[gauge.fill, { borderColor: color }]} />
        <View style={gauge.center}>
          <Text style={[gauge.pct, { color }]}>{rate}%</Text>
          <Text style={gauge.lbl}>Delivery{'\n'}Rate</Text>
        </View>
      </View>
    </View>
  );
}

const gauge = StyleSheet.create({
  wrap:   { alignItems: 'center', justifyContent: 'center' },
  ring:   { width: 96, height: 96, borderRadius: 48, borderWidth: 8, alignItems: 'center', justifyContent: 'center' },
  fill:   { position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 8, borderTopColor: 'transparent', borderRightColor: 'transparent' },
  center: { alignItems: 'center' },
  pct:    { fontSize: 20, fontWeight: '900' },
  lbl:    { fontSize: 9, color: '#94a3b8', fontWeight: '700', textAlign: 'center', marginTop: 2 },
});

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, color, bg, sub }) {
  return (
    <View style={[kpi.card, { borderLeftColor: color }]}>
      <View style={[kpi.iconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={kpi.value}>{value}</Text>
      <Text style={kpi.label}>{label}</Text>
      {sub ? <Text style={kpi.sub}>{sub}</Text> : null}
    </View>
  );
}

const kpi = StyleSheet.create({
  card:     { flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 14, borderLeftWidth: 3, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  value:    { fontSize: 20, fontWeight: '900', color: '#0f172a' },
  label:    { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 3 },
  sub:      { fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 2 },
});

// ─── Quick-Action Row ─────────────────────────────────────────────────────────
function QuickAction({ icon, label, color, bg, onPress }) {
  return (
    <TouchableOpacity style={qa.btn} onPress={onPress} activeOpacity={0.75}>
      <View style={[qa.icon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={qa.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const qa = StyleSheet.create({
  btn:   { flex: 1, alignItems: 'center', gap: 8 },
  icon:  { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '700', color: '#334155', textAlign: 'center' },
});

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, sub }) {
  return (
    <View style={sh.row}>
      <View>
        <Text style={sh.title}>{title}</Text>
        {sub && <Text style={sh.sub}>{sub}</Text>}
      </View>
    </View>
  );
}

const sh = StyleSheet.create({
  row:   { marginBottom: 14 },
  title: { fontSize: 15, fontWeight: '900', color: '#0f172a' },
  sub:   { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginTop: 2 },
});

// ─── Main Dashboard ───────────────────────────────────────────────────────────
const DEFAULT_STATS = {
  missions_completed: 0, active_missions: 0,
  pending_missions: 0,   total_missions: 0,
  total_earnings: 0,     delivery_rate: 0,
  monthly_trend: [],
};

export default function DashboardScreen({ navigation }) {
  const { userInfo } = useAuth();
  const [stats, setStats]         = useState(DEFAULT_STATS);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading]     = useState(true);

  const firstName = (userInfo?.full_name || userInfo?.username || 'Transporter').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';

  const fetchStats = useCallback(async () => {
    try {
      const data = await getTransporterStats();
      setStats({ ...DEFAULT_STATS, ...data });
    } catch (e) {
      console.log('Stats fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchStats(); }}
            colors={[PRIMARY]} tintColor={PRIMARY}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Banner ── */}
        <LinearGradient
          colors={[PRIMARY, '#0f6930']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.heroGreeting}>{greeting},</Text>
            <Text style={styles.heroName}>{firstName} 👋</Text>
            <View style={styles.heroPill}>
              <View style={styles.heroDot} />
              <Text style={styles.heroPillText}>
                {stats.active_missions > 0 ? `${stats.active_missions} mission${stats.active_missions > 1 ? 's' : ''} in progress` : 'No active missions'}
              </Text>
            </View>
          </View>
          <View style={styles.heroRight}>
            <AgriGovLogo size={48} variant="light" showText={false} />
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {/* ── KPI Grid ── */}
          <SectionHeader title="Performance Overview" sub="Your key metrics at a glance" />
          <View style={styles.kpiRow}>
            <KpiCard icon="checkmark-circle" label="Completed"   value={stats.missions_completed} color="#16a34a" bg="#dcfce7" />
            <KpiCard icon="car"              label="Active"       value={stats.active_missions}    color="#3b82f6" bg="#dbeafe" />
          </View>
          <View style={[styles.kpiRow, { marginTop: 10 }]}>
            <KpiCard icon="time"             label="Pending"      value={stats.pending_missions}   color="#f59e0b" bg="#fef9c3" />
            <KpiCard icon="cash"             label="Earnings"     value={`${stats.total_earnings.toLocaleString()} DZD`} color="#8b5cf6" bg="#ede9fe" />
          </View>

          {/* ── Delivery Rate + Trend Chart ── */}
          <View style={[styles.card, { marginTop: 24 }]}>
            <SectionHeader
              title="Mission Trend"
              sub="Completed deliveries — last 6 months"
            />
            <View style={styles.chartRow}>
              <View style={{ flex: 1 }}>
                <MiniBarChart data={stats.monthly_trend} />
              </View>
              <View style={styles.gaugeSep}>
                <RateGauge rate={stats.delivery_rate} />
                <Text style={styles.gaugeCaption}>
                  {stats.total_missions} total missions
                </Text>
              </View>
            </View>
          </View>

          {/* ── Status Breakdown ── */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <SectionHeader title="Status Breakdown" />
            {[
              { label: 'Delivered', count: stats.missions_completed, color: '#16a34a', bg: '#dcfce7' },
              { label: 'In Transit', count: stats.active_missions,   color: '#3b82f6', bg: '#dbeafe' },
              { label: 'Pending',   count: stats.pending_missions,   color: '#f59e0b', bg: '#fef9c3' },
            ].map(row => {
              const total = stats.total_missions || 1;
              const pct = Math.round((row.count / total) * 100);
              return (
                <View key={row.label} style={styles.breakRow}>
                  <View style={[styles.breakDot, { backgroundColor: row.bg }]}>
                    <View style={[styles.breakDotInner, { backgroundColor: row.color }]} />
                  </View>
                  <Text style={styles.breakLabel}>{row.label}</Text>
                  <View style={styles.breakBarTrack}>
                    <View style={[styles.breakBarFill, { width: `${pct}%`, backgroundColor: row.color }]} />
                  </View>
                  <Text style={styles.breakCount}>{row.count}</Text>
                </View>
              );
            })}
          </View>

          {/* ── Quick Actions ── */}
          <View style={[styles.card, { marginTop: 16 }]}>
            <SectionHeader title="Quick Actions" />
            <View style={styles.qaRow}>
              <QuickAction
                icon="search"      label="Find Missions"
                color="#0369a1"    bg="#e0f2fe"
                onPress={() => navigation.navigate('Requests')}
              />
              <QuickAction
                icon="clipboard"   label="My Missions"
                color="#166534"    bg="#dcfce7"
                onPress={() => navigation.navigate('Missions')}
              />
              <QuickAction
                icon="warning"     label="Support"
                color="#dc2626"    bg="#fee2e2"
                onPress={() => navigation.navigate('Complaints')}
              />
              <QuickAction
                icon="person"      label="Profile"
                color="#7c3aed"    bg="#ede9fe"
                onPress={() => navigation.navigate('Profile')}
              />
            </View>
          </View>

          {/* ── Footer ── */}
          <LinearGradient
            colors={[PRIMARY, '#0f6930']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.footerBanner}
          >
            <View>
              <Text style={styles.footerTitle}>AgriGov Logistics</Text>
              <Text style={styles.footerSub}>Empowering sustainable agriculture{'\n'}through efficient transportation.</Text>
            </View>
            <Ionicons name="leaf-outline" size={48} color="rgba(255,255,255,0.2)" />
          </LinearGradient>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: '#f8fafc' },
  scroll:  { paddingBottom: 100 },

  // Hero
  hero:    { marginHorizontal: 16, marginTop: 16, borderRadius: 24, padding: 24, flexDirection: 'row', alignItems: 'flex-start', minHeight: 130, overflow: 'hidden', shadowColor: PRIMARY, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8 },
  heroGreeting: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '600' },
  heroName:{ fontSize: 26, fontWeight: '900', color: '#fff', marginTop: 2 },
  heroPill:{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ade80' },
  heroPillText: { fontSize: 11, color: '#fff', fontWeight: '700' },
  heroRight: { justifyContent: 'center', alignItems: 'flex-end' },

  // Body
  body:    { paddingHorizontal: 16, paddingTop: 20 },

  // KPI
  kpiRow:  { flexDirection: 'row', gap: 10 },

  // Card
  card:    { backgroundColor: '#fff', borderRadius: 20, padding: 18, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },

  // Chart row
  chartRow:    { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  gaugeSep:    { alignItems: 'center', gap: 8, paddingBottom: 20 },
  gaugeCaption:{ fontSize: 10, color: '#94a3b8', fontWeight: '600', textAlign: 'center', maxWidth: 80 },

  // Breakdown
  breakRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  breakDot:       { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  breakDotInner:  { width: 8, height: 8, borderRadius: 4 },
  breakLabel:     { fontSize: 12, fontWeight: '700', color: '#334155', width: 70 },
  breakBarTrack:  { flex: 1, height: 6, backgroundColor: '#f1f5f9', borderRadius: 3, overflow: 'hidden' },
  breakBarFill:   { height: '100%', borderRadius: 3 },
  breakCount:     { fontSize: 13, fontWeight: '900', color: '#0f172a', width: 24, textAlign: 'right' },

  // Quick Actions
  qaRow:   { flexDirection: 'row', justifyContent: 'space-between' },

  // Footer banner
  footerBanner: { marginTop: 20, borderRadius: 24, padding: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerTitle:  { fontSize: 16, fontWeight: '900', color: '#fff' },
  footerSub:    { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 6, lineHeight: 18 },
});
