import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import { getTransporterMissions, getFarmerProfile } from '../services/api';

const BASE_URL = 'http://127.0.0.1:8000';

export default function TransporterOrders() {
  const navigate = useNavigate();
  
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
        {/* Sidebar */}
        <aside className="hidden md:flex w-64 bg-surface border-r border-outline-variant/30 flex-col fixed h-full z-50">
          <div className="p-6 flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => navigate('/home')}>
            <div className="bg-primary p-2 rounded-lg text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
            </div>
            <h2 className="text-primary text-xl font-bold tracking-tight">AgriGov</h2>
          </div>
          <nav className="flex-1 px-4 space-y-2 mt-4">
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/dashboard')}>
              <span className="material-symbols-outlined">dashboard</span>
              <span>Dashboard</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/profile')}>
              <span className="material-symbols-outlined">person</span>
              <span>Profile</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/requests')}>
              <span className="material-symbols-outlined">assignment</span>
              <span>Requests</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/missions')}>
              <span className="material-symbols-outlined">local_shipping</span>
              <span>My Missions</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary text-on-primary shadow-md shadow-primary/20 cursor-pointer font-medium">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>list_alt</span>
              <span>Orders</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/complaints')}>
              <span className="material-symbols-outlined">report_gmailerrorred</span>
              <span>Complaints</span>
            </div>
          </nav>

          <div className="p-4 border-t border-outline-variant/30">
            <div className="flex items-center gap-3 p-2 bg-surface-container rounded-xl cursor-default">
              <div className="w-10 h-10 rounded-full bg-center bg-cover border border-outline-variant/50 bg-slate-100 flex items-center justify-center text-primary font-bold"
                   style={profile.photo ? { backgroundImage: `url("${profile.photo}")` } : {}}>
                {!profile.photo && (profile.full_name?.charAt(0).toUpperCase() || 'T')}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-bold truncate text-on-surface">{profile.full_name}</p>
                <p className="text-xs text-on-surface-variant truncate">Transporter Account</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Body */}
        <main className="flex-1 md:ml-64 flex flex-col min-h-screen">
          {/* Header */}
          <header className="h-16 bg-white border-b border-outline-variant/30 px-4 md:px-8 flex items-center justify-between sticky top-0 z-40 relative shadow-sm">
            <div className="md:hidden flex items-center gap-2 text-primary font-bold text-lg mr-4">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
            </div>
            <div className="flex-1 max-w-md hidden sm:block">
              <div className="relative group">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors">search</span>
                <input 
                  className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none" 
                  placeholder="Search orders, farmers, buyers..." 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-4 ml-auto">
              <NotificationDropdown role="transporter" />
              <div className="h-8 w-px bg-outline-variant/30 mx-2 hidden sm:block"></div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg transition-colors text-sm font-semibold cursor-pointer">
                <span className="material-symbols-outlined text-lg">logout</span>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          <div className="p-4 md:p-8 flex flex-col gap-8 w-full max-w-[1600px] mx-auto">
            {/* Page Title & Summary Cards */}
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h1 className="text-3xl font-black text-primary tracking-tight">Transport Orders</h1>
                <p className="text-slate-500 font-medium">Detailed history and analytics for all your missions.</p>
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
            <div className="bg-white p-6 rounded-2xl border border-outline-variant/30 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today' },
                  { id: 'month', label: 'This Month' },
                  { id: 'year', label: 'This Year' },
                  { id: 'custom', label: 'Custom Range' },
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
            <div className="bg-white rounded-3xl border border-outline-variant/30 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-outline-variant/30">
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Order ID</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Farmer</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest">Buyer</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center">Status</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center">Date</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-right">Amount</th>
                      <th className="px-6 py-4 text-[11px] font-black text-slate-500 uppercase tracking-widest text-center">Actions</th>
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
                        <td className="px-6 py-5 text-center">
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
          </div>
        </main>
      </div>
    </div>
  );
}
