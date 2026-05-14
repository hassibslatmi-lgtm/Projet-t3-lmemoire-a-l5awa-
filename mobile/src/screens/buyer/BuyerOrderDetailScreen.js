import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Image
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';

const { width } = Dimensions.get('window');

export default function BuyerOrderDetailScreen({ route, navigation }) {
  const { order } = route.params;

  const steps = [
    { key: 'paid', label: 'Confirmed', icon: 'check-circle' },
    { key: 'shipped', label: 'On the Way', icon: 'truck-delivery' },
    { key: 'delivered', label: 'Delivered', icon: 'certificate' }
  ];

  const currentStepIndex = steps.findIndex(s => s.key === order.status);
  const activeIndex = currentStepIndex === -1 ? (order.status === 'delivered' ? 2 : (order.status === 'shipped' ? 1 : 0)) : currentStepIndex;

  const renderStepper = () => (
    <View style={styles.stepperContainer}>
      <View style={styles.progressLineBackground}>
        <View 
          style={[
            styles.progressLineActive, 
            { width: `${(activeIndex / (steps.length - 1)) * 100}%` }
          ]} 
        />
      </View>
      <View style={styles.stepsRow}>
        {steps.map((step, index) => {
          const isCompleted = index <= activeIndex;
          const isActive = index === activeIndex;
          return (
            <View key={step.key} style={styles.stepItem}>
              <View style={[
                styles.stepIconContainer, 
                isCompleted ? styles.stepIconCompleted : styles.stepIconPending
              ]}>
                <MaterialCommunityIcons 
                  name={step.icon} 
                  size={18} 
                  color={isCompleted ? '#fff' : '#94A3B8'} 
                />
              </View>
              <Text style={[
                styles.stepLabel, 
                isCompleted ? styles.stepLabelCompleted : styles.stepLabelPending
              ]}>
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Order Details</Text>
            <Text style={styles.headerSubtitle}>ORDER #{order.id}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.downloadBtn}>
          <Ionicons name="download-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Progress Stepper */}
        {renderStepper()}

        {/* Farmer Details */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconBox, { backgroundColor: '#F0FDF4' }]}>
              <MaterialCommunityIcons name="sprout" size={20} color={Colors.primary} />
            </View>
            <Text style={styles.cardTitle}>FARMER DETAILS</Text>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Supplier Name</Text>
              <Text style={styles.infoValue}>{order.farmer_name || 'N/A'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Contact Number</Text>
              <Text style={[styles.infoValue, { color: Colors.primary }]}>{order.farmer_phone || 'N/A'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Farm Location</Text>
              <Text style={styles.infoValue}>{order.farmer_address || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Delivery Info */}
        {order.transporter_name ? (
          <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: '#3B82F6' }]}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardIconBox, { backgroundColor: '#EFF6FF' }]}>
                <MaterialCommunityIcons name="truck-delivery" size={20} color="#3B82F6" />
              </View>
              <Text style={styles.cardTitle}>DELIVERY INFO</Text>
            </View>
            <View style={styles.cardBody}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Transporter Name</Text>
                <Text style={styles.infoValue}>{order.transporter_name}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Contact Number</Text>
                <Text style={[styles.infoValue, { color: '#3B82F6' }]}>{order.transporter_phone}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Vehicle</Text>
                <Text style={styles.infoValue}>{order.vehicle_name || 'Agri Transporter'}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="clock-outline" size={32} color="#94A3B8" />
            <Text style={styles.emptyCardText}>WAITING FOR TRANSPORT</Text>
          </View>
        )}

        {/* Order Summary */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconBox, { backgroundColor: '#F0FDF4' }]}>
              <Ionicons name="list" size={20} color={Colors.primary} />
            </View>
            <Text style={styles.cardTitle}>ORDER SUMMARY</Text>
          </View>
          <View style={styles.itemsList}>
            {order.items?.map((item, index) => (
              <View key={index} style={styles.itemRow}>
                <View style={styles.itemMain}>
                  <Text style={styles.itemName}>{item.product_name}</Text>
                  <Text style={styles.itemQty}>QTY: {item.quantity}</Text>
                </View>
                <Text style={styles.itemPrice}>{(item.quantity * item.price_at_purchase).toLocaleString()} DZD</Text>
              </View>
            ))}
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>{parseFloat(order.total_amount).toLocaleString()} DZD</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.closeBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.closeBtnText}>Close Details</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    marginRight: 15,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '800',
    letterSpacing: 1,
  },
  downloadBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 20,
  },
  stepperContainer: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  progressLineBackground: {
    position: 'absolute',
    top: 42,
    left: 60,
    right: 60,
    height: 3,
    backgroundColor: '#F1F5F9',
    borderRadius: 2,
  },
  progressLineActive: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepItem: {
    alignItems: 'center',
    width: 80,
  },
  stepIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 2,
    backgroundColor: '#fff',
  },
  stepIconCompleted: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepIconPending: {
    borderColor: '#E2E8F0',
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  stepLabelCompleted: {
    color: Colors.primary,
  },
  stepLabelPending: {
    color: '#94A3B8',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
  },
  cardIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
    letterSpacing: 1,
  },
  cardBody: {
    gap: 12,
  },
  infoRow: {
    gap: 4,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  emptyCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
  },
  emptyCardText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#94A3B8',
    marginTop: 10,
    letterSpacing: 1,
  },
  itemsList: {
    marginBottom: 16,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  itemMain: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  itemQty: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.primary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 16,
    borderRadius: 16,
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#1E293B',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.primary,
  },
  closeBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  closeBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
  },
});
