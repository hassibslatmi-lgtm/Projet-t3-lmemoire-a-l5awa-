import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, SafeAreaView,
  StatusBar, Alert, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { getFarmerOrders } from '../api';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  paid:       { bg: '#dcfce7', text: '#166534', dot: '#16a34a', label: 'Paid'       },
  delivered:  { bg: '#dbeafe', text: '#1e40af', dot: '#3b82f6', label: 'Delivered'  },
  shipped:    { bg: '#e0f2fe', text: '#0369a1', dot: '#0ea5e9', label: 'Shipped'    },
  processing: { bg: '#fef9c3', text: '#854d0e', dot: '#f59e0b', label: 'Processing' },
  pending:    { bg: '#fff7ed', text: '#9a3412', dot: '#f97316', label: 'Pending'    },
  cancelled:  { bg: '#fee2e2', text: '#991b1b', dot: '#ef4444', label: 'Cancelled'  },
};
const getStatusCfg = (s) => STATUS_CONFIG[s?.toLowerCase()] || { bg: '#f1f5f9', text: '#475569', dot: '#94a3b8', label: s || 'Unknown' };

const FILTERS = [
  { id: 'all',   label: 'All Time' },
  { id: 'day',   label: 'Today'    },
  { id: 'month', label: 'Month'    },
  { id: 'year',  label: 'Year'     },
];

