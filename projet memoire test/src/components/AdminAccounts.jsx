import React, { useState, useEffect, useMemo } from 'react';
import { getAllUsers, manageUser, toggleBlock } from '../services/api';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

export default function AdminAccounts() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [barChartRole, setBarChartRole] = useState('farmer'); // 'farmer', 'buyer', 'transporter'

  useEffect(() => {
    fetchUsers();
  }, []);

  // Process data for Registration Trend (Line Chart)
  const registrationTrend = useMemo(() => {
    const counts = {};
    users.forEach(u => {
      const date = new Date(u.created_at || u.date_joined).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      counts[date] = (counts[date] || 0) + 1;
    });
    return Object.entries(counts).map(([date, count]) => ({ date, count })).reverse();
  }, [users]);

  // Process data for Top Users (Bar Chart)
  const topUsersByMetric = useMemo(() => {
    const filtered = users.filter(u => u.role === barChartRole);
    const sorted = [...filtered].sort((a, b) => {
      if (barChartRole === 'farmer') return (b.products_count || 0) - (a.products_count || 0);
      if (barChartRole === 'buyer') return (b.orders_count || 0) - (a.orders_count || 0);
      return (b.missions_count || 0) - (a.missions_count || 0);
    });
    return sorted.slice(0, 5).map(u => ({
      name: (u.full_name || u.username || '').split(' ')[0],
      value: barChartRole === 'farmer' ? u.products_count : barChartRole === 'buyer' ? u.orders_count : u.missions_count
    }));
  }, [users, barChartRole]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (err) {
      setError('Failed to load users. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const nameMatch = (user.full_name || user.username || '').toLowerCase().includes(searchQuery.toLowerCase());
      const dateMatch = dateFilter ? new Date(user.created_at || user.date_joined).toISOString().split('T')[0] === dateFilter : true;
      return nameMatch && dateMatch;
    });
  }, [users, searchQuery, dateFilter]);

  const handleUserClick = (user) => {
    setSelectedUser(user);
    setShowDetails(true);
  };

  const closeDetails = () => {
    setShowDetails(false);
    setSelectedUser(null);
  };

  const handleToggleBlock = async () => {
    if (!selectedUser) return;
    try {
      const res = await toggleBlock(selectedUser.id);
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, status: res.new_status } : u));
      setSelectedUser(prev => ({ ...prev, status: res.new_status }));
    } catch (err) {
      alert('Failed to update account status. Departmental authorization error.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-surface rounded-2xl border border-outline-variant/30">
        <span className="animate-spin material-symbols-outlined text-primary text-5xl mb-4">progress_activity</span>
        <p className="text-on-surface-variant font-medium animate-pulse">Synchronizing Department Records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header & Filters */}
      <div className="bg-surface p-6 rounded-3xl border border-outline-variant/30 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-black text-on-surface tracking-tight flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-3xl">account_balance</span>
              Departmental User Registry
            </h2>
            <p className="text-on-surface-variant text-sm mt-1">Authorized oversight of all registered entity accounts across the AgriGov ecosystem.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
              <input 
                type="text" 
                placeholder="Search by name or identifier..." 
                className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="relative">
              <input 
                type="date" 
                className="bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none text-on-surface-variant"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>
            <button 
              onClick={() => {setSearchQuery(''); setDateFilter('');}}
              className="p-2.5 text-on-surface-variant hover:bg-surface-container-high rounded-xl transition-colors"
              title="Clear Filters"
            >
              <span className="material-symbols-outlined">filter_list_off</span>
            </button>
          </div>
        </div>
      </div>


      {/* User Table */}
      <div className="bg-surface rounded-3xl border border-outline-variant/30 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/30">
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-[0.1em] text-on-surface-variant">Entity Identity</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-[0.1em] text-on-surface-variant">Operational Role</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-[0.1em] text-on-surface-variant">Registration Date</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-[0.1em] text-on-surface-variant">Current Status</th>
                <th className="px-6 py-4 text-[11px] font-black uppercase tracking-[0.1em] text-on-surface-variant text-right">Administrative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {filteredUsers.length > 0 ? filteredUsers.map((user) => (
                <tr 
                  key={user.id} 
                  onClick={() => handleUserClick(user)}
                  className="hover:bg-primary/[0.02] transition-colors cursor-pointer group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-primary font-bold border border-outline-variant/30 group-hover:border-primary/50 transition-colors">
                        {(user.full_name || user.username || '?').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-black text-on-surface group-hover:text-primary transition-colors">{user.full_name || user.username}</p>
                        <p className="text-xs text-on-surface-variant">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      user.role === 'farmer' ? 'bg-green-50 text-green-700 border-green-200' :
                      user.role === 'buyer' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-purple-50 text-purple-700 border-purple-200'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-on-surface-variant font-medium">
                    {new Date(user.created_at || user.date_joined).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${
                        user.status === 'active' ? 'bg-green-500' :
                        user.status === 'pending' ? 'bg-amber-500' :
                        user.status === 'blocked' ? 'bg-red-500' : 'bg-gray-400'
                      }`}></span>
                      <span className="text-xs font-bold text-on-surface capitalize">{user.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="p-2 text-on-surface-variant hover:text-primary hover:bg-primary/5 rounded-lg transition-all">
                      <span className="material-symbols-outlined text-lg">visibility</span>
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="5" className="px-6 py-20 text-center">
                    <span className="material-symbols-outlined text-4xl text-on-surface-variant/30 mb-2">person_search</span>
                    <p className="text-on-surface-variant font-medium">No departmental records match your current parameters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts Section */}
      <div className="mt-8 grid grid-cols-1 xl:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
        {/* Registration Trend - Line Chart */}
        <div className="bg-surface p-6 rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden group">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-black text-on-surface tracking-tight flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">trending_up</span>
                Registry Expansion Trend
              </h3>
              <p className="text-xs text-on-surface-variant font-medium">Daily account registration volume across the network.</p>
            </div>
            <div className="bg-primary/5 px-3 py-1 rounded-full border border-primary/10">
              <span className="text-[10px] font-black text-primary uppercase tracking-wider">Live Analytics</span>
            </div>
          </div>
          
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={registrationTrend}>
                <defs>
                  <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} 
                />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="count" stroke="#1e3a8a" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Active Users - Bar Chart */}
        <div className="bg-surface p-6 rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden group">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-black text-on-surface tracking-tight flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">military_tech</span>
                Most active users
              </h3>
              <p className="text-xs text-on-surface-variant font-medium">Top performing accounts based on operational output.</p>
            </div>
            
            <div className="flex bg-surface-container-low p-1 rounded-xl border border-outline-variant/20">
              {[
                { id: 'farmer', icon: 'agriculture', label: 'Farmers' },
                { id: 'buyer', icon: 'shopping_basket', label: 'Buyers' },
                { id: 'transporter', icon: 'local_shipping', label: 'Logistics' }
              ].map(role => (
                <button 
                  key={role.id}
                  onClick={() => setBarChartRole(role.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    barChartRole === role.id ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">{role.icon}</span>
                  {role.label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topUsersByMetric} margin={{ bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#1e3a8a' }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} 
                />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(30, 58, 138, 0.05)' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Bar 
                  dataKey="value" 
                  fill="#1e3a8a" 
                  radius={[8, 8, 0, 0]} 
                  barSize={40}
                  name={barChartRole === 'farmer' ? 'Products' : barChartRole === 'buyer' ? 'Orders' : 'Missions'}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* User Details Window (Modal) */}
      {showDetails && selectedUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={closeDetails}></div>
          <div className="relative w-full max-w-lg bg-surface rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
            
            {/* Modal Header - Official Style */}
            <div className="bg-primary p-8 text-on-primary relative overflow-hidden shrink-0">
              <div className="absolute top-0 right-0 p-12 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
              <div className="relative z-10 flex items-start justify-between">
                <div className="flex items-center gap-5">
                  <div className="w-20 h-20 rounded-3xl bg-white/20 backdrop-blur-xl flex items-center justify-center text-3xl font-black shadow-xl border border-white/30">
                    {(selectedUser.full_name || selectedUser.username || '?').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black tracking-tight">{selectedUser.full_name || selectedUser.username}</h3>
                    <p className="opacity-80 font-bold uppercase tracking-widest text-[10px] mt-1">Official {selectedUser.role} Profile</p>
                    <div className="mt-3 flex items-center gap-2">
                      <span className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/20 border border-white/30`}>
                        ID: {selectedUser.id}
                      </span>
                      <span className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        selectedUser.status === 'active' ? 'bg-green-400/20 text-green-200 border-green-400/30' :
                        'bg-amber-400/20 text-amber-200 border-amber-400/30'
                      } border`}>
                        {selectedUser.status}
                      </span>
                    </div>
                  </div>
                </div>
                <button onClick={closeDetails} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
              {/* Contact Information */}
              <div>
                <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-primary mb-4 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
                  Contact Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InfoItem label="Official Email" value={selectedUser.email} icon="mail" />
                  <InfoItem label="Phone Connection" value={selectedUser.phone} icon="phone" />
                  <InfoItem label="Assigned Gender" value={selectedUser.sex === 'M' ? 'Male' : selectedUser.sex === 'F' ? 'Female' : '—'} icon="person" />
                  <InfoItem label="Registered Address" value={selectedUser.address} icon="location_on" />
                </div>
              </div>

              {/* Departmental Metadata */}
              <div>
                <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-primary mb-4 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
                  Departmental Metadata
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InfoItem label="Date of Entry" value={new Date(selectedUser.created_at || selectedUser.date_joined).toLocaleDateString()} icon="event" />
                  <InfoItem label="Registry Status" value={selectedUser.status} icon="verified_user" />
                </div>
              </div>

              {/* Role Specific Credentials */}
              <RoleSpecificSection user={selectedUser} />
            </div>

            {/* Modal Footer - Actions */}
            <div className="p-8 bg-surface-container-low border-t border-outline-variant/30 flex gap-4 shrink-0">
               <button className="flex-1 bg-surface-container-high text-on-surface font-black py-3 rounded-2xl border border-outline-variant/30 hover:bg-surface-container-lowest transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2">
                 <span className="material-symbols-outlined text-lg">edit</span>
                 Edit Records
               </button>
               {selectedUser.status !== 'pending' && (
                 <button 
                   onClick={handleToggleBlock}
                   className={`flex-1 font-black py-3 rounded-2xl transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2 ${
                     selectedUser.status === 'blocked' ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-red-600 text-white hover:bg-red-700'
                   }`}
                 >
                   <span className="material-symbols-outlined text-lg">{selectedUser.status === 'blocked' ? 'lock_open' : 'lock'}</span>
                   {selectedUser.status === 'blocked' ? 'Unblock Entity' : 'Restrict Access'}
                 </button>
               )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoItem({ label, value, icon }) {
  return (
    <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/20 hover:border-primary/30 transition-all group">
      <div className="flex items-center gap-3 mb-1">
        <span className="material-symbols-outlined text-[16px] text-on-surface-variant group-hover:text-primary transition-colors">{icon}</span>
        <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant/70">{label}</span>
      </div>
      <p className="text-sm font-bold text-on-surface pl-7">{value || '—'}</p>
    </div>
  );
}

function RoleSpecificSection({ user }) {
  const role = user.role;
  const f = user.farmer;
  const b = user.buyer;
  const t = user.transporter;

  if (role === 'farmer' && f) return (
    <div>
      <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-primary mb-4 flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
        Agricultural Credentials
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <InfoItem label="Farmer ID Card" value={f.farmer_card} icon="badge" />
        <InfoItem label="Farm Cultivation Area" value={`${f.farm_area} Hectares`} icon="potted_plant" />
        <InfoItem label="Geographic Location" value={f.farm_location} icon="map" />
      </div>
    </div>
  );

  if (role === 'buyer' && b) return (
    <div>
      <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-primary mb-4 flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
        Commercial Credentials
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <InfoItem label="Commercial Register" value={b.registre_commerce} icon="receipt_long" />
      </div>
    </div>
  );

  if (role === 'transporter' && t) return (
    <div>
      <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-primary mb-4 flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
        Logistics Credentials
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <InfoItem label="Operational License" value={t.driver_license_number} icon="license" />
        <InfoItem label="Vehicle Asset" value={`${t.vehicle_name} ${t.vehicle_year ? `(${t.vehicle_year})` : ''}`} icon="local_shipping" />
      </div>
    </div>
  );

  return null;
}
