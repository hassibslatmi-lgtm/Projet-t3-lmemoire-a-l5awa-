import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';

export default function TransporterManageProfile() {
  const { t, i18n } = useTranslation();
  const [profile, setProfile] = useState({
    full_name: '',
    phone: '',
    username: '',
    email: '',
  });
  const [transporterData, setTransporterData] = useState({
    driver_license_number: '',
    license_type: '',
    vehicle_name: '',
    license_expiry_date: ''
  });
  const [previewImage, setPreviewImage] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const location = useLocation();

  const token = localStorage.getItem('agrigov_token');
  const API_URL = 'http://127.0.0.1:8000/users/profile/manage/';

  // Initial Data Fetch (GET)
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await axios.get(API_URL, {
          headers: { Authorization: `Token ${token}` },
        });
        const data = response.data;
        setProfile({
          full_name: data.full_name || '',
          phone: data.phone || '',
          username: data.username || '',
          email: data.email || '',
        });
        if (data.transporter) {
          setTransporterData({
            driver_license_number: data.transporter.driver_license_number || '',
            license_type: data.transporter.license_type || '',
            vehicle_name: data.transporter.vehicle_name || '',
            license_expiry_date: data.transporter.license_expiry_date || ''
          });
        }
        if (data.profile_photo_url) {
          setPreviewImage(data.profile_photo_url);
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
        showAlert('error', 'Failed to load profile data. Check your connection.');
      } finally {
        setFetching(false);
      }
    };
    fetchProfile();
  }, [token]);

  const showAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert({ type: '', message: '' }), 4000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const handleTransporterInputChange = (e) => {
    const { name, value } = e.target;
    setTransporterData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewImage(URL.createObjectURL(file));
    }
  };

  // Update Functionality (PATCH)
  const handleSave = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    const formData = new FormData();
    formData.append('full_name', profile.full_name);
    formData.append('phone', profile.phone);
    formData.append('username', profile.username);
    formData.append('email', profile.email);
    formData.append('extra_data', JSON.stringify(transporterData));
    
    if (selectedFile) {
      formData.append('profile_photo', selectedFile);
    }

    try {
      await axios.patch(API_URL, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Token ${token}`,
        },
      });
      showAlert('success', 'Profile updated successfully! ✅');
      
      // Post-Update Sync: Page Refresh
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error('Error updating profile:', error);
      const errorMsg = error.response?.data?.error || 'Update failed. Please check your data.';
      showAlert('error', errorMsg);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('agrigov_token');
    localStorage.removeItem('agrigov_role');
    navigate('/login');
  };

  if (fetching) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#2D5A27]/20 border-t-[#2D5A27] rounded-full animate-spin"></div>
          <p className="text-gray-600 font-bold">{t('loading_profile')}...</p>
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
            <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02] cursor-pointer font-bold transition-all group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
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
            <div onClick={() => { navigate('/transporter/complaints'); setIsMobileSidebarOpen(false); }} className="flex items-center gap-4 px-5 py-3.5 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all cursor-pointer font-bold group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110">report_gmailerrorred</span>
              <span>{t('complaints')}</span>
            </div>
          </nav>

          <div className="p-6 border-t border-outline-variant/30">
            <div className="flex items-center gap-4 p-3 bg-surface-container-low rounded-[1.5rem] border border-outline-variant/20 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary font-black text-xl shadow-inner shrink-0 overflow-hidden bg-center bg-cover"
                   style={previewImage ? { backgroundImage: `url("${previewImage}")` } : {}}>
                {!previewImage && (profile.full_name?.charAt(0).toUpperCase() || 'T')}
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

        {/* Centered Content Area */}
        <div className="flex-1 p-6 md:p-12 flex justify-center items-start">
          <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100">
            {/* Header / Banner */}
            <div className="h-32 bg-gradient-to-r from-[#2D5A27] to-[#3A7532] relative">
              <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "url('https://www.transparenttextures.com/patterns/graphy.png')" }}></div>
            </div>

            {/* Profile Avatar Overlay */}
            <div className="px-8 pb-10 -mt-16 relative">
              <div className="flex flex-col items-center">
                <div className="relative group">
                  <div className="w-32 h-32 rounded-full border-4 border-white bg-white shadow-xl overflow-hidden relative">
                    <img 
                      src={previewImage || 'https://ui-avatars.com/api/?name=User'} 
                      alt="Profile Preview"
                      className="w-full h-full object-cover transition-transform group-hover:scale-110"
                    />
                  </div>
                  <button 
                    onClick={() => fileInputRef.current.click()}
                    className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-white text-3xl">photo_camera</span>
                  </button>
                  <input 
                    type="file" 
                    className="hidden" 
                    ref={fileInputRef} 
                    onChange={handleImageChange} 
                    accept="image/*"
                  />
                </div>
                <h2 className="mt-4 text-2xl font-black text-gray-900">{profile.full_name || 'Your Name'}</h2>
                <p className="text-[#2D5A27] font-bold text-sm">@{profile.username || 'username'}</p>
              </div>

              {/* Alerts */}
              {alert.message && (
                <div className={`mt-6 p-4 rounded-xl flex items-center gap-3 animate-bounce ${alert.type === 'success' ? 'bg-green-50 text-green-800 border border-green-100' : 'bg-red-50 text-red-800 border border-red-100'}`}>
                  <span className="material-symbols-outlined">{alert.type === 'success' ? 'check_circle' : 'error'}</span>
                  <p className="font-bold text-sm">{alert.message}</p>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSave} className="mt-10 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Full Name</label>
                    <input 
                      type="text" 
                      name="full_name"
                      value={profile.full_name}
                      onChange={handleInputChange}
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold"
                      placeholder="Enter your full name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Phone Number</label>
                    <input 
                      type="tel" 
                      name="phone"
                      value={profile.phone}
                      onChange={handleInputChange}
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold"
                      placeholder="+213 5XX XX XX XX"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Username</label>
                  <input 
                    type="text" 
                    name="username"
                    value={profile.username}
                    onChange={handleInputChange}
                    className="w-full px-5 py-4 bg-gray-100 border border-gray-200 rounded-2xl text-gray-500 cursor-not-allowed font-semibold"
                    readOnly
                  />
                  <p className="text-[10px] text-gray-400 ml-2">Username cannot be modified after registration.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Email Address</label>
                  <input 
                    type="email" 
                    name="email"
                    value={profile.email}
                    onChange={handleInputChange}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold"
                    placeholder="email@example.com"
                    required
                  />
                </div>

                {/* Transporter Credentials Section */}
                <div className="mt-8 pt-8 border-t border-gray-100">
                  <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#2D5A27]">local_shipping</span>
                    Transporter Credentials
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">License Number</label>
                      <input 
                        type="text" 
                        name="driver_license_number"
                        value={transporterData.driver_license_number}
                        onChange={handleTransporterInputChange}
                        className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold"
                        placeholder="DL-123456"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">License Type</label>
                      <select 
                        name="license_type"
                        value={transporterData.license_type}
                        onChange={handleTransporterInputChange}
                        className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold cursor-pointer appearance-none"
                        required
                      >
                        <option value="">Select License Type</option>
                        <option value="Heavy Truck (Class C/E)">Heavy Truck (Class C/E)</option>
                        <option value="Light Commercial">Light Commercial</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Vehicle Name</label>
                      <input 
                        type="text" 
                        name="vehicle_name"
                        value={transporterData.vehicle_name}
                        onChange={handleTransporterInputChange}
                        className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold"
                        placeholder="Toyota Hilux"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Expiry Date</label>
                      <input 
                        type="date" 
                        name="license_expiry_date"
                        value={transporterData.license_expiry_date}
                        onChange={handleTransporterInputChange}
                        className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#2D5A27]/10 focus:border-[#2D5A27] outline-none transition-all font-semibold cursor-pointer"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-6">
                  <button 
                    type="submit"
                    disabled={isUpdating}
                    className="w-full py-4 bg-[#2D5A27] text-white font-black text-lg rounded-2xl shadow-xl shadow-[#2D5A27]/20 hover:bg-[#23461E] hover:scale-[1.01] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isUpdating ? (
                      <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <span className="material-symbols-outlined">save</span>
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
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