function filterByPeriod(orders, period) {
  if (period === 'all') return orders;
  const now = new Date();
  return orders.filter(o => {
    const d = new Date(o.created_at);
    if (isNaN(d)) return false;
    if (period === 'day')   return d.toDateString() === now.toDateString();
    if (period === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (period === 'year')  return d.getFullYear() === now.getFullYear();
    return true;
  });
}

// ─── PDF HTML Builder ─────────────────────────────────────────────────────────
function buildPdfHtml(orders, period) {
  const periodLabel = FILTERS.find(f => f.id === period)?.label || 'All Time';
  const total = orders.reduce((sum, o) => sum + parseFloat(o.total_amount || 0), 0);
  const rows = orders.map(o => `
    <tr>
      <td>#ORD-${o.id}</td>
      <td>${o.buyer_name || '—'}</td>
      <td>${o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}</td>
      <td>${parseFloat(o.total_amount || 0).toLocaleString()} DZD</td>
      <td><span class="badge status-${o.status?.toLowerCase()}">${o.status || '—'}</span></td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"/>
<style>
  body { font-family: 'Helvetica Neue', sans-serif; color: #0f172a; margin: 0; padding: 32px; font-size: 13px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
  .brand { font-size: 24px; font-weight: 900; color: #16a34a; }
  .meta { text-align: right; font-size: 11px; color: #64748b; line-height: 1.6; }
  h2 { font-size: 16px; font-weight: 800; margin: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  th { background: #f8fafc; text-align: left; padding: 10px 14px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; border-bottom: 1px solid #e2e8f0; }
  td { padding: 12px 14px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 10px; font-weight: 800; text-transform: uppercase; }
  .status-paid       { background:#dcfce7; color:#166534; }
  .status-delivered  { background:#dbeafe; color:#1e40af; }
  .status-shipped    { background:#e0f2fe; color:#0369a1; }
  .status-processing { background:#fef9c3; color:#854d0e; }
  .status-pending    { background:#fff7ed; color:#9a3412; }
  .status-cancelled  { background:#fee2e2; color:#991b1b; }
  .footer { display: flex; justify-content: space-between; align-items: flex-end; border-top: 2px solid #0f172a; padding-top: 16px; margin-top: 8px; }
  .total-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
  .total-value { font-size: 20px; font-weight: 900; color: #0f172a; }
  .sig { text-align: center; }
  .sig-line { width: 180px; border-top: 1px solid #94a3b8; margin: 40px auto 6px; }
  .sig-caption { font-size: 10px; color: #94a3b8; }
</style></head><body>
<div class="header">
  <div>
    <div class="brand">🌿 AgriGov</div>
    <div style="font-size:12px;color:#64748b;margin-top:4px;">Farmer Order History Report</div>
  </div>
  <div class="meta">
    <div><strong>Period:</strong> ${periodLabel}</div>
    <div><strong>Generated:</strong> ${new Date().toLocaleString()}</div>
    <div><strong>Total Orders:</strong> ${orders.length}</div>
  </div>
</div>
<h2>Order Summary</h2>
<table>
  <thead><tr><th>Order ID</th><th>Buyer</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
  <tbody>${rows.length ? rows : '<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:24px">No orders found for this period.</td></tr>'}</tbody>
</table>
<div class="footer">
  <div>
    <div class="total-label">Total Revenue</div>
    <div class="total-value">${total.toLocaleString()} DZD</div>
  </div>
  <div class="sig">
    <div class="sig-line"></div>
    <div class="sig-caption">Authorized Signature &amp; Date</div>
  </div>
</div>
</body></html>`;
}

// ─── Order Card ───────────────────────────────────────────────────────────────
function OrderCard({ item }) {
  const cfg = getStatusCfg(item.status);
  const amount = parseFloat(item.total_amount || 0);
  return (
    <View style={styles.card}>
      {/* Top row */}
      <View style={styles.cardTop}>
        <View style={styles.orderIdPill}>
          <Text style={styles.orderIdText}>#ORD-{item.id}</Text>
        </View>
        <Text style={styles.cardDate}>
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
        </Text>
      </View>

      {/* Body */}
      <View style={styles.cardBody}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bodyLabel}>Buyer</Text>
          <Text style={styles.bodyValue} numberOfLines={1}>{item.buyer_name || '—'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.bodyLabel}>Amount</Text>
          <Text style={styles.amountText}>{amount.toLocaleString()} DZD</Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: cfg.dot }]} />
          <Text style={[styles.statusText, { color: cfg.text }]}>{cfg.label}</Text>
        </View>
        <Text style={styles.timeText}>
          {item.created_at ? new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
        </Text>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function OrderHistoryScreen({ navigation }) {
  const [orders, setOrders]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter]       = useState('all');
  const [exporting, setExporting] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await getFarmerOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', 'Failed to load orders. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, []);

  const filtered = useMemo(() => filterByPeriod(orders, filter), [orders, filter]);

  const totalRevenue = useMemo(
    () => filtered.reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    [filtered]
  );

  // ── PDF Export ──────────────────────────────────────────────────────────────
  const handleExportPdf = async () => {
    if (filtered.length === 0) {
      Alert.alert('No Data', 'There are no orders in the selected period to export.');
      return;
    }
    setExporting(true);
    try {
      const html = buildPdfHtml(filtered, filter);
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Order History PDF',
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('PDF Saved', `Report saved to:\n${uri}`);
      }
    } catch (e) {
      Alert.alert('Export Failed', 'Could not generate the PDF. Please try again.');
      console.error('PDF error:', e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* ── Header ── */}
      <View style={styles.header}>
        {navigation.canGoBack() ? (
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={22} color="#0f172a" />
          </TouchableOpacity>
        ) : (
          <View style={[styles.backBtn, { backgroundColor: '#f0fdf4' }]}>
            <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Order History</Text>
          <Text style={styles.headerSub}>{orders.length} total orders</Text>
        </View>
        <TouchableOpacity
          style={[styles.pdfBtn, exporting && { opacity: 0.6 }]}
          onPress={handleExportPdf}
          disabled={exporting}
          activeOpacity={0.8}
        >
          {exporting
            ? <ActivityIndicator size="small" color="#fff" />
            : <><Ionicons name="download-outline" size={16} color="#fff" /><Text style={styles.pdfBtnText}>PDF</Text></>
          }
        </TouchableOpacity>
      </View>

      {/* ── Filter Pills ── */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.id}
            style={[styles.filterPill, filter === f.id && styles.filterPillActive]}
            onPress={() => setFilter(f.id)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterPillText, filter === f.id && styles.filterPillTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Summary Bar ── */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{filtered.length}</Text>
          <Text style={styles.summaryLabel}>Orders</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>{totalRevenue.toLocaleString()}</Text>
          <Text style={styles.summaryLabel}>DZD Revenue</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryNum}>
            {filtered.filter(o => o.status?.toLowerCase() === 'delivered').length}
          </Text>
          <Text style={styles.summaryLabel}>Delivered</Text>
        </View>
      </View>

      {/* ── List ── */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading orders...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => <OrderCard item={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); fetchOrders(); }}
              colors={[Colors.primary]}
              tintColor={Colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="receipt-outline" size={72} color="#e2e8f0" />
              <Text style={styles.emptyTitle}>No orders found</Text>
              <Text style={styles.emptyText}>
                {filter === 'all'
                  ? "You haven't received any orders yet."
                  : `No orders for the selected period. Try a different filter.`}
              </Text>
              {filter !== 'all' && (
                <TouchableOpacity style={styles.resetBtn} onPress={() => setFilter('all')}>
                  <Text style={styles.resetBtnText}>Show All Orders</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: '#f8fafc' },

  // Header
  header:        { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: Platform.OS === 'android' ? 16 : 8, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  backBtn:       { width: 40, height: 40, borderRadius: 12, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  headerTitle:   { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  headerSub:     { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginTop: 1 },
  pdfBtn:        { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#1e293b', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  pdfBtnText:    { color: '#fff', fontWeight: '800', fontSize: 13 },

  // Filters
  filterRow:     { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  filterPill:    { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9' },
  filterPillActive: { backgroundColor: Colors.primary },
  filterPillText:   { fontSize: 12, fontWeight: '700', color: '#64748b' },
  filterPillTextActive: { color: '#fff' },

  // Summary Bar
  summaryBar:    { flexDirection: 'row', backgroundColor: '#fff', paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', marginBottom: 4 },
  summaryItem:   { flex: 1, alignItems: 'center' },
  summaryDivider:{ width: 1, backgroundColor: '#f1f5f9' },
  summaryNum:    { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  summaryLabel:  { fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },

  // List
  listContent:   { padding: 16, paddingBottom: 100 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 60 },
  loadingText:   { color: '#64748b', fontSize: 14, fontWeight: '600' },

  // Card
  card:          { backgroundColor: '#fff', borderRadius: 18, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  cardTop:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  orderIdPill:   { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  orderIdText:   { fontSize: 12, fontWeight: '800', color: '#475569', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  cardDate:      { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
  cardBody:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  bodyLabel:     { fontSize: 10, color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
  bodyValue:     { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  amountText:    { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  cardFooter:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#f8fafc', paddingTop: 12 },
  statusBadge:   { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusDot:     { width: 6, height: 6, borderRadius: 3 },
  statusText:    { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  timeText:      { fontSize: 11, color: '#94a3b8', fontWeight: '600' },

  // Empty
  empty:         { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle:    { fontSize: 17, fontWeight: '800', color: '#334155' },
  emptyText:     { fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 20, maxWidth: 260 },
  resetBtn:      { marginTop: 8, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, backgroundColor: Colors.primary },
  resetBtnText:  { color: '#fff', fontWeight: '800', fontSize: 13 },
});
