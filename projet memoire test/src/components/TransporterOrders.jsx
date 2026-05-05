import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { getTransporterMissions, getFarmerProfile } from '../services/api';

const BASE_URL = 'http://127.0.0.1:8000';

export default function TransporterOrders() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  
  const [missions, setMissions] = useState([]);
  const [profile, setProfile] = useState({ full_name: '', photo: null });
  const [loading, setLoading] = useState(true);
  
  // Filtering state
  const [dateFilter, setDateFilter] = useState('all'); // all, today, month, year, custom
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const getImageUrl = (url) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${BASE_URL}${url}`;
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [missionsData, profileData] = await Promise.all([
          getTransporterMissions(),
          getFarmerProfile()
        ]);
        setMissions(missionsData);
        setProfile({
          full_name: profileData.full_name || profileData.username,
          photo: getImageUrl(profileData.profile_photo_url || profileData.profile_photo)
        });
      } catch (error) {
        console.error("Orders fetch error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredMissions = useMemo(() => {
    let result = missions;

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(m => 
        m.id.toString().includes(q) ||
        (m.farmer_name || '').toLowerCase().includes(q) ||
        (m.buyer_name || '').toLowerCase().includes(q) ||
        (m.status || '').toLowerCase().includes(q)
      );
    }

    // Date filter
    if (dateFilter !== 'all') {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const yearStart = new Date(now.getFullYear(), 0, 1);

      result = result.filter(m => {
        const d = new Date(m.created_at);
        if (isNaN(d.getTime())) return false;

        switch (dateFilter) {
          case 'today': return d >= todayStart;
          case 'month': return d >= monthStart;
          case 'year': return d >= yearStart;
          case 'custom': {
            const start = customStartDate ? new Date(customStartDate + 'T00:00:00') : null;
            const end = customEndDate ? new Date(customEndDate + 'T23:59:59') : null;
            if (start && end) return d >= start && d <= end;
            if (start) return d >= start;
            if (end) return d <= end;
            return true;
          }
          default: return true;
        }
      });
    }

    return result;
  }, [missions, dateFilter, customStartDate, customEndDate, searchQuery]);

  const summary = useMemo(() => {
    const count = filteredMissions.length;
    const total = filteredMissions.reduce((sum, m) => sum + parseFloat(m.total_amount || 0), 0);
    return { count, total };
  }, [filteredMissions]);

  const handleLogout = () => {
    localStorage.removeItem('agrigov_token');
    localStorage.removeItem('agrigov_role');
    navigate('/login');
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'delivered': return 'bg-green-100 text-green-700 border-green-200';
      case 'shipped': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'processing': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'paid': return 'bg-purple-100 text-purple-700 border-purple-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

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

        {/* Sidebar */}
        <aside className={`
          fixed lg:sticky top-0 h-screen z-[70] transition-transform duration-300 ease-in-out
          ${isMobileSidebarOpen ? 'translate-x-0' : (i18n.language === 'ar' ? 'translate-x-full' : '-translate-x-full')}
          lg:translate-x-0 w-72 bg-surface flex flex-col print:hidden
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
            <div onClick={() => { navigate('/transporter/dashboard'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">dashboard</span>
              <span>{t('dashboard')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/profile'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">person</span>
              <span>{t('profile')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/requests'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">assignment</span>
              <span>{t('requests')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/missions'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">local_shipping</span>
              <span>{t('missions')}</span>
            </div>
            <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02] cursor-pointer font-bold transition-all group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>list_alt</span>
              <span>{t('orders')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/complaints'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">report_gmailerrorred</span>
              <span>{t('complaints')}</span>
            </div>
          </nav>

          <div className="p-6 border-t border-outline-variant/30">
            <div className="flex items-center gap-4 p-3 bg-surface-container-low rounded-[1.5rem] border border-outline-variant/20 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary font-black text-xl shadow-inner shrink-0 overflow-hidden bg-center bg-cover"
                   style={profile.photo ? { backgroundImage: `url("${profile.photo}")` } : {}}>
                {!profile.photo && (profile.full_name?.charAt(0).toUpperCase() || 'T')}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-black truncate text-on-surface">{profile.full_name}</p>
                <p className="text-[11px] text-on-surface-variant truncate font-bold opacity-60 uppercase tracking-widest">{t('transporter_account', 'Transporter Account')}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Body */}
        <main className="flex-1 flex flex-col min-h-screen w-full relative">
          {/* Header */}
          <header className="h-18 bg-surface/80 backdrop-blur-md border-b border-outline-variant/30 px-4 md:px-8 flex items-center justify-between sticky top-0 z-40 print:hidden">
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
                <input 
                  className="w-full bg-surface-container-lowest border-2 border-outline-variant/30 rounded-2xl pl-12 pr-4 py-2.5 text-sm font-medium focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none" 
                  placeholder={t('search')} 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 ml-auto">
              <LanguageSwitcher />
              <NotificationDropdown role="transporter" />
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          <div className="p-4 md:p-8 flex flex-col gap-8 w-full max-w-[1600px] mx-auto print:p-0 print:m-0 print:max-w-none print:block">
            {/* --- Printable Header (Hidden on screen) --- */}
            <div className="hidden print:block mb-8 border-b-2 border-slate-800 pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
                    AgriGov Transport Report
                  </h1>
                  <p className="text-slate-500 font-bold mt-1">Official Transport Missions Summary</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-600 uppercase tracking-wider">Date Generated</p>
                  <p className="text-lg font-black text-slate-900">{new Date().toLocaleDateString()}</p>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="size-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black text-xl overflow-hidden bg-center bg-cover" style={profile.photo ? { backgroundImage: `url("${profile.photo}")` } : {}}>
                  {!profile.photo && (profile.full_name?.charAt(0).toUpperCase() || 'T')}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Transporter Info</p>
                  <p className="text-lg font-black text-slate-900">{profile.full_name || 'Agri Transporter'}</p>
                </div>
              </div>
            </div>

            {/* Page Title & Summary Cards */}
            <div className="flex flex-col gap-6 print:hidden">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex flex-col gap-1">
                  <h1 className="text-3xl font-black text-primary tracking-tight">{t('transport_orders')}</h1>
                  <p className="text-slate-500 font-medium">{t('transport_orders_desc')}</p>
                </div>
                <button 
                  onClick={() => window.print()}
                  disabled={filteredMissions.length === 0}
                  className="flex items-center gap-2 bg-slate-800 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                >
                  <span className="material-symbols-outlined text-[20px]">print</span>
                  Print Report
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-outline-variant/30 flex items-center gap-6">
                  <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-3xl">list_alt</span>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Total Filtered Orders</p>
                    <p className="text-2xl font-black text-slate-800">{summary.count}</p>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-outline-variant/30 flex items-center gap-6">
                  <div className="size-14 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-3xl">payments</span>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Total Revenue (Period)</p>
                    <p className="text-2xl font-black text-slate-800">{summary.total.toLocaleString()} DZD</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white p-6 rounded-2xl border border-outline-variant/30 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-6 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: t('all_time') },
                  { id: 'today', label: t('today') },
                  { id: 'month', label: t('this_month') },
                  { id: 'year', label: t('this_year') },
                  { id: 'custom', label: t('custom_range') },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setDateFilter(f.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      dateFilter === f.id 
                        ? 'bg-primary text-white shadow-md shadow-primary/20' 
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {dateFilter === 'custom' && (
                <div className="flex items-center gap-3 animate-in fade-in slide-in-from-left-2">
                  <div className="flex flex-col gap-1">
                    <input 
                      type="date" 
                      className="bg-slate-50 border border-outline-variant/30 rounded-lg px-3 py-1.5 text-xs font-medium outline-none focus:border-primary"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                    />
                  </div>
                  <span className="text-slate-400 font-black text-xs">TO</span>
                  <div className="flex flex-col gap-1">
                    <input 
                      type="date" 
                      className="bg-slate-50 border border-outline-variant/30 rounded-lg px-3 py-1.5 text-xs font-medium outline-none focus:border-primary"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-3xl border border-outline-variant/30 shadow-sm overflow-hidden print:shadow-none print:border-none print:rounded-none">
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-outline-variant/30">
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Order ID</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Farmer</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Buyer</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center">Status</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center">Date</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-right">Amount</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center print:hidden">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-20 text-center text-slate-500 font-bold">Loading orders...</td>
                      </tr>
                    ) : filteredMissions.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-20 text-center text-slate-500 font-bold">No orders found for the selected period.</td>
                      </tr>
                    ) : filteredMissions.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-6 py-5">
                          <span className="text-sm font-mono font-bold text-primary bg-primary/5 px-2 py-1 rounded">#ORD-{m.id}</span>
                        </td>
                        <td className="px-6 py-5">
                          <p className="text-sm font-bold text-slate-800">{m.farmer_name || 'Agri Farmer'}</p>
                          <p className="text-[10px] text-slate-400 font-medium">Verified Supplier</p>
                        </td>
                        <td className="px-6 py-5">
                          <p className="text-sm font-bold text-slate-800">{m.buyer_name || 'Market Buyer'}</p>
                          <p className="text-[10px] text-slate-400 font-medium">{m.shipping_address?.split(',')[0]}</p>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase border ${getStatusColor(m.status)}`}>
                            {m.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <p className="text-sm font-medium text-slate-700">{new Date(m.created_at).toLocaleDateString()}</p>
                          <p className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </td>
                        <td className="px-6 py-5 text-right">
                          <p className="text-sm font-black text-slate-900">{parseFloat(m.total_amount).toLocaleString()} DZD</p>
                        </td>
                        <td className="px-6 py-5 text-center print:hidden">
                          <button 
                            onClick={() => navigate('/transporter/missions', { state: { mission: m } })}
                            className="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                            title="View Details"
                          >
                            <span className="material-symbols-outlined text-lg">visibility</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* --- Printable Footer (Hidden on screen) --- */}
            <div className="hidden print:block mt-8 pt-8 border-t-2 border-slate-800">
              <div className="flex justify-between items-end">
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">Total Filtered Orders: <span className="text-slate-900 font-black">{summary.count}</span></p>
                  <p className="text-sm font-bold text-slate-600">Total Revenue Generated: <span className="text-slate-900 font-black">{summary.total.toLocaleString()} DZD</span></p>
                </div>
                <div className="text-center w-64">
                  <p className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-8">Authorized Signature</p>
                  <div className="border-b border-slate-400 w-full mb-2"></div>
                  <p className="text-xs font-medium text-slate-400">Sign & Date</p>
                </div>
              </div>
            </div>

          </div>
        </main>
      </div>
      {/* ── Bottom Navigation (Mobile Only) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-[100] print:hidden">
        {[
          { key: 'dashboard', icon: 'dashboard', label: 'Home' },
          { key: 'missions', icon: 'local_shipping', label: 'Missions' },
          { key: 'requests', icon: 'assignment', label: 'Requests' },
          { key: 'complaints', icon: 'report_gmailerrorred', label: 'Support' },
        ].map(item => (
          <button
            key={item.key}
            onClick={() => navigate(`/transporter/${item.key === 'dashboard' ? '' : item.key}`)}
            className={`flex flex-col items-center gap-1 transition-all ${location.pathname.includes(item.key) || (item.key === 'dashboard' && location.pathname === '/transporter') ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
          >
            <span className={`material-symbols-outlined text-2xl ${(location.pathname.includes(item.key) || (item.key === 'dashboard' && location.pathname === '/transporter')) ? 'fill-1' : ''}`} style={(location.pathname.includes(item.key) || (item.key === 'dashboard' && location.pathname === '/transporter')) ? { fontVariationSettings: "'FILL' 1" } : {}}>
              {item.icon}
            </span>
            <span className="text-[10px] font-black uppercase tracking-tighter">{t(item.key)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
