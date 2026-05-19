import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Image,
} from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { getAnimals } from '../api';

const { width, height } = Dimensions.get('window');

// Default location centered in Algeria (e.g., Algiers/North Algeria area)
const DEFAULT_REGION = {
  latitude: 36.737232,
  longitude: 3.087243,
  latitudeDelta: 3.5,
  longitudeDelta: 3.5,
};

export default function LiveTrackingMapScreen({ navigation, route }) {
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All'); // All, Cow, Sheep, Goat, Suspicious
  const mapRef = useRef(null);

  const focusedAnimalId = route.params?.focusedAnimalId;

  const fetchLivestock = async () => {
    try {
      const data = await getAnimals();
      // Filter out animals with invalid coordinates
      const mapped = data.filter((a) => a.latitude && a.longitude);
      setAnimals(mapped);

      // Focus on specific animal if passed from previous screen
      if (focusedAnimalId && mapped.length > 0) {
        const found = mapped.find((a) => a.id === focusedAnimalId);
        if (found) {
          setTimeout(() => {
            mapRef.current?.animateToRegion(
              {
                latitude: parseFloat(found.latitude),
                longitude: parseFloat(found.longitude),
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              },
              1000
            );
          }, 1000);
        }
      }
    } catch (error) {
      console.error('Map fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLivestock();
    // Live tracking auto refresh every 20 seconds
    const interval = setInterval(fetchLivestock, 20000);
    return () => clearInterval(interval);
  }, [focusedAnimalId]);

  const getFilteredAnimals = () => {
    switch (filter) {
      case 'Cow':
        return animals.filter((a) => a.species === 'Cow');
      case 'Sheep':
        return animals.filter((a) => a.species === 'Sheep');
      case 'Goat':
        return animals.filter((a) => a.species === 'Goat');
      case 'Suspicious':
        return animals.filter((a) => a.suspicious_movement);
      default:
        return animals;
    }
  };

  const getMarkerColor = (animal) => {
    if (animal.suspicious_movement) return '#EF4444'; // Red for Alert
    switch (animal.species) {
      case 'Cow':
        return '#3B82F6'; // Blue
      case 'Sheep':
        return '#10B981'; // Green
      case 'Goat':
        return '#F59E0B'; // Orange
      default:
        return Colors.primary;
    }
  };

  const getMarkerIcon = (animal) => {
    if (animal.suspicious_movement) return 'warning';
    switch (animal.species) {
      case 'Cow':
        return 'paw';
      case 'Sheep':
        return 'paw-sharp';
      default:
        return 'paw-outline';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Syncing GPS Satellites...</Text>
      </View>
    );
  }

  const filteredAnimals = getFilteredAnimals();

  return (
    <View style={styles.container}>
      {/* Absolute Header with back button */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Active Livestock Registry</Text>
      </View>

      {/* Map Filter Controls */}
      <View style={styles.filterBar}>
        {['All', 'Cow', 'Sheep', 'Goat', 'Suspicious'].map((opt) => (
          <TouchableOpacity
            key={opt}
            style={[
              styles.filterTab,
              filter === opt && styles.filterTabSelected,
              opt === 'Suspicious' && filter === 'Suspicious' && styles.filterTabSuspicious,
            ]}
            onPress={() => setFilter(opt)}
          >
            <Text
              style={[
                styles.filterText,
                filter === opt && styles.filterTextSelected,
              ]}
            >
              {opt === 'Suspicious' ? '⚠️ Alerts' : opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* React Native MapView */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={DEFAULT_REGION}
        showsUserLocation={true}
        showsCompass={true}
        loadingEnabled={true}
      >
        {filteredAnimals.map((animal) => (
          <Marker
            key={animal.id}
            coordinate={{
              latitude: parseFloat(animal.latitude),
              longitude: parseFloat(animal.longitude),
            }}
            pinColor={getMarkerColor(animal)}
          >
            {/* Custom pin view for extra high fidelity */}
            <View style={[
              styles.customMarker,
              { borderColor: getMarkerColor(animal) }
            ]}>
              <View style={[
                styles.markerCircle,
                { backgroundColor: getMarkerColor(animal) }
              ]}>
                <Ionicons name={getMarkerIcon(animal)} size={14} color="#FFF" />
              </View>
            </View>

            {/* Custom Interactive Callout */}
            <Callout tooltip>
              <View style={styles.calloutCard}>
                <Text style={styles.calloutTitle}>{animal.breed} ({animal.species})</Text>
                <Text style={styles.calloutTag}>RFID: {animal.rfid_tag}</Text>
                <Text style={styles.calloutRegion}>📍 {animal.region}</Text>
                
                {animal.suspicious_movement && (
                  <View style={styles.alertRow}>
                    <Ionicons name="warning" size={14} color="#EF4444" />
                    <Text style={styles.alertText}>Suspicious Movement Alert</Text>
                  </View>
                )}
                
                <Text style={styles.calloutFarmer}>Farmer: {animal.farmer_name || 'AgriGov Registered'}</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Quick Map Stats Float */}
      <View style={styles.statsOverlay}>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{filteredAnimals.length}</Text>
          <Text style={styles.statLabel}>Active Tags</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.statBox}>
          <Text style={[styles.statNum, { color: '#EF4444' }]}>
            {animals.filter(a => a.suspicious_movement).length}
          </Text>
          <Text style={styles.statLabel}>Alerts</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#64748B',
    fontWeight: '600',
  },
  topHeader: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  backButton: {
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E293B',
  },
  filterBar: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    zIndex: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterTab: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
  },
  filterTabSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterTabSuspicious: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTextSelected: {
    color: '#FFF',
  },
  map: {
    width: width,
    height: height,
  },
  customMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  markerCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calloutCard: {
    width: 220,
    backgroundColor: '#FFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  calloutTag: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  calloutRegion: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '700',
    marginTop: 6,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  alertText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EF4444',
  },
  calloutFarmer: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 6,
  },
  statsOverlay: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 22,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  statBox: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E293B',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 35,
    backgroundColor: '#E2E8F0',
  },
});
