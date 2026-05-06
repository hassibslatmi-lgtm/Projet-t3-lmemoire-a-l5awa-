import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Modal, TextInput, ActivityIndicator, Alert, ScrollView,
  SafeAreaView, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getComplaints, createComplaint } from '../api';

const PRIMARY = '#16a34a';
const RED = '#dc2626';

// --- Inline Bar Chart (no external lib needed) ---
function StatusChart({ data }) {
  const max = Math.max(...data.map(d => d.count), 1);
  return (
    <View style={styles.chartContainer}>
      <Text style={styles.chartTitle}>Complaints by Status</Text>
      <View style={styles.chartBars}>
        {data.map((item) => (
          <View key={item.label} style={styles.barGroup}>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { height: `${Math.round((item.count / max) * 100)}%`, backgroundColor: item.color },
                ]}
              />
            </View>
            <Text style={styles.barCount}>{item.count}</Text>
            <Text style={styles.barLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// --- Status Badge ---
function StatusBadge({ status }) {
  const map = {
    pending:     { bg: '#fef9c3', text: '#854d0e', label: 'Pending' },
    in_progress: { bg: '#dbeafe', text: '#1e40af', label: 'In Progress' },
    resolved:    { bg: '#dcfce7', text: '#166534', label: 'Resolved' },
    closed:      { bg: '#f1f5f9', text: '#475569', label: 'Closed' },
  };
  const s = map[status?.toLowerCase()] || map.closed;
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.text }]}>{s.label}</Text>
    </View>
  );
}

