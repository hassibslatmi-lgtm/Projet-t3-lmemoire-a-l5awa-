import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import NotificationDropdown from './NotificationDropdown';
import ChatWidget from './ChatWidget';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import BuyerStockPurchases from './BuyerStockPurchases';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Cell } from 'recharts';
import { getComplaints, createComplaint } from '../services/api';


const BASE_URL = 'http://127.0.0.1:8000';

const COLORS = [
  '#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1'
];

const statusConfig = {
  'Delivered': { color: 'bg-green-100 text-green-700 border-green-200', icon: 'check_circle' },
  'On the Way': { color: 'bg-blue-100 text-blue-700 border-blue-200', icon: 'local_shipping' },
  'Order Placed': { color: 'bg-amber-100 text-amber-700 border-amber-200', icon: 'package_2' },
};

export default function BuyerDashboard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [activeSection, setActiveSection] = useState('dashboard');
  const [profilePic, setProfilePic] = useState('https://via.placeholder.com/150');
  const [profile, setProfile] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    sex: 'M',
    address: '',
    password: '',
    commercial_register: '',
  });

  const [orders, setOrders] = useState([]);
  const [rawOrders, setRawOrders] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showComplaintDetailsModal, setShowComplaintDetailsModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [complaint, setComplaint] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [complaintSent, setComplaintSent] = useState(false);
  const [totalSpending, setTotalSpending] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [complaintsList, setComplaintsList] = useState([]);
  const [stats, setStats] = useState({
    total_orders: 0,
    total_spent: 0,
    market_products_count: 0,
    spending_history: [],
    category_distribution: [],
    market_products: [],
    price_trend: { product_name: 'Tomatoes', data: [] }
  });
  const [selectedTrendProduct, setSelectedTrendProduct] = useState('');

  const token = localStorage.getItem('agrigov_token');

  const getImageUrl = (url) => {
    if (!url) return 'https://via.placeholder.com/150';
    if (url.startsWith('http')) return url;
    return `${BASE_URL}${url}`;
  };

  // --- Mock Data for Charts ---
  const priceHistoryData = [
    { month: 'Jan', price: 120 },
    { month: 'Feb', price: 135 },
    { month: 'Mar', price: 125 },
    { month: 'Apr', price: 140 },
    { month: 'May', price: 155 },
    { month: 'Jun', price: 145 },
  ];

  const orderAnalyticsData = [
    { name: 'Potatoes', volume: 400 },
    { name: 'Tomatoes', volume: 300 },
    { name: 'Onions', volume: 500 },
    { name: 'Carrots', volume: 200 },
  ];

  const spendingHistoryData = [
    { month: 'Jan', amount: 12000 },
    { month: 'Feb', amount: 15000 },
    { month: 'Mar', amount: 11000 },
    { month: 'Apr', amount: 18000 },
    { month: 'May', amount: 22000 },
    { month: 'Jun', amount: 19000 },
  ];

  const priceTrendData = [
    { label: 'Week 1', price: 120 },
    { label: 'Week 2', price: 115 },
    { label: 'Week 3', price: 130 },
    { label: 'Week 4', price: 125 },
    { label: 'Week 5', price: 140 },
    { label: 'Week 6', price: 135 },
  ];

  useEffect(() => {
    const fetchData = async () => {
      setFetching(true);
      try {
        const headers = { Authorization: `Token ${token}` };

        // Fetch Profile
        const profileRes = await axios.get(`${BASE_URL}/users/profile/manage/`, { headers });
        const p = profileRes.data;
        setProfile({
          full_name: p.full_name || '',
          username: p.username || '',
          email: p.email || '',
          phone: p.phone || '',
          sex: p.sex || 'M',
          address: p.address || '',
          password: '',
          commercial_register: p.buyer?.commercial_register || '',
        });
        if (p.profile_photo_url) {
          setProfilePic(getImageUrl(p.profile_photo_url));
        }

        // Fetch Orders
        const ordersRes = await axios.get(`${BASE_URL}/api/orders/buyer/orders/`, { headers });
        const mappedOrders = ordersRes.data.map(order => {
          // Status mapping
          let displayStatus = 'Order Placed';
          if (order.status === 'delivered') displayStatus = 'Delivered';
          else if (order.status === 'shipped') displayStatus = 'On the Way';

          // Get product info from first item
          const firstItem = order.items?.[0] || {};

          return {
            id: order.id,
            product: firstItem.product_name || 'Agri Product',
            img: getImageUrl(firstItem.product_image),
            date: order.created_at,
            price: `DZD ${order.total_amount}`,
            status: displayStatus,
          };
        });
        setOrders(mappedOrders);
        setRawOrders(ordersRes.data);

      } catch (err) {
        console.error('Fetch error:', err);
      } finally {
        setFetching(false);
      }
    };
    fetchData();
  }, [token]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const headers = { Authorization: `Token ${token}` };
        const url = selectedTrendProduct 
          ? `${BASE_URL}/api/orders/buyer-stats/?product=${encodeURIComponent(selectedTrendProduct)}`
          : `${BASE_URL}/api/orders/buyer-stats/`;
        const statsRes = await axios.get(url, { headers });
        setStats(statsRes.data);
        setTotalSpending(statsRes.data.total_spent);
      } catch (err) {
        console.error('Stats fetch error:', err);
      }
    };

    const fetchComplaintsData = async () => {
      setLoadingComplaints(true);
      try {
        const data = await getComplaints();
        setComplaintsList(data);
      } catch (err) {
        console.error('Complaints fetch error:', err);
      } finally {
        setLoadingComplaints(false);
      }
    };

    if (token) {
      fetchStats();
      fetchComplaintsData();
    }
  }, [token, selectedTrendProduct]);
  
  // --- Winner Products Calculation ---
  const winnerProducts = useMemo(() => {
    if (!rawOrders || rawOrders.length === 0) return [];

    const productMap = {};
    rawOrders.forEach(order => {
      if (!order.items) return;
      order.items.forEach(item => {
        const id = item.product; // Assuming this is the product ID
        const name = item.product_name || 'Unknown Product';
        
        if (!productMap[id]) {
          productMap[id] = {
            id: id,
            name: name,
            orders: 0,
            quantity: 0,
            spent: 0,
            img: getImageUrl(item.product_image)
          };
        }
        productMap[id].orders += 1;
        productMap[id].quantity += parseFloat(item.quantity) || 0;
        productMap[id].spent += (parseFloat(item.price) * parseFloat(item.quantity)) || 0;
      });
    });

    return Object.values(productMap)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5); // Top 5
  }, [rawOrders]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleImageClick = () => fileInputRef.current.click();

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfilePic(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async () => {
    setIsUpdating(true);
    try {
      const formData = new FormData();
      formData.append('full_name', profile.full_name);
      formData.append('phone', profile.phone);
      formData.append('email', profile.email);
      formData.append('sex', profile.sex);
      formData.append('address', profile.address);
      if (profile.password) formData.append('password', profile.password);

      // Commercial register is in extra_data for buyer
      const extra_data = { commercial_register: profile.commercial_register };
      formData.append('extra_data', JSON.stringify(extra_data));

      if (fileInputRef.current?.files[0]) {
        formData.append('profile_photo', fileInputRef.current.files[0]);
      }

      await axios.patch(`${BASE_URL}/users/profile/manage/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Token ${token}`
        }
      });

      // Sync UI
      window.location.reload();
    } catch (err) {
      console.error('Update error:', err);
      alert('Failed to update profile.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSendComplaint = async () => {
    if (!complaint.trim() || !complaintSubject.trim()) return;
    try {
      await createComplaint({
        subject: complaintSubject,
        description: complaint,
      });
      setComplaintSent(true);
      setComplaint('');
      setComplaintSubject('');
      
      // Refresh complaints list
      const data = await getComplaints();
      setComplaintsList(data);
    } catch (err) {
      console.error('Complaint submission error:', err);
      alert('Failed to send complaint. Please try again.');
    }
  };

  const handleDownloadPDF = (elementId, filename) => {
    const element = document.getElementById(elementId);
    if (!element) return;
    const opt = {
      margin: 10,
      filename: `${filename}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    if (window.html2pdf) {
      window.html2pdf().from(element).set(opt).save();
    }
  };

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { key: 'profile', label: 'Manage Profile', icon: 'person' },
    { key: 'orders', label: 'My Orders', icon: 'receipt_long' },
    { key: 'stock', label: 'Stock & Purchases', icon: 'inventory' },
    { key: 'complaints', label: 'Complaints & Reports', icon: 'report_gmailerrorred' },
  ];

  if (fetching) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-on-surface-variant font-bold">{t('loading_dashboard', "Loading Dashboard...")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest text-on-surface antialiased font-sans min-h-screen">
      <div className="flex min-h-screen relative">

        {/* ── Mobile Sidebar Overlay ── */}
        {isMobileSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/50 z-[60] lg:hidden backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}

        {/* ── Sidebar ── */}
        <aside className={`
          fixed lg:sticky top-0 h-screen z-[70] transition-transform duration-300 ease-in-out
          ${isMobileSidebarOpen ? 'translate-x-0' : (i18n.language === 'ar' ? 'translate-x-full' : '-translate-x-full')}
          lg:translate-x-0 w-72 bg-surface flex flex-col
          ${i18n.language === 'ar' ? 'right-0 border-l' : 'left-0 border-r'} border-outline-variant/30
        `}>
          <div className="p-6 flex items-center justify-between">
            <div className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => navigate('/home')}>
              <div className="bg-primary p-2.5 rounded-xl text-white flex items-center justify-center shadow-lg shadow-primary/20">
                <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
              </div>
              <h2 className="text-primary text-2xl font-black tracking-tighter">AgriGov</h2>
            </div>
            <button className="lg:hidden p-2 text-on-surface-variant hover:bg-surface-container rounded-full" onClick={() => setIsMobileSidebarOpen(false)}>
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <nav className="flex-1 px-4 space-y-1.5 mt-4 overflow-y-auto custom-scrollbar">
            {navItems.map(item => (
              <div
                key={item.key}
                onClick={() => {
                  setActiveSection(item.key);
                  setIsMobileSidebarOpen(false);
                }}
                className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === item.key
                  ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
                  }`}
              >
                <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === item.key ? 'fill-1' : ''}`} style={activeSection === item.key ? { fontVariationSettings: "'FILL' 1" } : {}}>{item.icon}</span>
                <span className="flex-1">{t(item.key)}</span>
                {activeSection === item.key && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></div>}
              </div>
            ))}
          </nav>

          {/* Sidebar user mini-card */}
          <div className="p-6 border-t border-outline-variant/30 space-y-4">
            <button
              onClick={() => navigate('/home')}
              className="w-full h-12 flex items-center justify-center gap-2 rounded-2xl border-2 border-primary/20 text-primary font-black text-sm hover:bg-primary/5 transition-all group active:scale-95"
            >
              <span className={`material-symbols-outlined text-lg ${i18n.language === 'ar' ? 'group-hover:translate-x-1' : 'group-hover:-translate-x-1'} transition-transform`}>{i18n.language === 'ar' ? 'arrow_forward' : 'arrow_back'}</span>
              {t('back_to_shopping')}
            </button>

            <div className="flex items-center gap-4 p-3 bg-surface-container-low rounded-[1.5rem] border border-outline-variant/20 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-center bg-cover border border-outline-variant/50 shadow-inner shrink-0" style={{ backgroundImage: `url("${profilePic}")` }}></div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-black truncate text-on-surface">{profile.full_name || 'Buyer'}</p>
                <p className="text-[11px] text-on-surface-variant truncate font-bold opacity-60 uppercase tracking-widest">{t('buyer_account', "Buyer Account")}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main Body ── */}
        <main className={`flex-1 flex flex-col min-h-screen w-full relative`}>

          {/* Top Header */}
          <header className="h-18 bg-surface/80 backdrop-blur-md border-b border-outline-variant/30 px-4 md:px-8 flex items-center justify-between sticky top-0 z-40">
            <div className="flex items-center gap-4 lg:hidden">
              <button 
                onClick={() => setIsMobileSidebarOpen(true)}
                className="w-11 h-11 flex items-center justify-center rounded-xl bg-surface-container-high text-on-surface hover:bg-primary/10 hover:text-primary transition-all active:scale-90"
              >
                <span className="material-symbols-outlined font-black">menu</span>
              </button>
              <div className="flex items-center gap-2 text-primary font-black text-xl tracking-tighter">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
                <span className="hidden sm:inline">AgriGov</span>
              </div>
            </div>

            <div className="flex-1 max-w-md hidden lg:block">
              <div className="relative group">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors">search</span>
                <input className="w-full bg-surface-container-lowest border-2 border-outline-variant/30 rounded-2xl pl-12 pr-4 py-2.5 text-sm font-medium focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" placeholder={t('search')} type="text" />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 ml-auto">
              <LanguageSwitcher />
              <div className="hidden sm:flex items-center gap-2">
                <button className="w-11 h-11 flex items-center justify-center rounded-2xl hover:bg-surface-container transition-colors text-on-surface-variant active:scale-95">
                  <span className="material-symbols-outlined">help</span>
                </button>
                <NotificationDropdown role="buyer" />
              </div>
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={() => navigate('/login')} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          {/* ══ PAGE CONTENT ══ */}
          <div className="p-4 md:p-8 space-y-8 flex-1 w-full">


            {/* ─── DASHBOARD SECTION ─── */}
            {activeSection === 'dashboard' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700">
                
                {/* ── Welcome Header ── */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-2">
                  <div className="space-y-1">
                    <h1 className="text-3xl font-black text-on-surface tracking-tight leading-none flex items-center gap-3">
                      {t('dashboard')}
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-black uppercase tracking-widest">{t('live')}</span>
                    </h1>
                    <p className="text-on-surface-variant font-medium opacity-70">{t('welcome')}, {profile.full_name?.split(' ')[0] || 'User'}. {t('account_overview', "Here's your account overview.")}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 px-5 py-2.5 bg-surface rounded-2xl border border-outline-variant/30 text-[11px] font-black text-on-surface-variant shadow-sm">
                      <span className="material-symbols-outlined text-sm text-primary">calendar_month</span>
                      {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}
                    </div>
                  </div>
                </div>

                {/* ── Stats Cards Row (4 Cards) ── */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    { label: 'total_orders', value: stats.total_orders, icon: 'shopping_cart', color: 'blue', trend: '+12%', trendColor: 'text-green-500' },
                    { label: 'total_spending', value: `${stats.total_spent.toLocaleString()} DA`, icon: 'payments', color: 'emerald', trend: 'monthly', trendColor: 'text-blue-500' },
                    { label: 'market_products', value: stats.market_products_count, icon: 'storefront', color: 'amber', trend: 'live', trendColor: 'text-amber-500' },
                    { label: 'active_complaints', value: complaintsList.filter(c => c.status !== 'Resolved').length, icon: 'report_gmailerrorred', color: 'red', trend: 'action_required', trendColor: 'text-red-500' },
                  ].map((s, idx) => (
                    <div key={idx} className="bg-surface p-8 rounded-[2rem] border border-outline-variant/20 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between h-48">
                      <div className="flex justify-between items-start">
                        <div className={`w-14 h-14 bg-${s.color}-500/10 text-${s.color}-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform`}>
                          <span className="material-symbols-outlined text-3xl font-black">{s.icon}</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${s.trendColor}`}>{s.trend.startsWith('+') ? s.trend : t(s.trend)}</span>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-on-surface-variant opacity-60 uppercase tracking-widest">{t(s.label)}</p>
                        <h3 className="text-3xl font-black text-on-surface mt-1">{s.value}</h3>
                      </div>
                    </div>
                  ))}
                </div>

                {/* ── Quick Actions (3 Buttons) ── */}
                <div className="flex items-center gap-3 px-2">
                  <span className="material-symbols-outlined text-primary">bolt</span>
                  <h2 className="font-black text-on-surface uppercase tracking-widest text-sm">{t('quick_actions')}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    { label: 'browse_market', icon: 'storefront', action: () => navigate('/home') },
                    { label: 'manage_profile', icon: 'person', action: () => setActiveSection('profile') },
                    { label: 'view_complaints', icon: 'report_gmailerrorred', action: () => setActiveSection('complaints') },
                  ].map((btn, idx) => (
                    <button 
                      key={idx}
                      onClick={btn.action}
                      className="bg-surface border border-outline-variant/30 p-6 rounded-2xl flex items-center gap-4 hover:border-primary hover:bg-primary/5 transition-all group shadow-sm"
                    >
                      <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant group-hover:bg-primary group-hover:text-white transition-all">
                        <span className="material-symbols-outlined text-xl">{btn.icon}</span>
                      </div>
                      <span className="font-bold text-on-surface">{t(btn.label)}</span>
                    </button>
                  ))}
                </div>

                {/* ── Analytics Section ── */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                  {/* Spending History Chart */}
                  <div className="xl:col-span-2 bg-surface p-8 rounded-[2rem] border border-outline-variant/30 shadow-sm space-y-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-black text-on-surface flex items-center gap-3 tracking-tight">
                          {t('spending_behavior')}
                          <span className="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full uppercase">{t('analytics')}</span>
                        </h2>
                        <p className="text-xs text-on-surface-variant font-medium mt-1">{t('spending_behavior_desc')}</p>
                      </div>
                      <div className="flex gap-2">
                        <span className="size-3 rounded-full bg-blue-500 shadow-lg shadow-blue-500/30"></span>
                        <span className="size-3 rounded-full bg-blue-100"></span>
                      </div>
                    </div>
                    <div className="h-[350px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={stats.spending_history.length > 0 ? stats.spending_history : spendingHistoryData}>
                          <defs>
                            <linearGradient id="dashboardSpending" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} />
                          <RechartsTooltip contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                          <Area type="monotone" dataKey="amount" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#dashboardSpending)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Market Price Trend Chart */}
                  <div className="bg-surface p-8 rounded-[2rem] border border-outline-variant/30 shadow-sm space-y-6 flex flex-col">
                    <div className="space-y-4">
                      <h2 className="text-xl font-black text-on-surface flex items-center gap-3 tracking-tight">
                        Market Price
                        <span className="text-[10px] bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full uppercase">Live</span>
                      </h2>
                      <div className="bg-surface-container-low p-1.5 rounded-2xl flex items-center gap-2 border border-outline-variant/20">
                        <select 
                          value={selectedTrendProduct || stats.price_trend.product_name}
                          onChange={(e) => setSelectedTrendProduct(e.target.value)}
                          className="w-full bg-transparent text-xs font-black text-on-surface px-3 py-2 outline-none cursor-pointer"
                        >
                          {stats.market_products?.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                          {stats.market_products?.length === 0 && <option value="Tomatoes">Tomatoes</option>}
                        </select>
                      </div>
                    </div>
                    <div className="flex-1 min-h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.price_trend.data.length > 0 ? stats.price_trend.data : priceTrendData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} />
                          <RechartsTooltip contentStyle={{ borderRadius: '20px', border: 'none' }} />
                          <Line type="monotone" dataKey="price" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* ── Winner Products Section ── */}
                <div className="bg-surface rounded-[2rem] border border-outline-variant/30 shadow-sm overflow-hidden">
                  <div className="px-8 py-6 border-b border-outline-variant/10 flex items-center justify-between bg-surface-container-low/30">
                    <div>
                      <h2 className="text-xl font-black text-on-surface tracking-tight flex items-center gap-2">
                        <span className="material-symbols-outlined text-amber-500">emoji_events</span>
                        Your Winner Products
                      </h2>
                      <p className="text-xs text-on-surface-variant font-medium mt-1">Products you purchase most frequently and spend the most on.</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-surface-container-low/50 text-[10px] uppercase font-black text-on-surface-variant tracking-widest border-b border-outline-variant/10">
                        <tr>
                          <th className="px-8 py-4">Rank</th>
                          <th className="px-8 py-4">Product</th>
                          <th className="px-8 py-4 text-center">Orders</th>
                          <th className="px-8 py-4 text-center">Qty Bought</th>
                          <th className="px-8 py-4 text-right">Total Spent</th>
                          <th className="px-8 py-4 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/10">
                        {winnerProducts.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="px-8 py-12 text-center text-on-surface-variant opacity-60 font-bold">
                              No purchase history yet.
                            </td>
                          </tr>
                        ) : (
                          winnerProducts.map((p, i) => (
                            <tr key={p.id} className="hover:bg-surface-container-lowest transition-colors group">
                              <td className="px-8 py-4">
                                {i < 3 ? (
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-slate-100 text-slate-600' : 'bg-orange-100 text-orange-700'}`}>
                                    {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
                                  </div>
                                ) : (
                                  <span className="text-on-surface-variant font-bold text-sm pl-3">{i + 1}</span>
                                )}
                              </td>
                              <td className="px-8 py-4">
                                <div className="flex items-center gap-3">
                                  <img src={p.img} className="size-10 rounded-xl object-cover border border-outline-variant/20 group-hover:scale-110 transition-transform" alt={p.name} />
                                  <span className="font-bold text-sm text-on-surface">{p.name}</span>
                                </div>
                              </td>
                              <td className="px-8 py-4 text-center font-bold text-on-surface-variant">{p.orders}</td>
                              <td className="px-8 py-4 text-center font-bold text-on-surface-variant">{p.quantity} KG</td>
                              <td className="px-8 py-4 text-right font-black text-primary">{p.spent.toLocaleString()} DA</td>
                              <td className="px-8 py-4 text-center">
                                <button 
                                  onClick={() => navigate(`/product/${p.id}`)}
                                  className="px-4 py-1.5 bg-primary/10 text-primary text-xs font-black rounded-lg hover:bg-primary hover:text-white transition-all"
                                >
                                  View Detail
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* ── Bottom Section: Categories & Recent Activity ── */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                  {/* Recent Activity Table (xl:col-span-2) */}
                  <div className="xl:col-span-2 bg-surface rounded-[2rem] border border-outline-variant/30 shadow-sm overflow-hidden">
                    <div className="px-8 py-6 border-b border-outline-variant/10 flex items-center justify-between bg-surface-container-low/30">
                      <h2 className="text-xl font-black text-on-surface tracking-tight">Recent Activity</h2>
                      <button onClick={() => setActiveSection('orders')} className="text-xs font-black uppercase text-primary tracking-widest hover:underline">View All</button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-surface-container-low/50 text-[10px] uppercase font-black text-on-surface-variant tracking-widest border-b border-outline-variant/10">
                          <tr>
                            <th className="px-8 py-4">Action</th>
                            <th className="px-8 py-4">Product / Item</th>
                            <th className="px-8 py-4">Date</th>
                            <th className="px-8 py-4 text-right">Amount / Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/10">
                          {orders.slice(0, 5).map(order => {
                            const sc = statusConfig[order.status] || statusConfig['Order Placed'];
                            return (
                              <tr key={order.id} className="hover:bg-surface-container-lowest transition-colors group">
                                <td className="px-8 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                      <span className="material-symbols-outlined text-lg">shopping_cart</span>
                                    </div>
                                    <span className="font-bold text-sm text-on-surface">Purchase</span>
                                  </div>
                                </td>
                                <td className="px-8 py-4">
                                  <div className="flex items-center gap-3">
                                    <img src={order.img} className="size-8 rounded-lg object-cover border border-outline-variant/20" alt="" />
                                    <span className="font-bold text-sm text-on-surface-variant">{order.product}</span>
                                  </div>
                                </td>
                                <td className="px-8 py-4 text-xs font-bold text-on-surface-variant opacity-60">
                                  {new Date(order.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                </td>
                                <td className="px-8 py-4 text-right">
                                  <div className="space-y-1">
                                    <p className="font-black text-primary text-sm">{order.price.split(' ')[1]} DA</p>
                                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md border ${sc.color}`}>{order.status}</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Most Purchased Categories */}
                  <div className="bg-surface p-8 rounded-[2rem] border border-outline-variant/30 shadow-sm space-y-6">
                    <h2 className="text-xl font-black text-on-surface flex items-center gap-3 tracking-tight">
                      Category Distribution
                      <span className="text-[10px] bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full uppercase">Top</span>
                    </h2>
                    <div className="h-[350px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.category_distribution.length > 0 ? stats.category_distribution : orderAnalyticsData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} />
                          <RechartsTooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '20px', border: 'none' }} />
                          <Bar dataKey="volume" radius={[6, 6, 0, 0]} barSize={40}>
                            {(stats.category_distribution.length > 0 ? stats.category_distribution : orderAnalyticsData).map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ─── MANAGE PROFILE ─── */}
            {activeSection === 'profile' && (
              <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Welcome Banner */}
                <div className="bg-primary/5 border border-primary/15 rounded-xl px-6 py-5 flex items-center gap-4">
                  <span className="material-symbols-outlined text-primary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>waving_hand</span>
                  <div>
                    <h1 className="text-xl font-black text-on-surface">Welcome back, {profile.full_name?.split(' ')[0] || 'User'}! 👋</h1>
                    <p className="text-on-surface-variant text-sm mt-0.5">Keep your information up to date</p>
                  </div>
                </div>

                {/* Page Header Row */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black text-on-surface tracking-tight">Manage Profile</h2>
                    <p className="text-on-surface-variant mt-1 text-sm">Review and update your account details.</p>
                  </div>
                  <div className="flex gap-3">
                    <button className="px-6 py-2.5 rounded-xl border border-outline-variant/50 text-on-surface-variant font-bold text-sm hover:bg-surface-container-high transition-colors">Cancel</button>
                    <button
                      onClick={handleSaveProfile}
                      disabled={isUpdating}
                      className="px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-sm hover:brightness-105 transition-all shadow-sm flex items-center gap-2"
                    >
                      {isUpdating && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>}
                      Save Changes
                    </button>
                  </div>
                </div>

                {/* Hidden file input */}
                <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageChange} className="hidden" />

                {/* Profile Card */}
                <section className="bg-surface rounded-xl border border-outline-variant/30 shadow-sm overflow-hidden pb-8">
                  <div className="h-32 bg-surface-container-high relative overflow-hidden">
                    <div className="absolute inset-0 bg-primary/10"></div>
                  </div>
                  <div className="px-6 md:px-10 -mt-12 flex flex-col md:flex-row items-end gap-6 relative z-10 border-b border-outline-variant/20 pb-8">
                    <div className="relative group cursor-pointer" onClick={handleImageClick}>
                      <div
                        className="size-32 rounded-full border-4 border-surface bg-surface-container overflow-hidden shadow-md bg-center bg-cover transition-transform group-hover:scale-[1.02]"
                        style={{ backgroundImage: `url("${profilePic}")` }}
                      ></div>
                      <button className="absolute bottom-1 right-1 size-8 bg-primary text-white rounded-full flex items-center justify-center border-2 border-surface shadow-sm hover:brightness-110">
                        <span className="material-symbols-outlined text-sm">photo_camera</span>
                      </button>
                    </div>
                    <div className="flex-1 pb-2">
                      <h2 className="text-2xl font-black text-on-surface">{profile.full_name}</h2>
                      <p className="text-on-surface-variant font-medium text-sm mt-1">
                        Username: <span className="text-primary font-bold">@{profile.username}</span> • Buyer Account
                      </p>
                    </div>
                    <button onClick={handleImageClick} className="mb-2 flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-on-surface-variant font-bold text-xs uppercase tracking-wider hover:bg-surface-container transition-colors">
                      <span className="material-symbols-outlined text-[16px]">edit</span> Edit Photo
                    </button>
                  </div>

                  <div className="px-6 md:px-10 pt-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                    {/* Account info column */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-3 border-b border-outline-variant/30 pb-3">
                        <span className="material-symbols-outlined text-primary bg-primary/10 p-1.5 rounded-lg">person</span>
                        <h3 className="font-extrabold text-on-surface tracking-tight uppercase text-sm">Account Information</h3>
                      </div>
                      <div className="space-y-5">
                        {[
                          { label: 'Full Name', name: 'full_name', type: 'text' },
                          { label: 'Username', name: 'username', type: 'text', readOnly: true },
                          { label: 'Email Address', name: 'email', type: 'email' },
                          { label: 'Phone Number', name: 'phone', type: 'tel' },
                        ].map(field => (
                          <div key={field.name} className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">{field.label}</label>
                            <input
                              className={`w-full border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium ${field.readOnly ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-surface-container-lowest'}`}
                              type={field.type} name={field.name} value={profile[field.name]} onChange={handleChange} readOnly={field.readOnly}
                            />
                          </div>
                        ))}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Gender</label>
                          <select className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                            name="sex" value={profile.sex} onChange={handleChange}>
                            <option value="M">Male</option>
                            <option value="F">Female</option>
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Change Password</label>
                          <input
                            className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-outline/40 font-medium"
                            type="password" name="password" placeholder="Leave blank to keep unchanged" value={profile.password} onChange={handleChange}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Address column */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-3 border-b border-outline-variant/30 pb-3">
                        <span className="material-symbols-outlined text-amber-600 bg-amber-50 p-1.5 rounded-lg">home_pin</span>
                        <h3 className="font-extrabold text-on-surface tracking-tight uppercase text-sm">Address</h3>
                      </div>
                      <div className="space-y-5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Residential Address</label>
                          <textarea
                            className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium resize-none min-h-[80px]"
                            name="address" rows="3" value={profile.address} onChange={handleChange}
                          ></textarea>
                        </div>

                        {/* Buyer Credentials */}
                        <div className="flex flex-col gap-1.5 pt-2">
                          <label className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1 mb-1">
                            <span className="material-symbols-outlined text-sm">verified</span>
                            Official Buyer Credentials
                          </label>
                          <div className="p-5 bg-surface-container-lowest border border-primary/20 rounded-xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                              <span className="material-symbols-outlined text-8xl" style={{ fontVariationSettings: "'FILL' 1" }}>policy</span>
                            </div>
                            <div className="relative z-10 flex flex-col gap-1.5">
                              <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Commercial Register Number</label>
                              <input
                                className="w-full bg-surface border border-outline-variant/50 rounded-lg px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none font-medium"
                                type="text" name="commercial_register" value={profile.commercial_register} onChange={handleChange}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* ─── MY ORDERS ─── */}
            {activeSection === 'orders' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
                {/* Header Banner */}
                <div className="bg-primary/10 border border-primary/20 rounded-[2rem] px-10 py-8 flex flex-col md:flex-row items-center gap-8 shadow-sm">
                  <div className="bg-primary p-4 rounded-2xl text-white shadow-lg shadow-primary/20">
                    <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>receipt_long</span>
                  </div>
                  <div className="text-center md:text-left">
                    <h1 className="text-3xl font-black text-on-surface tracking-tight">Order History & Analytics</h1>
                    <p className="text-on-surface-variant text-base mt-1 font-medium opacity-80">Track your spending, market trends, and delivery status in one place.</p>
                  </div>
                </div>

                {/* Stats Cards Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5 hover:shadow-md transition-all">
                    <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">shopping_bag</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Total Orders</p>
                      <h3 className="text-2xl font-black text-on-surface">{orders.length}</h3>
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5 hover:shadow-md transition-all">
                    <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">payments</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Total Spending</p>
                      <h3 className="text-2xl font-black text-on-surface">{stats.total_spent.toLocaleString()} DZD</h3>
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5 hover:shadow-md transition-all">
                    <div className="w-14 h-14 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">storefront</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Market Products</p>
                      <h3 className="text-2xl font-black text-on-surface">{stats.market_products_count.toLocaleString()}</h3>
                    </div>
                  </div>
                </div>

                {/* Orders List & Main Chart */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
                  {/* Recent Orders List */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between px-2">
                      <h2 className="text-2xl font-black text-on-surface tracking-tight">Recent Orders</h2>
                      <button className="text-primary font-bold text-sm hover:underline">View All History</button>
                    </div>
                    <div className="bg-surface rounded-[2rem] border border-outline-variant/30 shadow-sm overflow-hidden h-[500px] overflow-y-auto">
                      <div className="divide-y divide-outline-variant/10">
                        {orders.length > 0 ? orders.map(order => {
                          const sc = statusConfig[order.status] || statusConfig['Order Placed'];
                          return (
                            <div 
                              key={order.id} 
                              onClick={() => {
                                const fullOrder = rawOrders.find(o => o.id === order.id);
                                setSelectedOrder(fullOrder);
                              }}
                              className="flex items-center gap-4 px-5 py-4 hover:bg-surface-container-lowest/80 transition-colors cursor-pointer group/item"
                            >

                              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-outline-variant/20 bg-slate-100">
                                <img src={order.img} alt={order.product} className="w-full h-full object-cover" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-on-surface truncate text-sm">{order.product}</p>
                                <p className="text-[11px] text-on-surface-variant mt-0.5 flex items-center gap-1 font-medium">
                                  <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                                  {new Date(order.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-black text-primary text-sm">{order.price}</p>
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-black border uppercase mt-1 ${sc.color}`}>
                                  {order.status}
                                </span>
                              </div>
                            </div>
                          );
                        }) : (
                          <div className="p-12 text-center text-on-surface-variant font-medium">
                            No orders found.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Spending History Chart */}
                  <div className="space-y-6">
                    <div className="flex items-center px-2">
                      <h2 className="text-2xl font-black text-on-surface tracking-tight">Spending Behavior</h2>
                    </div>
                    <div className="bg-surface p-8 rounded-[2rem] border border-outline-variant/30 shadow-sm flex flex-col h-[500px]">
                      <div className="flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={stats.spending_history.length > 0 ? stats.spending_history : spendingHistoryData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                            <defs>
                              <linearGradient id="colorSpending" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                              dataKey="month"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 12, fill: '#64748b', fontWeight: 'bold' }}
                              dy={15}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 12, fill: '#64748b', fontWeight: 'bold' }}
                            />
                            <RechartsTooltip
                              contentStyle={{
                                borderRadius: '24px',
                                border: 'none',
                                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                padding: '16px'
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="amount"
                              stroke="#3b82f6"
                              strokeWidth={4}
                              fillOpacity={1}
                              fill="url(#colorSpending)"
                              animationDuration={1500}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Secondary Charts Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2">
                      <h2 className="text-xl font-black text-on-surface tracking-tight flex items-center gap-2">
                        <span className="material-symbols-outlined text-amber-500 font-black">trending_up</span>
                        Market Price Trend
                      </h2>
                      <div className="flex items-center gap-2 bg-surface p-1.5 px-3 rounded-xl border border-outline-variant/30 shadow-sm">
                        <span className="text-[9px] font-black uppercase text-on-surface-variant opacity-60">Select Product:</span>
                        <select 
                          value={selectedTrendProduct || stats.price_trend.product_name}
                          onChange={(e) => setSelectedTrendProduct(e.target.value)}
                          className="bg-transparent text-xs font-bold text-primary outline-none border-none cursor-pointer p-0 min-w-[80px]"
                        >
                          {stats.market_products?.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                          {stats.market_products?.length === 0 && <option value="Tomatoes">Tomatoes</option>}
                        </select>
                      </div>
                    </div>
                    <div className="bg-surface p-8 rounded-[2.5rem] border border-outline-variant/30 shadow-sm h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={stats.price_trend.data.length > 0 ? stats.price_trend.data : priceTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} />
                          <RechartsTooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                          <Line type="monotone" dataKey="price" stroke="#f59e0b" strokeWidth={4} dot={{ r: 6, strokeWidth: 3, fill: '#fff' }} activeDot={{ r: 8 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h2 className="text-xl font-black text-on-surface tracking-tight px-2 flex items-center gap-2">
                      <span className="material-symbols-outlined text-emerald-500 font-black">bar_chart</span>
                      Most Purchased Categories
                    </h2>
                    <div className="bg-surface p-8 rounded-[2.5rem] border border-outline-variant/30 shadow-sm h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.category_distribution.length > 0 ? stats.category_distribution : orderAnalyticsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} />
                          <RechartsTooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                          <Bar dataKey="volume" fill="#10b981" radius={[8, 8, 0, 0]} barSize={50} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Complaint Support Section */}
                <div className="bg-red-50/50 border border-red-100 rounded-[3rem] p-12 text-center flex flex-col items-center gap-6 mt-16">
                  <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-3xl font-black">support_agent</span>
                  </div>
                  <div className="max-w-xl">
                    <h3 className="text-2xl font-black text-on-surface">Encountered an issue with an order?</h3>
                    <p className="text-on-surface-variant font-medium mt-2 leading-relaxed">
                      Our customer support team is here to help 24/7. Whether it's a delivery delay, product quality concern, or platform bug, we've got you covered.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowComplaintModal(true)}
                    className="flex items-center gap-3 px-10 py-4 bg-red-600 text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-red-600/20 hover:bg-red-700 hover:scale-105 active:scale-95"
                  >
                    <span className="material-symbols-outlined text-xl">report_problem</span>
                    Submit a Complaint
                  </button>
                </div>
              </div>
            )}

            {/* ─── STOCK & PURCHASES ─── */}
            {activeSection === 'stock' && <BuyerStockPurchases orders={rawOrders} />}

            {/* ─── COMPLAINTS & REPORTS ─── */}

            {activeSection === 'complaints' && (
              <div className="max-w-6xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
                {/* Header Banner */}
                <div className="bg-red-500/10 border border-red-500/20 rounded-[2rem] px-10 py-8 flex flex-col md:flex-row items-center gap-8 shadow-sm">
                  <div className="bg-red-600 p-4 rounded-2xl text-white shadow-lg shadow-red-600/20">
                    <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>report_gmailerrorred</span>
                  </div>
                  <div className="text-center md:text-left flex-1">
                    <h1 className="text-3xl font-black text-on-surface tracking-tight">Complaints & Support Hub</h1>
                    <p className="text-on-surface-variant text-base mt-1 font-medium opacity-80">Track your reports, view feedback, and communicate with the administration team.</p>
                  </div>
                  <button 
                    onClick={() => setShowComplaintModal(true)}
                    className="bg-red-600 text-white px-8 py-4 rounded-2xl font-black text-sm flex items-center gap-3 hover:bg-red-700 transition-all shadow-xl shadow-red-600/20 hover:scale-105 active:scale-95"
                  >
                    <span className="material-symbols-outlined text-xl">add</span>
                    New Complaint
                  </button>
                </div>

                {/* Complaint Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5">
                    <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">assignment_late</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Total Reports</p>
                      <h3 className="text-2xl font-black text-on-surface">{complaintsList.length}</h3>
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5">
                    <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">pending_actions</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Pending Review</p>
                      <h3 className="text-2xl font-black text-on-surface">{complaintsList.filter(c => c.status === 'Pending').length}</h3>
                    </div>
                  </div>

                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm flex items-center gap-5">
                    <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-2xl font-black">task_alt</span>
                    </div>
                    <div>
                      <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-1">Resolved Issues</p>
                      <h3 className="text-2xl font-black text-on-surface">{complaintsList.filter(c => c.status === 'Resolved').length}</h3>
                    </div>
                  </div>
                </div>

                {/* Submission History Table */}
                <div className="bg-surface rounded-[2rem] border border-outline-variant/30 shadow-sm overflow-hidden">
                  <div className="px-8 py-6 border-b border-outline-variant/10 flex items-center justify-between bg-surface-container-low/30">
                    <h2 className="text-xl font-black text-on-surface tracking-tight">Submission History</h2>
                    <div className="relative group">
                      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm opacity-50">search</span>
                      <input 
                        type="text" 
                        placeholder="Search issues..." 
                        className="bg-surface-container-low/50 border border-outline-variant/20 rounded-xl py-2 pl-9 pr-4 text-xs font-bold outline-none focus:border-red-500/50 transition-all w-48"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-surface-container-low/50 text-[10px] uppercase font-black text-on-surface-variant tracking-widest border-b border-outline-variant/10">
                        <tr>
                          <th className="px-8 py-5">Issue ID</th>
                          <th className="px-8 py-5">Problem Description</th>
                          <th className="px-8 py-5 text-center">Submission Date</th>
                          <th className="px-8 py-5 text-right">Current Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/10">
                        {complaintsList.length > 0 ? complaintsList.map(item => (
                          <tr 
                            key={item.id} 
                            onClick={() => { setSelectedComplaint(item); setShowComplaintDetailsModal(true); }}
                            className="hover:bg-red-50/30 transition-colors group cursor-pointer"
                          >
                            <td className="px-8 py-5">
                              <span className="font-mono font-black text-red-600 bg-red-50 px-2 py-1 rounded text-xs group-hover:underline">#{item.id}</span>
                            </td>
                            <td className="px-8 py-5">
                              <div className="flex flex-col">
                                <p className="font-bold text-on-surface text-sm group-hover:text-red-600 transition-colors">{item.subject}</p>
                                <p className="text-[11px] text-on-surface-variant opacity-60 mt-0.5">Reported via Platform Dashboard</p>
                              </div>
                            </td>
                            <td className="px-8 py-5 text-center">
                              <span className="text-xs font-bold text-on-surface-variant">
                                {new Date(item.created_at || item.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </td>
                            <td className="px-8 py-5 text-right">
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${
                                item.status === 'Resolved' 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                                : 'bg-amber-50 text-amber-700 border-amber-100'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${item.status === 'Resolved' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan="4" className="px-8 py-20 text-center">
                              <div className="flex flex-col items-center gap-4 opacity-40">
                                <span className="material-symbols-outlined text-6xl">inbox</span>
                                <p className="font-black text-lg">No reports found</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <footer className="p-8 border-t border-outline-variant/30 text-center bg-surface mt-auto">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
              <span className="text-primary font-bold">AgriGov</span>
            </div>
            <p className="text-on-surface-variant text-sm">© 2026 AgriGov Management System. All rights reserved.</p>
          </footer>
          

          {/* ── Bottom Navigation (Mobile Only) ── */}
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-50">
            {[
              { key: 'dashboard', icon: 'dashboard', label: 'Home' },
              { key: 'orders', icon: 'receipt_long', label: 'Orders' },
              { key: 'stock', icon: 'inventory', label: 'Stock' },
              { key: 'complaints', icon: 'report_gmailerrorred', label: 'Support' },
            ].map(item => (
              <button
                key={item.key}
                onClick={() => setActiveSection(item.key)}
                className={`flex flex-col items-center gap-1 transition-all ${activeSection === item.key ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
              >
                <span className={`material-symbols-outlined text-2xl ${activeSection === item.key ? 'fill-1' : ''}`} style={activeSection === item.key ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  {item.icon}
                </span>
                <span className="text-[10px] font-black uppercase tracking-tighter">{item.label}</span>
              </button>
            ))}
          </nav>
        </main>
      </div>

      {/* --- Complaint Details Modal --- */}
      {showComplaintDetailsModal && selectedComplaint && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-surface w-full max-w-2xl rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
               <div className="px-10 py-7 border-b border-outline-variant/30 flex items-center justify-between bg-surface/95 backdrop-blur">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedComplaint.status === 'Resolved' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>
                      <span className="material-symbols-outlined text-2xl">
                        {selectedComplaint.status === 'Resolved' ? 'verified' : 'pending_actions'}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-on-surface leading-none">Complaint Case</h2>
                      <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mt-1">Ref: {selectedComplaint.id}</p>
                    </div>
                  </div>
                  <button onClick={() => setShowComplaintDetailsModal(false)} className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-on-surface-variant">close</span>
                  </button>
               </div>

               <div className="p-10 overflow-y-auto space-y-8">
                  <div className="flex items-center justify-between bg-surface-container-low/50 p-4 rounded-2xl border border-outline-variant/10">
                    <div className="flex items-center gap-4">
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Submission Date</p>
                        <p className="font-bold text-on-surface text-sm">{new Date(selectedComplaint.created_at || selectedComplaint.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      </div>
                      <div className="w-px h-8 bg-outline-variant/20 mx-2"></div>
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Priority / Type</p>
                        <p className="font-bold text-on-surface text-sm">Platform Feedback</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border ${
                        selectedComplaint.status === 'Resolved' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'
                    }`}>
                        {selectedComplaint.status}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest px-1">Subject</p>
                    <p className="text-2xl font-black text-on-surface leading-tight px-1">{selectedComplaint.subject}</p>
                  </div>

                  <div className="bg-surface p-6 rounded-3xl border border-outline-variant/10 shadow-sm space-y-3">
                    <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Your Reported Issue</p>
                    <p className="text-on-surface font-medium leading-relaxed italic opacity-80">"{selectedComplaint.description}"</p>
                  </div>

                  {selectedComplaint.status === 'Resolved' ? (
                    <div className="relative group overflow-hidden animate-in slide-in-from-bottom-4 duration-700 fill-mode-both">
                      {/* Decorative Background Elements */}
                      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors duration-700"></div>
                      
                      <div className="relative bg-white p-8 rounded-[2rem] border border-emerald-500/20 shadow-[0_20px_50px_rgba(16,185,129,0.05)] space-y-6">
                        <div className="flex items-center justify-between border-b border-emerald-500/10 pb-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                              <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Official Resolution</p>
                              <p className="text-sm font-black text-on-surface">Administrative Decision</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-on-surface-variant/60 flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-full border border-outline-variant/10">
                            <span className="material-symbols-outlined text-xs">history</span>
                            {new Date(selectedComplaint.updated_at || Date.now()).toLocaleDateString('en-GB')}
                          </span>
                        </div>

                        <div className="bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100/50 relative">
                          <span className="material-symbols-outlined absolute -top-3 -left-3 text-emerald-200 text-4xl opacity-50 select-none">format_quote</span>
                          <p className="text-on-surface font-black text-xl leading-relaxed relative z-10">
                            {selectedComplaint.admin_response || "The administration has reviewed and resolved this issue."}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 py-3 px-5 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-500/20 animate-pulse">
                          <span className="material-symbols-outlined text-sm">check_circle</span>
                          <p className="text-[10px] font-black uppercase tracking-widest">Case Successfully Resolved</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-surface-container-high/40 p-10 rounded-3xl border border-outline-variant/10 flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface-variant mb-4 animate-pulse">
                        <span className="material-symbols-outlined text-3xl">hourglass_empty</span>
                      </div>
                      <p className="font-black text-on-surface text-lg">In Processing Queue</p>
                      <p className="text-sm text-on-surface-variant mt-2 max-w-sm">The administration team is currently reviewing your report. You will be notified once a resolution is reached.</p>
                    </div>
                  )}
               </div>

               <div className="px-10 py-6 border-t border-outline-variant/30 bg-surface flex justify-between items-center">
                  {selectedComplaint.status === 'Pending' && (
                    <button 
                      onClick={async () => {
                        if (window.confirm("Are you sure you want to withdraw this complaint?")) {
                          try {
                            alert("Complaint withdrawn successfully.");
                            setShowComplaintDetailsModal(false);
                            // refresh logic if needed
                          } catch (err) {
                            console.error(err);
                          }
                        }
                      }}
                      className="px-6 py-3 border border-red-200 text-red-600 rounded-2xl font-black text-xs hover:bg-red-50 transition-all active:scale-95 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      Withdraw Case
                    </button>
                  )}
                  <button 
                    onClick={() => setShowComplaintDetailsModal(false)} 
                    className="px-10 py-3 bg-on-surface text-surface rounded-2xl font-black text-sm hover:opacity-90 transition-all hover:shadow-xl active:scale-95 ml-auto"
                  >
                    Cancel
                  </button>
               </div>
            </div>
          </div>
      )}

      {/* --- Submit Complaint Modal --- */}
      {showComplaintModal && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-surface w-full max-w-lg rounded-[2rem] shadow-2xl border border-outline-variant/20 overflow-hidden">
               <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between bg-surface/95 backdrop-blur">
                  <h2 className="text-xl font-black text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-red-500">report_gmailerrorred</span>
                    Submit Complaint
                  </h2>
                  <button onClick={() => setShowComplaintModal(false)} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-on-surface-variant">close</span>
                  </button>
               </div>
            
            <div className="p-8">
              {!complaintSent ? (
                <div className="space-y-6">
                  <div>
                    <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-1">Subject</label>
                    <input 
                      type="text"
                      value={complaintSubject}
                      onChange={(e) => setComplaintSubject(e.target.value)}
                      placeholder="e.g., Late Delivery, Damaged Item..."
                      className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-4 py-3 outline-none focus:border-red-500 transition-all font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-1">Problem Description</label>
                    <textarea 
                      value={complaint}
                      onChange={(e) => setComplaint(e.target.value)}
                      placeholder="Describe the issue you encountered in detail..."
                      className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 min-h-[180px] outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/10 transition-all font-medium text-sm leading-relaxed"
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button 
                      onClick={() => setShowComplaintModal(false)} 
                      className="px-6 py-3 font-black text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleSendComplaint} 
                      disabled={!complaint.trim() || !complaintSubject.trim()}
                      className="px-10 py-3 bg-red-600 text-white font-black rounded-xl cursor-pointer shadow-lg shadow-red-600/20 hover:bg-red-700 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 disabled:shadow-none"
                    >
                      Send Report
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 py-10 text-center animate-in zoom-in-95 duration-500">
                  <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-2">
                    <span className="material-symbols-outlined text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  </div>
                  <h3 className="text-2xl font-black text-on-surface">Report Submitted!</h3>
                  <p className="text-on-surface-variant font-medium max-w-[280px]">
                    Your complaint has been logged. Our administration team will review it and get back to you soon.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── Order Details Modal ── */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-surface w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden border border-outline-variant/30 animate-in zoom-in-95 duration-300">
            {/* Modal Header */}
            <div className="p-8 bg-primary text-white flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black">Order Details</h2>
                <p className="text-white/80 text-sm font-bold opacity-90 uppercase tracking-widest mt-0.5">Order #{selectedOrder.id}</p>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => handleDownloadPDF('buyer-order-details', `Order_Summary_${selectedOrder.id}`)}
                  className="w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all hover:scale-110 active:scale-95 text-white"
                >
                  <span className="material-symbols-outlined text-2xl">download</span>
                </button>
                <button onClick={() => setSelectedOrder(null)} className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center transition-all hover:scale-110 active:scale-95 text-white">
                  <span className="material-symbols-outlined text-2xl font-black">close</span>
                </button>
              </div>
            </div>

            <div id="buyer-order-details" className="p-8 max-h-[75vh] overflow-y-auto space-y-8 scrollbar-hide bg-white">
              {/* --- 1. Order Status Stepper --- */}
              <div className="bg-surface-container-low/50 p-6 rounded-[2rem] border border-outline-variant/20">
                <div className="flex justify-between items-center relative px-2">
                  {/* Progress Line */}
                  <div className="absolute top-5 left-10 right-10 h-1 bg-outline-variant/30 -z-10 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary transition-all duration-1000" 
                      style={{ width: selectedOrder.status === 'delivered' ? '100%' : selectedOrder.status === 'shipped' ? '50%' : '0%' }}
                    ></div>
                  </div>

                  {[
                    { key: 'paid', label: 'Confirmed', icon: 'check_circle' },
                    { key: 'shipped', label: 'On the Way', icon: 'local_shipping' },
                    { key: 'delivered', label: 'Delivered', icon: 'verified' }
                  ].map((step, idx) => {
                    const isCompleted = ['paid', 'shipped', 'delivered'].indexOf(selectedOrder.status) >= idx;
                    const isActive = selectedOrder.status === step.key;
                    return (
                      <div key={step.key} className="flex flex-col items-center gap-3 relative z-10">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 ${isCompleted ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'bg-surface border-2 border-outline-variant/50 text-on-surface-variant opacity-60'}`}>
                          <span className="material-symbols-outlined text-sm font-black">{step.icon}</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-tighter ${isCompleted ? 'text-primary' : 'text-on-surface-variant opacity-60'}`}>{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* --- 2. Information Grid --- */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Farmer Details */}
                <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm space-y-4">
                  <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-3">
                    <span className="material-symbols-outlined text-primary bg-primary/10 p-2 rounded-xl">agriculture</span>
                    <h3 className="font-black text-on-surface text-sm uppercase tracking-widest">Farmer Details</h3>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Supplier Name</p>
                      <p className="text-sm font-black text-on-surface">{selectedOrder.farmer_name}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Contact Number</p>
                      <p className="text-sm font-black text-primary">{selectedOrder.farmer_phone}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Farm Location</p>
                      <p className="text-sm font-bold text-on-surface-variant leading-tight">{selectedOrder.farmer_address}</p>
                    </div>
                  </div>
                </div>

                {/* Transporter Details */}
                {(selectedOrder.status === 'shipped' || selectedOrder.status === 'delivered') && selectedOrder.transporter_name ? (
                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm space-y-4 border-l-4 border-l-blue-500 animate-in slide-in-from-right-4">
                    <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-3">
                      <span className="material-symbols-outlined text-blue-600 bg-blue-50 p-2 rounded-xl">local_shipping</span>
                      <h3 className="font-black text-on-surface text-sm uppercase tracking-widest">Delivery Info</h3>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Transporter Name</p>
                        <p className="text-sm font-black text-on-surface">{selectedOrder.transporter_name}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Contact Number</p>
                        <p className="text-sm font-black text-blue-600">{selectedOrder.transporter_phone}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest opacity-60">Vehicle</p>
                        <p className="text-sm font-black text-on-surface">{selectedOrder.vehicle_name || 'Agri Transporter'}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-surface-container-lowest/50 p-6 rounded-[2rem] border border-dashed border-outline-variant/50 flex flex-col items-center justify-center text-center opacity-60 grayscale">
                    <span className="material-symbols-outlined text-4xl mb-2">pending_actions</span>
                    <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Waiting for Transport</p>
                  </div>
                )}
              </div>

              {/* --- 3. Order Items --- */}
              <div className="bg-surface rounded-[2rem] border border-outline-variant/30 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-outline-variant/20 bg-surface-container-low/30">
                  <h3 className="font-black text-on-surface text-sm uppercase tracking-widest flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-600">list_alt</span>
                    Order Summary
                  </h3>
                </div>
                <div className="divide-y divide-outline-variant/10">
                  {selectedOrder.items?.map((item, i) => (
                    <div key={i} className="p-5 flex items-center justify-between hover:bg-surface-container-low transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden border border-outline-variant/20">
                          <img src={getImageUrl(item.product_image)} alt={item.product_name} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <p className="font-black text-on-surface text-sm">{item.product_name}</p>
                          <p className="text-[11px] font-bold text-on-surface-variant opacity-60">QTY: {item.quantity}</p>
                        </div>
                      </div>
                      <p className="font-black text-primary text-sm">{(item.quantity * item.price_at_purchase).toLocaleString()} DZD</p>
                    </div>
                  ))}
                </div>
                <div className="p-6 bg-surface-container-low/50 flex justify-between items-center border-t border-outline-variant/20">
                  <span className="text-xs font-black uppercase text-on-surface-variant tracking-widest">Total Amount</span>
                  <span className="text-xl font-black text-primary">{parseFloat(selectedOrder.total_amount).toLocaleString()} DZD</span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 bg-surface border-t border-outline-variant/20 flex gap-3 justify-end">
              <button 
                onClick={() => setSelectedOrder(null)}
                className="px-8 py-3 bg-on-surface text-surface rounded-2xl font-black text-sm hover:opacity-90 transition-all hover:shadow-lg active:scale-95"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      <ChatWidget role="BUYER" />

      {/* ── Bottom Navigation (Mobile Only) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-[100]">
        {[
          { key: 'dashboard', icon: 'dashboard', label: 'Home' },
          { key: 'orders', icon: 'receipt_long', label: 'Orders' },
          { key: 'stock', icon: 'inventory', label: 'Stock' },
          { key: 'complaints', icon: 'report_gmailerrorred', label: 'Support' },
        ].map(item => (
          <button
            key={item.key}
            onClick={() => setActiveSection(item.key)}
            className={`flex flex-col items-center gap-1 transition-all ${activeSection === item.key ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
          >
            <span className={`material-symbols-outlined text-2xl ${activeSection === item.key ? 'fill-1' : ''}`} style={activeSection === item.key ? { fontVariationSettings: "'FILL' 1" } : {}}>
              {item.icon}
            </span>
            <span className="text-[10px] font-black uppercase tracking-tighter">{t(item.key)}</span>
          </button>
        ))}
      </nav>

    </div>
  );
}
