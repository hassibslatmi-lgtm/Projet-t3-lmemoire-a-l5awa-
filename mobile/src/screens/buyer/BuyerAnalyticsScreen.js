import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  TouchableOpacity,
  StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { Colors } from '../../theme/colors';
import { getBuyerStats, getBuyerOrders } from '../../api';
import ChatWidget from '../../components/ChatWidget';

const { width } = Dimensions.get('window');

const chartConfig = {
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(45, 90, 39, ${opacity})`, // Colors.primary
  labelColor: (opacity = 1) => `rgba(100, 116, 139, ${opacity})`,
  style: {
    borderRadius: 16,
  },
  propsForDots: {
    r: '6',
    strokeWidth: '2',
    stroke: Colors.primary,
  },
};

export default function BuyerAnalyticsScreen({ navigation }) {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [statsData, ordersData] = await Promise.all([
        getBuyerStats(),
        getBuyerOrders()
      ]);
      setStats(statsData);
      setRecentOrders(ordersData.slice(0, 5));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const spendingData = {
    labels: stats?.spending_history?.map(s => s.month) || ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [
      {
        data: stats?.spending_history?.map(s => s.amount) || [0, 0, 0, 0, 0, 0],
      },
    ],
  };

  const categoryData = stats?.category_distribution?.map((item, index) => ({
    name: item.name,
    population: item.volume,
    color: [Colors.primary, '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][index % 5],
    legendFontColor: '#64748B',
    legendFontSize: 12,
  })) || [];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.welcomeText}>Welcome back 👋</Text>
            <Text style={styles.title}>Buyer Dashboard</Text>
          </View>
          <TouchableOpacity style={styles.notifBtn} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={24} color="#1E293B" />
            <View style={styles.notifBadge} />
          </TouchableOpacity>
        </View>

        {/* KPI Cards */}
        <View style={styles.kpiContainer}>
          <View style={[styles.kpiCard, { backgroundColor: '#F0FDF4' }]}>
            <View style={[styles.iconWrap, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="cart" size={24} color="#166534" />
            </View>
            <Text style={styles.kpiValue}>{stats?.total_orders || 0}</Text>
            <Text style={styles.kpiLabel}>Total Orders</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#F0F9FF' }]}>
            <View style={[styles.iconWrap, { backgroundColor: '#E0F2FE' }]}>
              <Ionicons name="wallet" size={24} color="#0369A1" />
            </View>
            <Text style={styles.kpiValue}>{(stats?.total_spent || 0).toLocaleString()} DA</Text>
            <Text style={styles.kpiLabel}>Total Spent</Text>
          </View>
        </View>

        <View style={styles.kpiContainer}>
          <View style={[styles.kpiCard, { backgroundColor: '#FFFBEB' }]}>
            <View style={[styles.iconWrap, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="cube" size={24} color="#B45309" />
            </View>
            <Text style={styles.kpiValue}>{stats?.market_products_count || 0}</Text>
            <Text style={styles.kpiLabel}>Products Viewed</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: '#FAF5FF' }]}>
            <View style={[styles.iconWrap, { backgroundColor: '#F3E8FF' }]}>
              <Ionicons name="checkmark-circle" size={24} color="#7E22CE" />
            </View>
            <Text style={styles.kpiValue}>{recentOrders.filter(o => o.status === 'delivered').length}</Text>
            <Text style={styles.kpiLabel}>Delivered Items</Text>
          </View>
        </View>

        {/* Analytical Graphs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spending Behavior</Text>
          <View style={styles.chartCard}>
            <LineChart
              data={spendingData}
              width={width - 40}
              height={220}
              chartConfig={chartConfig}
              bezier
              style={styles.chart}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category Distribution</Text>
          <View style={styles.chartCard}>
            {categoryData.length > 0 ? (
              <PieChart
                data={categoryData}
                width={width - 40}
                height={200}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="15"
                absolute
              />
            ) : (
              <View style={styles.emptyChart}>
                <Text style={styles.emptyText}>No category data available</Text>
              </View>
            )}
          </View>
        </View>

        {/* Recent Orders */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Orders</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Orders')}>
              <Text style={styles.seeAll}>See All</Text>
            </TouchableOpacity>
          </View>

          {recentOrders.map((order) => (
            <TouchableOpacity 
              key={order.id} 
              style={styles.orderItem}
              onPress={() => navigation.navigate('OrderDetail', { order })}
            >
              <View style={styles.orderIcon}>
                <Ionicons name="basket" size={20} color={Colors.primary} />
              </View>
              <View style={styles.orderInfo}>
                <Text style={styles.orderId}>Order #{order.id}</Text>
                <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleDateString()}</Text>
              </View>
              <View style={styles.orderRight}>
                <Text style={styles.orderAmount}>{order.total_amount} DA</Text>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + '20' }]}>
                  <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>{order.status}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
          {recentOrders.length === 0 && (
            <View style={styles.emptyOrders}>
              <Text style={styles.emptyText}>No recent orders</Text>
            </View>
          )}
        </View>
      </ScrollView>
      <ChatWidget />
    </SafeAreaView>
  );
}

const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'delivered': return '#10B981';
    case 'shipped': return '#3B82F6';
    case 'on_way': return '#3B82F6';
    case 'pending': return '#F59E0B';
    case 'cancelled': return '#EF4444';
    default: return '#64748B';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  welcomeText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#1E293B',
  },
  notifBtn: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  notifBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  kpiContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  kpiCard: {
    width: '48%',
    padding: 16,
    borderRadius: 20,
    justifyContent: 'center',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E293B',
  },
  kpiLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 2,
  },
  section: {
    marginTop: 25,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 10,
  },
  seeAll: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '700',
  },
  chartCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    alignItems: 'center',
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  emptyChart: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  orderIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
  },
  orderDate: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '600',
  },
  orderRight: {
    alignItems: 'flex-end',
  },
  orderAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.primary,
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  emptyOrders: {
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 20,
    alignItems: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
});
