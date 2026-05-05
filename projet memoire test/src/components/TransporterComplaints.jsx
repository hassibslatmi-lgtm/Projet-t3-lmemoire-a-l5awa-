import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { getComplaints, createComplaint, getFarmerProfile } from '../services/api';

const BASE_URL = 'http://127.0.0.1:8000';

export default function TransporterComplaints() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  
  const token = localStorage.getItem('agrigov_token');
  const [profile, setProfile] = useState({ full_name: '', photo: null });

  // Complaint State
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showComplaintDetailsModal, setShowComplaintDetailsModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [complaint, setComplaint] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintSent, setComplaintSent] = useState(false);
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [complaintsList, setComplaintsList] = useState([]);

  useEffect(() => {
    fetchComplaintsData();
    fetchProfileData();
  }, []);

  const fetchProfileData = async () => {
    try {
      const profileData = await getFarmerProfile();
      setProfile({
        full_name: profileData.full_name || profileData.username,
        photo: profileData.profile_photo_url ? (profileData.profile_photo_url.startsWith('http') ? profileData.profile_photo_url : `${BASE_URL}${profileData.profile_photo_url}`) : null
      });
    } catch (error) {
      console.error("Profile fetch error:", error);
    }
  };

  const fetchComplaintsData = async () => {
    setLoadingComplaints(true);
    try {
      const data = await getComplaints();
      // Filter for transporter role if necessary, though backend usually handles this based on token
      setComplaintsList(data);
    } catch (error) {
      console.error("Failed to fetch complaints", error);
    } finally {
      setLoadingComplaints(false);
    }
  };

  const handleSendComplaint = async () => {
    if (!complaintSubject || !complaint) {
      alert("Please fill in both subject and description.");
      return;
    }

    try {
      await createComplaint({
        subject: complaintSubject,
        description: complaint,
        category: 'Transporter Issue'
      });
      setComplaintSent(true);
      setComplaint('');
      setComplaintSubject('');
      fetchComplaintsData();
      setTimeout(() => {
        setShowComplaintModal(false);
        setComplaintSent(false);
      }, 2000);
    } catch (error) {
      alert("Failed to send complaint: " + (error.data?.error || "Unknown error"));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('agrigov_token');
    localStorage.removeItem('agrigov_role');
    navigate('/login');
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
            <div onClick={() => { navigate('/transporter/requests'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">assignment</span>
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
            <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-red-600 text-white shadow-xl shadow-red-600/20 scale-[1.02] cursor-pointer font-bold transition-all group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>report_gmailerrorred</span>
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
                <p className="text-sm font-black truncate text-on-surface">{profile.full_name || 'Transporter'}</p>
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
              <LanguageSwitcher />
              <NotificationDropdown role="transporter" />
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          <div className="flex-grow flex flex-col p-4 md:p-8 gap-8 max-w-7xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Page Header */}
            <div className="bg-red-500/5 border border-red-500/15 rounded-2xl px-8 py-6 flex items-center gap-5">
              <div className="bg-red-500 p-3 rounded-xl text-white">
                <span className="material-symbols-outlined text-3xl">report_gmailerrorred</span>
              </div>
              <div>
                <h1 className="text-2xl font-black text-on-surface">Complaints & Support</h1>
                <p className="text-on-surface-variant text-sm mt-1">Report issues regarding missions, routes, or payments to the administration.</p>
              </div>
            </div>

            {/* Complaints List */}
            <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
              <div className="px-8 py-6 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-low/30">
                <h2 className="font-bold text-on-surface">Your Submissions</h2>
                <button 
                  onClick={() => setShowComplaintModal(true)} 
                  className="bg-red-600 text-white px-5 py-2 rounded-xl text-sm font-black flex items-center gap-2 hover:bg-red-700 transition-colors shadow-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">add</span>
                  New Complaint
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold border-b border-outline-variant/30">
                    <tr>
                      <th className="px-8 py-4">ID</th>
                      <th className="px-8 py-4">Subject</th>
                      <th className="px-8 py-4">Submission Date</th>
                      <th className="px-8 py-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loadingComplaints ? (
                      <tr>
                        <td colSpan="4" className="px-8 py-12 text-center text-on-surface-variant font-medium">Loading your complaints...</td>
                      </tr>
                    ) : complaintsList.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="px-8 py-12 text-center text-on-surface-variant font-medium">No complaints found.</td>
                      </tr>
                    ) : (
                      complaintsList.map(item => (
                        <tr 
                          key={item.id} 
                          onClick={() => { setSelectedComplaint(item); setShowComplaintDetailsModal(true); }}
                          className="hover:bg-surface-container-lowest transition-colors cursor-pointer group"
                        >
                          <td className="px-8 py-4 font-mono font-bold text-primary text-sm group-hover:underline">#{item.id}</td>
                          <td className="px-8 py-4">
                            <p className="font-bold text-on-surface">{item.subject}</p>
                          </td>
                          <td className="px-8 py-4 text-sm font-medium text-on-surface-variant">
                            {new Date(item.created_at || item.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                          </td>
                          <td className="px-8 py-4 text-right">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              item.status === 'Resolved' ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-amber-100 text-amber-700 border border-amber-200'
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* New Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <div className="bg-surface w-full max-w-lg rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
            <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
              <h2 className="text-xl font-black">New Support Request</h2>
              <button onClick={() => setShowComplaintModal(false)} className="material-symbols-outlined cursor-pointer hover:bg-surface-container rounded-full p-2">close</button>
            </div>
            <div className="p-8 space-y-6">
              {complaintSent ? (
                <div className="flex flex-col items-center py-12 text-center animate-in zoom-in duration-300">
                  <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>
                  <h3 className="text-xl font-black">Complaint Sent!</h3>
                  <p className="text-on-surface-variant">Our team will review your report shortly.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase tracking-widest text-on-surface-variant ml-1">Subject</label>
                    <input 
                      type="text" 
                      placeholder="Issue Title (e.g. Missing Payment, Route Error)"
                      className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                      value={complaintSubject}
                      onChange={(e) => setComplaintSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase tracking-widest text-on-surface-variant ml-1">Description</label>
                    <textarea 
                      rows="4" 
                      placeholder="Please provide details about your issue..."
                      className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                      value={complaint}
                      onChange={(e) => setComplaint(e.target.value)}
                    ></textarea>
                  </div>
                  <button 
                    onClick={handleSendComplaint}
                    className="w-full bg-red-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-red-700 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined">send</span>
                    Submit Complaint
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Complaint Details Modal */}
      {showComplaintDetailsModal && selectedComplaint && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <div className="bg-surface w-full max-w-xl rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden">
            <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
              <h2 className="text-xl font-black">Complaint Details</h2>
              <button onClick={() => setShowComplaintDetailsModal(false)} className="material-symbols-outlined cursor-pointer hover:bg-surface-container rounded-full p-2">close</button>
            </div>
            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">Status</p>
                  <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider ${
                    selectedComplaint.status === 'Resolved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {selectedComplaint.status}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">ID</p>
                  <p className="font-mono font-bold text-primary">#{selectedComplaint.id}</p>
                </div>
              </div>
              
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">Subject</p>
                <p className="text-lg font-black">{selectedComplaint.subject}</p>
              </div>

              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/30">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-2">Description</p>
                <p className="text-on-surface-variant leading-relaxed font-medium">{selectedComplaint.description}</p>
              </div>

              {selectedComplaint.response && (
                <div className="bg-primary/5 p-6 rounded-2xl border border-primary/20">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary mb-2">Admin Response</p>
                  <p className="text-on-surface font-bold leading-relaxed">{selectedComplaint.response}</p>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 text-[10px] font-black uppercase tracking-widest text-on-surface-variant/50">
                <p>Submitted: {new Date(selectedComplaint.created_at || selectedComplaint.date).toLocaleString()}</p>
                {selectedComplaint.resolved_at && <p>Resolved: {new Date(selectedComplaint.resolved_at).toLocaleString()}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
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
            className={`flex flex-col items-center gap-1 transition-all ${location.pathname.includes(item.key) || (item.key === 'dashboard' && (location.pathname === '/transporter' || location.pathname === '/transporter/dashboard')) ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
          >
            <span className={`material-symbols-outlined text-2xl ${(location.pathname.includes(item.key) || (item.key === 'dashboard' && (location.pathname === '/transporter' || location.pathname === '/transporter/dashboard'))) ? 'fill-1' : ''}`} style={(location.pathname.includes(item.key) || (item.key === 'dashboard' && (location.pathname === '/transporter' || location.pathname === '/transporter/dashboard'))) ? { fontVariationSettings: "'FILL' 1" } : {}}>
              {item.icon}
            </span>
            <span className="text-[10px] font-black uppercase tracking-tighter">{t(item.key)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