export default function ComplaintsScreen() {
  const [complaints, setComplaints]       = useState([]);
  const [loading, setLoading]             = useState(true);
  const [modalVisible, setModalVisible]   = useState(false);
  const [detailItem, setDetailItem]       = useState(null);
  const [subject, setSubject]             = useState('');
  const [description, setDescription]    = useState('');
  const [submitting, setSubmitting]       = useState(false);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getComplaints();
      setComplaints(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Complaints fetch error:', e);
    } finally {
      setLoading(false);
    }
  };

  const chartData = useMemo(() => {
    const counts = { pending: 0, in_progress: 0, resolved: 0, closed: 0 };
    complaints.forEach(c => {
      const k = c.status?.toLowerCase();
      if (counts[k] !== undefined) counts[k]++;
    });
    return [
      { label: 'Pending',     count: counts.pending,     color: '#facc15' },
      { label: 'In Progress', count: counts.in_progress, color: '#60a5fa' },
      { label: 'Resolved',    count: counts.resolved,    color: PRIMARY   },
      { label: 'Closed',      count: counts.closed,      color: '#94a3b8' },
    ];
  }, [complaints]);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Validation', 'Please fill in both Subject and Description.');
      return;
    }
    setSubmitting(true);
    try {
      await createComplaint({ subject, description, category: 'Transporter Issue' });
      setSubject('');
      setDescription('');
      setModalVisible(false);
      await fetchData();
      Alert.alert('Success', 'Your complaint has been submitted.');
    } catch (e) {
      Alert.alert('Error', 'Failed to submit complaint. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => setDetailItem(item)}
      activeOpacity={0.75}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardIdRow}>
          <Ionicons name="alert-circle" size={16} color={RED} />
          <Text style={styles.cardId}>  #{item.id}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>
      <Text style={styles.cardSubject} numberOfLines={1}>{item.subject}</Text>
      <Text style={styles.cardDate}>
        {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="warning" size={22} color={RED} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Complaints & Support</Text>
          <Text style={styles.headerSub}>Report missions, routes, or payment issues</Text>
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.newBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.loadingText}>Loading complaints...</Text>
        </View>
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <>
              {/* Summary Cards */}
              <View style={styles.summaryRow}>
                <View style={[styles.statCard, { borderLeftColor: '#facc15' }]}>
                  <Text style={styles.statNum}>{chartData[0].count}</Text>
                  <Text style={styles.statLabel}>Pending</Text>
                </View>
                <View style={[styles.statCard, { borderLeftColor: '#60a5fa' }]}>
                  <Text style={styles.statNum}>{chartData[1].count}</Text>
                  <Text style={styles.statLabel}>In Progress</Text>
                </View>
                <View style={[styles.statCard, { borderLeftColor: PRIMARY }]}>
                  <Text style={styles.statNum}>{chartData[2].count}</Text>
                  <Text style={styles.statLabel}>Resolved</Text>
                </View>
              </View>

              {/* Chart */}
              <StatusChart data={chartData} />

              <Text style={styles.sectionTitle}>Your Submissions</Text>
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-circle-outline" size={60} color="#e2e8f0" />
              <Text style={styles.emptyTitle}>No complaints yet</Text>
              <Text style={styles.emptyText}>You haven't submitted any complaints. Tap "New" to get started.</Text>
            </View>
          }
        />
      )}

      {/* ── New Complaint Modal ── */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Complaint</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close-circle" size={28} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.inputLabel}>Subject *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Late payment for mission #42"
                  placeholderTextColor="#94a3b8"
                  value={subject}
                  onChangeText={setSubject}
                />
                <Text style={styles.inputLabel}>Description *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Describe the issue in detail..."
                  placeholderTextColor="#94a3b8"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                />
                <TouchableOpacity
                  style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="send" size={18} color="#fff" />
                      <Text style={styles.submitBtnText}>Submit Complaint</Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Complaint Details Modal ── */}
      <Modal visible={!!detailItem} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Complaint #{detailItem?.id}</Text>
              <TouchableOpacity onPress={() => setDetailItem(null)}>
                <Ionicons name="close-circle" size={28} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Status</Text>
                <StatusBadge status={detailItem?.status} />
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Submitted</Text>
                <Text style={styles.detailVal}>
                  {detailItem?.created_at ? new Date(detailItem.created_at).toLocaleString() : '—'}
                </Text>
              </View>
              <Text style={styles.inputLabel}>Subject</Text>
              <Text style={styles.detailBody}>{detailItem?.subject}</Text>
              <Text style={styles.inputLabel}>Description</Text>
              <Text style={styles.detailBody}>{detailItem?.description || 'No description provided.'}</Text>
              {detailItem?.admin_response && (
                <>
                  <Text style={[styles.inputLabel, { color: PRIMARY }]}>Admin Response</Text>
                  <View style={styles.responseBox}>
                    <Text style={styles.responseText}>{detailItem.admin_response}</Text>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#f8fafc' },

  // Header
  header:         { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  headerIcon:     { width: 42, height: 42, borderRadius: 12, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  headerTitle:    { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  headerSub:      { fontSize: 11, color: '#64748b', marginTop: 1 },
  newBtn:         { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: RED, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  newBtnText:     { color: '#fff', fontWeight: '800', fontSize: 13 },

  // Loading
  center:         { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText:    { color: '#64748b', fontSize: 14, fontWeight: '600' },

  // List
  listContent:    { padding: 16, paddingBottom: 100, gap: 10 },
  sectionTitle:   { fontSize: 14, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 1, marginTop: 8, marginBottom: 4 },

  // Summary cards
  summaryRow:     { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard:       { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 14, borderLeftWidth: 4, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  statNum:        { fontSize: 22, fontWeight: '900', color: '#0f172a' },
  statLabel:      { fontSize: 10, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginTop: 2 },

  // Bar Chart
  chartContainer: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  chartTitle:     { fontSize: 13, fontWeight: '800', color: '#0f172a', marginBottom: 16 },
  chartBars:      { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: 100 },
  barGroup:       { alignItems: 'center', gap: 4, flex: 1 },
  barTrack:       { width: 36, height: 80, backgroundColor: '#f1f5f9', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill:        { width: '100%', borderRadius: 8, minHeight: 4 },
  barCount:       { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  barLabel:       { fontSize: 9, fontWeight: '700', color: '#64748b', textAlign: 'center' },

  // Complaint Cards
  card:           { backgroundColor: '#fff', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cardTop:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardIdRow:      { flexDirection: 'row', alignItems: 'center' },
  cardId:         { fontSize: 13, fontWeight: '800', color: RED, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  cardSubject:    { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  cardDate:       { fontSize: 11, color: '#94a3b8', fontWeight: '600' },

  // Badge
  badge:          { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText:      { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },

  // Empty State
  emptyState:     { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyTitle:     { fontSize: 16, fontWeight: '800', color: '#475569' },
  emptyText:      { fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 20, maxWidth: 260 },

  // Modal
  modalOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet:     { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '85%' },
  modalHandle:    { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 16 },
  modalHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle:     { fontSize: 18, fontWeight: '900', color: '#0f172a' },

  // Inputs
  inputLabel:     { fontSize: 12, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, marginTop: 14 },
  input:          { backgroundColor: '#f8fafc', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: '#0f172a', fontWeight: '500' },
  textArea:       { minHeight: 120 },
  submitBtn:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: RED, borderRadius: 14, paddingVertical: 16, marginTop: 24, marginBottom: 8 },
  submitBtnText:  { color: '#fff', fontWeight: '800', fontSize: 15 },

  // Detail Modal
  detailRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  detailKey:      { fontSize: 13, fontWeight: '700', color: '#64748b' },
  detailVal:      { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  detailBody:     { fontSize: 14, color: '#334155', lineHeight: 22, marginBottom: 8, backgroundColor: '#f8fafc', borderRadius: 12, padding: 12 },
  responseBox:    { backgroundColor: '#f0fdf4', borderRadius: 12, padding: 14, borderLeftWidth: 3, borderLeftColor: PRIMARY },
  responseText:   { fontSize: 14, color: '#166534', lineHeight: 22 },
});
