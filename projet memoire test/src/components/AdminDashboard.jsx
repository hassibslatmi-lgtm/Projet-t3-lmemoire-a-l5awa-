import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import ValidateAccountsModal from './ValidateAccountsModal';
import BlockAccountsModal from './BlockAccountsModal';
import AdminManageCategories from './AdminManageCategories';
import AdminManagePrices from './AdminManagePrices';
import AdminComplaints from './AdminComplaints';
import AdminDashboardHome from './AdminDashboardHome';
import AdminAccounts from './AdminAccounts';
import NationalOversightTab from './NationalOversightTab';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { getAdminStats, clearAuth, getName } from '../services/api';

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isValidateModalOpen, setIsValidateModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState({ total_users: '—', pending_accounts: '—', blocked_accounts: '—' });
  
  const adminName = getName() || 'Abdou';
  const adminInitials = adminName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  useEffect(() => {
    getAdminStats().then(data => setStats(data)).catch(() => {});
  }, [isValidateModalOpen, isBlockModalOpen]);

  const handleLogout = () => {
    clearAuth();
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

        {/* --- Sidebar --- */}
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
            <div onClick={() => { setActiveTab('dashboard'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'dashboard' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'dashboard' ? 'fill-1' : ''}`} style={activeTab === 'dashboard' ? { fontVariationSettings: "'FILL' 1" } : {}}>dashboard</span>
              <span>{t('dashboard')}</span>
            </div>
            
            <div onClick={() => { setActiveTab('oversight'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'oversight' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'oversight' ? 'fill-1' : ''}`} style={activeTab === 'oversight' ? { fontVariationSettings: "'FILL' 1" } : {}}>analytics</span>
              <span>{t('oversight')}</span>
            </div>

            <div onClick={() => { setActiveTab('accounts'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'accounts' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'accounts' ? 'fill-1' : ''}`} style={activeTab === 'accounts' ? { fontVariationSettings: "'FILL' 1" } : {}}>group</span>
              <span>{t('accounts')}</span>
            </div>

            <div onClick={() => { setActiveTab('categories'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'categories' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'categories' ? 'fill-1' : ''}`} style={activeTab === 'categories' ? { fontVariationSettings: "'FILL' 1" } : {}}>category</span>
              <span>{t('categories')}</span>
            </div>

            <div onClick={() => { setActiveTab('prices'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'prices' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'prices' ? 'fill-1' : ''}`} style={activeTab === 'prices' ? { fontVariationSettings: "'FILL' 1" } : {}}>swap_horiz</span>
              <span>{t('prices')}</span>
            </div>

            <div onClick={() => { setActiveTab('complaints'); setIsMobileSidebarOpen(false); }} 
                 className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeTab === 'complaints' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeTab === 'complaints' ? 'fill-1' : ''}`} style={activeTab === 'complaints' ? { fontVariationSettings: "'FILL' 1" } : {}}>report_problem</span>
              <span>{t('complaints')}</span>
            </div>
          </nav>
          
          <div className="p-6 border-t border-outline-variant/30">
            <div className="flex items-center gap-4 p-3 bg-surface-container-low rounded-[1.5rem] border border-outline-variant/20 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary font-black text-xl shadow-inner shrink-0">
                {adminInitials || 'A'}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-black truncate text-on-surface leading-tight">{adminName}</p>
                <p className="text-[11px] text-on-surface-variant truncate font-bold opacity-60 uppercase tracking-widest">Ministry Admin</p>
              </div>
            </div>
          </div>
        </aside>

        {/* --- Main Content --- */}
        <main className="flex-1 flex flex-col min-h-screen w-full relative">
          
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
                <NotificationDropdown role="admin" />
              </div>
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          <div className="p-4 md:p-8 space-y-6 flex-1 w-full mx-auto">
            {activeTab === 'accounts' ? (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-black text-on-surface tracking-tight">System Account Oversight</h1>
                    <p className="text-on-surface-variant mt-1 text-sm font-medium">Manage operational status and review departmental credentials for all registry entities.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setIsValidateModalOpen(true)} className="flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary/20 transition-all cursor-pointer">
                      <span className="material-symbols-outlined text-lg">how_to_reg</span>
                      Validate Pending
                    </button>
                    <button onClick={() => setIsBlockModalOpen(true)} className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-red-100 transition-all cursor-pointer">
                      <span className="material-symbols-outlined text-lg">lock</span>
                      Manage Restrictions
                    </button>
                  </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 bg-blue-500/5 rounded-full -mr-10 -mt-10 blur-xl group-hover:bg-blue-500/10 transition-colors"></div>
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl w-fit mb-4 relative z-10">
                      <span className="material-symbols-outlined">group</span>
                    </div>
                    <p className="text-on-surface-variant text-[10px] font-black uppercase tracking-widest mb-1 relative z-10">Total Registry Entities</p>
                    <h3 className="text-4xl font-black text-on-surface relative z-10">{stats.total_users}</h3>
                  </div>
                  
                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 bg-amber-500/5 rounded-full -mr-10 -mt-10 blur-xl group-hover:bg-amber-500/10 transition-colors"></div>
                    <div className="p-3 bg-amber-100 text-amber-600 rounded-2xl w-fit mb-4 relative z-10">
                      <span className="material-symbols-outlined">pending_actions</span>
                    </div>
                    <p className="text-on-surface-variant text-[10px] font-black uppercase tracking-widest mb-1 relative z-10">Pending Departmental Review</p>
                    <h3 className="text-4xl font-black text-on-surface relative z-10">{stats.pending_accounts}</h3>
                  </div>

                  <div className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-8 bg-red-500/5 rounded-full -mr-10 -mt-10 blur-xl group-hover:bg-red-500/10 transition-colors"></div>
                    <div className="p-3 bg-red-100 text-red-600 rounded-2xl w-fit mb-4 relative z-10">
                      <span className="material-symbols-outlined">block</span>
                    </div>
                    <p className="text-on-surface-variant text-[10px] font-black uppercase tracking-widest mb-1 relative z-10">Administrative Restrictions</p>
                    <h3 className="text-4xl font-black text-on-surface relative z-10">{stats.blocked_accounts}</h3>
                  </div>
                </div>

                <AdminAccounts />
              </div>
            ) : activeTab === 'oversight' ? (
              <NationalOversightTab />
            ) : activeTab === 'categories' ? (
              <AdminManageCategories />
            ) : activeTab === 'prices' ? (
              <AdminManagePrices />
            ) : activeTab === 'complaints' ? (
              <AdminComplaints />
            ) : activeTab === 'dashboard' ? (
              <AdminDashboardHome onNavigate={setActiveTab} />
            ) : null}
          </div>

          <footer className="p-8 border-t border-outline-variant/30 text-center bg-surface mt-auto">
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>agriculture</span>
              <span className="text-primary font-bold">AgriGov</span>
            </div>
            <p className="text-on-surface-variant text-sm font-medium">© 2026 AgriGov Management System. All rights reserved.</p>
          </footer>

          <ValidateAccountsModal isOpen={isValidateModalOpen} onClose={() => setIsValidateModalOpen(false)} />
          <BlockAccountsModal isOpen={isBlockModalOpen} onClose={() => setIsBlockModalOpen(false)} />

          {/* ── Bottom Navigation (Mobile Only) ── */}
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-[100]">
            {[
              { key: 'dashboard', icon: 'dashboard', label: 'Home' },
              { key: 'oversight', icon: 'analytics', label: 'Oversight' },
              { key: 'accounts', icon: 'group', label: 'Accounts' },
              { key: 'complaints', icon: 'report_problem', label: 'Support' },
            ].map(item => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`flex flex-col items-center gap-1 transition-all ${activeTab === item.key ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
              >
                <span className={`material-symbols-outlined text-2xl ${activeTab === item.key ? 'fill-1' : ''}`} style={activeTab === item.key ? { fontVariationSettings: "'FILL' 1" } : {}}>
                  {item.icon}
                </span>
                <span className="text-[10px] font-black uppercase tracking-tighter">{t(item.key)}</span>
              </button>
            ))}
          </nav>
        </main>
      </div>
    </div>
  );
}
