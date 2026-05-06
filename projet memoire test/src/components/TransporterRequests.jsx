import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  getAvailableMissions, 
  acceptMission, 
  rejectMission, 
  getName, 
  clearAuth 
} from '../services/api';
import NotificationDropdown from './NotificationDropdown';

import { useTranslation } from 'react-i18next';

export default function TransporterRequests() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const profilePic = 'https://images.unsplash.com/photo-1541703138379-99a3c9b74074?auto=format&fit=crop&q=80&w=300';
  
  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState('accepted');
  const [activeFilter, setActiveFilter] = useState('Newest');
  const [revealedContacts, setRevealedContacts] = useState({});

  useEffect(() => {
    fetchMissions();
    if (location.state?.openHistoryModal) {
      setShowHistory(true);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const fetchMissions = async () => {
    try {
      setLoading(true);
      const data = await getAvailableMissions();
      setMissions(data);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (id) => {
    try {
      await acceptMission(id);
      alert("✅ Mission Accepted!");
      fetchMissions(); // تحديث القائمة
    } catch (err) {
      alert(err.data?.error || "Error accepting mission");
    }
  };

  const handleReject = async (id) => {
    try {
      // استدعاء الـ API للرفض
      await rejectMission(id);
      // نقوم بحذفها من القائمة في الواجهة مباشرة (Client-side filtering)
      setMissions(prev => prev.filter(m => m.id !== id));
      alert("⚠️ Mission Rejected (It won't show in your list)");
    } catch (err) {
      alert("Error rejecting mission");
    }
  };

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const sortedMissions = useMemo(() => {
    let sorted = [...missions];
    if (activeFilter === 'Price') {
      sorted.sort((a, b) => b.total_amount - a.total_amount);
    } else if (activeFilter === 'Newest') {
      sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
    return sorted;
  }, [activeFilter, missions]);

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
            <div onClick={() => { navigate('/transporter/dashboard'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">dashboard</span>
              <span>{t('dashboard')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/profile'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">person</span>
              <span>{t('profile')}</span>
            </div>
            <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02] cursor-pointer font-bold transition-all group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>assignment</span>
              <span>{t('requests')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/missions'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">local_shipping</span>
              <span>{t('missions')}</span>
            </div>
            <div onClick={() => { navigate('/transporter/orders'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">list_alt</span>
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
                   style={{ backgroundImage: `url("${profilePic}")` }}>
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-black truncate text-on-surface">{getName() || "Ahmed Transporter"}</p>
                <p className="text-[11px] text-on-surface-variant truncate font-bold opacity-60 uppercase tracking-widest">{t('transporter_account', 'Transporter Account')}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Body */}
        <main className="flex-1 flex flex-col min-h-screen w-full relative">
          {/* Header */}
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
              <div className="hidden sm:flex items-center gap-2">
                <NotificationDropdown role="transporter" />
              </div>
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          <div className="p-4 md:px-10 md:py-8 space-y-6 flex-1 w-full max-w-5xl mx-auto">
            <h1 className="text-3xl font-black text-primary tracking-tight mt-2">Available Delivery Requests</h1>

            {/* Requests List */}
            <div className="grid grid-cols-1 gap-6">
              {loading ? (
                <div className="text-center py-10">Loading...</div>
              ) : sortedMissions.map((mission) => (
                <div key={mission.id} className="flex flex-col md:flex-row items-stretch rounded-2xl overflow-hidden border border-outline-variant/50 bg-surface shadow-sm">
                  {/* Image */}
                  <div className="w-full md:w-72 h-48 md:h-auto bg-center bg-cover" 
                       style={{ backgroundImage: `url(${mission.items?.[0]?.product_image ? `http://127.0.0.1:8000${mission.items[0].product_image}` : 'https://via.placeholder.com/600'})` }}>
                  </div>

                  <div className="flex-1 p-6 flex flex-col gap-4">
                    <div className="flex justify-between">
                      <h2 className="text-xl font-bold text-primary">Order #{mission.id}</h2>
                      <div className="text-right">
                        <p className="text-2xl font-black text-primary">{mission.total_amount} DZD</p>
                      </div>
                    </div>

                    <div className="bg-surface-container-lowest border border-outline-variant/30 p-4 rounded-xl space-y-3">
                      <div className="flex gap-2 text-sm">
                        <span className="material-symbols-outlined text-primary">location_on</span>
                        <p><strong>From:</strong> {mission.pickup_address}</p>
                      </div>
                      <div className="flex gap-2 text-sm">
                        <span className="material-symbols-outlined text-orange-600">flag</span>
                        <p><strong>To:</strong> {mission.shipping_address}</p>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button 
                        onClick={() => handleAccept(mission.id)}
                        className="flex-1 bg-primary text-white rounded-xl h-11 font-bold flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-lg">check_circle</span> Accept
                      </button>
                      
                      <button 
                         onClick={() => setRevealedContacts(prev => ({ ...prev, [mission.id]: true }))}
                         className="flex-1 border border-primary/30 text-primary rounded-xl h-11 font-bold flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-lg">call</span>
                        {revealedContacts[mission.id] ? mission.farmer_phone : "Contact"}
                      </button>

                      <button 
                        onClick={() => handleReject(mission.id)}
                        className="px-6 border border-red-200 text-red-600 rounded-xl h-11 font-bold hover:bg-red-50 transition-colors">
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* History Button */}
            <div className="mt-8 pt-8 border-t flex justify-center pb-12">
               <button onClick={() => setShowHistory(true)} className="flex items-center gap-3 px-8 py-4 bg-slate-800 text-white rounded-2xl font-bold">
                 <span className="material-symbols-outlined">history</span> View Missions History
               </button>
            </div>
          </div>
        </main>
      </div>
      
      {/* ── Bottom Navigation (Mobile Only) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-[100]">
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