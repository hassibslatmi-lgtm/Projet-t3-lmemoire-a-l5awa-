import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { getAnimalByRfid } from '../api';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function ScanRegisterLivestockScreen({ navigation }) {
  const [rfidQuery, setRfidQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const fetchAnimal = async (tag) => {
    if (!tag) return;
    setLoading(true);
    try {
      const data = await getAnimalByRfid(tag);
      setSelectedAnimal(data);
      setShowProfileModal(true);
    } catch (error) {
      console.error('Fetch animal error:', error);
      Alert.alert(
        'RFID Lookup Failed',
        `No animal registered with RFID: ${tag}. Would you like to register it?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Register Now',
            onPress: () => navigation.navigate('RegisterAnimal', { prefilledRfid: tag }),
          },
        ]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCameraScan = () => {
    navigation.navigate('Scanner', {
      onScan: (data) => {
        if (data) {
          fetchAnimal(data.trim());
        }
      },
    });
  };

  const handleSimulateRfid = () => {
    // Let's grab the first registered RFID from the DB if possible, or simulate a known tag
    const simulatedTags = ['DZ-001-2026', 'DZ-002-2026', 'DZ-003-2026', 'RF-123456'];
    const randomTag = simulatedTags[Math.floor(Math.random() * simulatedTags.length)];
    Alert.alert(
      'RFID Tag Detected',
      `Simulated Tag Read: ${randomTag}`,
      [
        {
          text: 'Load Profile',
          onPress: () => fetchAnimal(randomTag),
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Premium Header Banner */}
      <LinearGradient
        colors={[Colors.primary, '#1F3F1B']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerBanner}
      >
        <View style={styles.headerLeft}>
          <Text style={styles.bannerSubtitle}>National Livestock Control</Text>
          <Text style={styles.bannerTitle}>Oversight & Verification</Text>
        </View>
        <Ionicons name="shield-checkmark" size={54} color="rgba(255,255,255,0.25)" />
      </LinearGradient>

      {/* Manual RFID Input Lookup */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Manual RFID Tag Lookup</Text>
        <View style={styles.searchRow}>
          <View style={styles.inputWrapper}>
            <Ionicons name="barcode-outline" size={20} color={Colors.outline} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter RFID Tag (e.g. DZ-001-2026)"
              placeholderTextColor="#94A3B8"
              value={rfidQuery}
              onChangeText={setRfidQuery}
              autoCapitalize="characters"
            />
          </View>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => fetchAnimal(rfidQuery.trim())}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Ionicons name="search" size={20} color="#FFF" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Scan Simulation Operations */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>RFID Scanner Simulators</Text>
        <Text style={styles.cardDesc}>
          Simulate official field scans using the camera or automated NFC/RFID receivers.
        </Text>

        <View style={styles.buttonGrid}>
          {/* Method A */}
          <TouchableOpacity style={styles.scanButton} onPress={handleCameraScan}>
            <LinearGradient
              colors={['#10B981', '#059669']}
              style={styles.gradientBtn}
            >
              <Ionicons name="camera" size={28} color="#FFF" />
              <Text style={styles.buttonLabel}>Method A</Text>
              <Text style={styles.buttonSub}>Barcode/QR Scan</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Method B */}
          <TouchableOpacity style={styles.scanButton} onPress={handleSimulateRfid}>
            <LinearGradient
              colors={['#3B82F6', '#2563EB']}
              style={styles.gradientBtn}
            >
              <Ionicons name="radio" size={28} color="#FFF" />
              <Text style={styles.buttonLabel}>Method B</Text>
              <Text style={styles.buttonSub}>RFID Tag Simulation</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Access Registry Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Veterinary Operations</Text>
        
        <TouchableOpacity
          style={styles.menuRow}
          onPress={() => navigation.navigate('RegisterAnimal')}
        >
          <View style={styles.menuLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#ECFDF5' }]}>
              <Ionicons name="add-circle" size={22} color="#10B981" />
            </View>
            <View>
              <Text style={styles.menuText}>Register New Livestock</Text>
              <Text style={styles.menuSub}>Add fresh electronic tags to database</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuRow}
          onPress={() => navigation.navigate('LiveTrackingMap')}
        >
          <View style={styles.menuLeft}>
            <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="map" size={22} color="#3B82F6" />
            </View>
            <View>
              <Text style={styles.menuText}>Live Tracking Map</Text>
              <Text style={styles.menuSub}>Real-time oversight of regional movement</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
        </TouchableOpacity>
      </View>

      {/* Animal Electronic Profile Modal */}
      {selectedAnimal && (
        <Modal
          visible={showProfileModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowProfileModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              {/* Modal Header Banner */}
              <LinearGradient
                colors={selectedAnimal.suspicious_movement ? ['#EF4444', '#DC2626'] : [Colors.primary, '#1F3F1B']}
                style={styles.modalBanner}
              >
                <View>
                  <Text style={styles.modalBreed}>{selectedAnimal.breed}</Text>
                  <Text style={styles.modalTag}>RFID: {selectedAnimal.rfid_tag}</Text>
                </View>
                <TouchableOpacity onPress={() => setShowProfileModal(false)}>
                  <Ionicons name="close-circle" size={30} color="#FFF" />
                </TouchableOpacity>
              </LinearGradient>

              {/* Profile Details Container */}
              <ScrollView style={styles.modalBody}>
                {/* Security Verification Bar */}
                <View style={[
                  styles.securityBar,
                  { backgroundColor: selectedAnimal.suspicious_movement ? '#FEF2F2' : '#F0FDF4' }
                ]}>
                  <Ionicons
                    name={selectedAnimal.suspicious_movement ? 'warning' : 'checkmark-circle'}
                    size={24}
                    color={selectedAnimal.suspicious_movement ? '#EF4444' : '#10B981'}
                  />
                  <View>
                    <Text style={[
                      styles.securityTitle,
                      { color: selectedAnimal.suspicious_movement ? '#EF4444' : '#10B981' }
                    ]}>
                      {selectedAnimal.suspicious_movement ? 'SUSPICIOUS MOVEMENT DETECTED' : 'HEALTH & SECURITY VALIDATED'}
                    </Text>
                    <Text style={styles.securitySub}>
                      {selectedAnimal.suspicious_movement ? 'Coordinates deviate from normal boundaries' : 'Electronic RFID Signature matches active registry'}
                    </Text>
                  </View>
                </View>

                {/* Information Sections */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionHeader}>Biological Profile</Text>
                  <View style={styles.infoGrid}>
                    <View style={styles.infoItem}>
                      <Text style={styles.infoLabel}>Species</Text>
                      <Text style={styles.infoValue}>{selectedAnimal.species}</Text>
                    </View>
                    <View style={styles.infoItem}>
                      <Text style={styles.infoLabel}>Internal ID</Text>
                      <Text style={styles.infoValue}>{selectedAnimal.internal_id}</Text>
                    </View>
                    <View style={styles.infoItem}>
                      <Text style={styles.infoLabel}>Owner (Farmer)</Text>
                      <Text style={styles.infoValue}>{selectedAnimal.farmer_name || 'AgriGov Farmer'}</Text>
                    </View>
                    <View style={styles.infoItem}>
                      <Text style={styles.infoLabel}>Age/Birth Date</Text>
                      <Text style={styles.infoValue}>{selectedAnimal.birth_date}</Text>
                    </View>
                  </View>
                </View>

                {/* Health & Vaccination Oversight */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionHeader}>Veterinary Oversight</Text>
                  <View style={styles.healthStatus}>
                    <Ionicons name="heart-half" size={20} color="#10B981" />
                    <Text style={styles.healthText}>
                      Health Status: <Text style={{ fontWeight: '800', color: '#10B981' }}>EXCELLENT (CERTIFIED)</Text>
                    </Text>
                  </View>
                  <View style={styles.vaccineContainer}>
                    <Text style={styles.vaccineTitle}>Active Vaccinations:</Text>
                    <View style={styles.vaccineRow}>
                      <Ionicons name="shield" size={14} color={Colors.primary} />
                      <Text style={styles.vaccineText}>FMD (Foot & Mouth Disease) Vaccine - Active</Text>
                    </View>
                    <View style={styles.vaccineRow}>
                      <Ionicons name="shield" size={14} color={Colors.primary} />
                      <Text style={styles.vaccineText}>Brucellosis Official Vaccine - Active</Text>
                    </View>
                  </View>
                </View>

                {/* Geolocation Context */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionHeader}>Live GPS Coordinates</Text>
                  <View style={styles.locationContainer}>
                    <Ionicons name="location" size={22} color="#E11D48" />
                    <View>
                      <Text style={styles.locationTitle}>{selectedAnimal.region || 'Algiers'}</Text>
                      <Text style={styles.locationSub}>
                        {selectedAnimal.latitude && selectedAnimal.longitude
                          ? `${parseFloat(selectedAnimal.latitude).toFixed(6)}, ${parseFloat(selectedAnimal.longitude).toFixed(6)}`
                          : 'GPS Pending Sync'}
                      </Text>
                      <Text style={styles.locationDesc}>{selectedAnimal.location_name || 'No detailed address resolved'}</Text>
                    </View>
                  </View>
                </View>
              </ScrollView>

              {/* Map Routing Navigation Button */}
              {selectedAnimal.latitude && selectedAnimal.longitude && (
                <TouchableOpacity
                  style={styles.mapButton}
                  onPress={() => {
                    setShowProfileModal(false);
                    navigation.navigate('LiveTrackingMap', { focusedAnimalId: selectedAnimal.id });
                  }}
                >
                  <Ionicons name="map-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={styles.mapButtonText}>Locate Animal on Live Map</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    paddingBottom: 40,
  },
  headerBanner: {
    padding: 30,
    paddingTop: 60,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    elevation: 5,
  },
  headerLeft: {
    gap: 4,
  },
  bannerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  bannerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
  },
  card: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    paddingHorizontal: 15,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 55,
    fontSize: 15,
    color: '#1E293B',
    fontWeight: '600',
  },
  searchButton: {
    backgroundColor: Colors.primary,
    width: 55,
    height: 55,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  scanButton: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  gradientBtn: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  buttonLabel: {
    fontSize: 15,
    color: '#FFF',
    fontWeight: '800',
    marginTop: 4,
  },
  buttonSub: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  menuSub: {
    fontSize: 11,
    color: '#64748B',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 35,
    borderTopRightRadius: 35,
    height: '85%',
    overflow: 'hidden',
  },
  modalBanner: {
    padding: 25,
    paddingTop: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBreed: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFF',
  },
  modalTag: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    marginTop: 2,
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  securityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    gap: 12,
    marginBottom: 20,
  },
  securityTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  securitySub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    width: width - 100,
  },
  infoSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E293B',
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    paddingLeft: 8,
    marginBottom: 12,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  infoItem: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  infoValue: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '700',
    marginTop: 4,
  },
  healthStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  healthText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  vaccineContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  vaccineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  vaccineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vaccineText: {
    fontSize: 12,
    color: '#64748B',
  },
  locationContainer: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  locationTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  locationSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  locationDesc: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
    maxWidth: width - 80,
  },
  mapButton: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 20,
    borderRadius: 18,
    elevation: 3,
  },
  mapButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
