import React, { useState, useEffect, useMemo } from 'react';
import {
   AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
   ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';
import {
   getAllUsers, getAdminStats, getMarketAnalytics,
   getTransactionAnalytics, getOfficialProducts, getPriceHistory
} from '../services/api';
import { useTranslation } from 'react-i18next';

const SECTION_SHORTCUTS = [
   {
      key: 'accounts',
      label: 'Accounts',
      description: 'Validate, block, and manage platform user accounts.',
      icon: 'group',
      accent: 'from-emerald-500 to-green-700',
      lightBg: 'bg-emerald-50',
      lightText: 'text-emerald-700',
   },
   {
      key: 'categories',
      label: 'Categories',
      description: 'Add, edit, or remove agricultural product categories.',
      icon: 'category',
      accent: 'from-teal-500 to-cyan-700',
      lightBg: 'bg-teal-50',
      lightText: 'text-teal-700',
   },
   {
      key: 'prices',
      label: 'Transactions & Prices',
      description: 'Monitor financial activity and set official product prices.',
      icon: 'payments',
      accent: 'from-blue-500 to-indigo-700',
      lightBg: 'bg-blue-50',
      lightText: 'text-blue-700',
   },
   {
      key: 'complaints',
      label: 'Complaints',
      description: 'Review and resolve farmer and buyer concerns.',
      icon: 'report_problem',
      accent: 'from-amber-500 to-orange-600',
      lightBg: 'bg-amber-50',
      lightText: 'text-amber-700',
   },
];

const WILAYA_COLORS = ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a'];
const PRODUCT_LINE_COLORS = ['#2563eb', '#10b981', '#f59e0b'];

export default function AdminDashboardHome({ onNavigate }) {
   const { t } = useTranslation();
   const currentHour = new Date().getHours();
   const greeting = currentHour < 12 ? 'Good Morning' : currentHour < 18 ? 'Good Afternoon' : 'Good Evening';

   const [loading, setLoading] = useState(true);
   const [officialProducts, setOfficialProducts] = useState([]);
   const [selectedProductIds, setSelectedProductIds] = useState([]);
   const [priceHistoryData, setPriceHistoryData] = useState([]);

   const [data, setData] = useState({
      stats: { total_users: 0, total_products: 0, total_orders: 0, complaints: 0, total_volume: 0 },
      recentUsers: [],
      registrationTrend: [],
      wilayaData: [
         { name: 'Algiers', value: 450 },
         { name: 'Oran', value: 320 },
         { name: 'Blida', value: 280 },
         { name: 'Setif', value: 240 },
         { name: 'Constantine', value: 210 }
      ],
      marketShare: [],
      recentTransactions: []
   });

   useEffect(() => {
      const fetchDashboardData = async () => {
         setLoading(true);
         try {
            const [usersRes, statsRes, marketRes, transactionRes, productsRes] = await Promise.all([
               getAllUsers(),
               getAdminStats(),
               getMarketAnalytics(),
               getTransactionAnalytics('All Time'),
               getOfficialProducts()
            ]);

            // Process Market Share (Dynamic from Users)
            const roles = { farmer: 0, buyer: 0, transporter: 0 };
            usersRes.forEach(u => {
               const r = u.role?.toLowerCase();
               if (roles[r] !== undefined) roles[r]++;
            });

            // Process Registration Trend
            const counts = {};
            usersRes.forEach(u => {
               const date = new Date(u.created_at || u.date_joined).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
               counts[date] = (counts[date] || 0) + 1;
            });
            const trend = Object.entries(counts)
               .map(([date, count]) => ({ date, count }))
               .reverse()
               .slice(-7);

            setData(prev => ({
               ...prev,
               stats: {
                  total_users: statsRes.total_users,
                  total_products: marketRes.stats.total_products,
                  total_orders: marketRes.stats.total_orders,
                  total_volume: marketRes.stats.transaction_volume || 0,
                  complaints: 12
               },
               marketShare: [
                  { name: 'Farmers', value: roles.farmer, color: '#10b981' },
                  { name: 'Buyers', value: roles.buyer, color: '#3b82f6' },
                  { name: 'Transporters', value: roles.transporter, color: '#f59e0b' }
               ],
               recentUsers: usersRes.slice(0, 5),
               registrationTrend: trend,
               recentTransactions: (transactionRes.transactions || []).slice(0, 5)
            }));

            setOfficialProducts(productsRes);
            // Initially select first 3 products
            if (productsRes.length > 0) {
               setSelectedProductIds(productsRes.slice(0, 3).map(p => p.id));
            }

         } catch (err) {
            console.error("Dashboard Load Error:", err);
         } finally {
            setLoading(false);
         }
      };
      fetchDashboardData();
   }, []);

   // Fetch price history for selected products
   useEffect(() => {
      if (selectedProductIds.length === 0) return;

      const fetchPrices = async () => {
         try {
            const histories = await Promise.all(selectedProductIds.map(id => getPriceHistory(id)));

            // Combine histories into Recharts format: [{ date, Prod1: val, Prod2: val }, ...]
            const combined = {};
            histories.forEach((history, idx) => {
               const prod = officialProducts.find(p => p.id === selectedProductIds[idx]);
               const prodName = prod ? prod.product_name : `Product ${idx + 1}`;

               history.forEach(h => {
                  // Use just the date part for X-axis
                  const date = h.date.split(' ')[0];
                  if (!combined[date]) combined[date] = { date };
                  combined[date][prodName] = parseFloat(h.price);
               });
            });

            const sortedData = Object.values(combined).sort((a, b) => new Date(a.date) - new Date(b.date));
            setPriceHistoryData(sortedData);
         } catch (err) {
            console.error("Price History Load Error:", err);
         }
      };

      fetchPrices();
   }, [selectedProductIds, officialProducts]);

   const toggleProduct = (id) => {
      setSelectedProductIds(prev => {
         if (prev.includes(id)) return prev.filter(p => p !== id);
         if (prev.length >= 3) return prev; // Limit to 3
         return [...prev, id];
      });
   };

   if (loading) {
      return (
         <div className="flex flex-col items-center justify-center h-full py-20">
            <span className="animate-spin material-symbols-outlined text-primary text-5xl mb-4">progress_activity</span>
            <p className="text-on-surface-variant font-bold animate-pulse">Synchronizing...</p>
         </div>
      );
   }

   return (
      <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-surface-container-lowest animate-in fade-in duration-700">

         {/* Hero Greeting */}
         <div className="relative overflow-hidden rounded-[2.5rem] bg-primary/10 p-8 md:p-12 mb-10 border border-primary/20">
            <div className="relative z-10">
               <h2 className="text-4xl font-black text-on-surface tracking-tight mb-2">{t('welcome')}, Ministry Admin 👋</h2>
               <p className="text-on-surface-variant font-bold text-lg max-w-xl leading-relaxed">
                  Real-time oversight of national agricultural performance.
               </p>
            </div>
            <div className="absolute right-[-20px] top-[-20px] opacity-10">
               <span className="material-symbols-outlined text-[200px]" style={{ fontVariationSettings: "'FILL' 1" }}>dashboard</span>
            </div>
         </div>

         {/* ── 5 KPI Stats Row ── */}
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-10">
            <StatCard title={t('total_users')} value={data.stats.total_users} icon="group" color="emerald" trend="+12%" />
            <StatCard title={t('total_volume')} value={`${data.stats.total_volume.toLocaleString()} DA`} icon="payments" color="blue" trend="+15%" />
            <StatCard title={t('products')} value={data.stats.total_products} icon="inventory_2" color="indigo" trend="+5%" />
            <StatCard title={t('total_orders')} value={data.stats.total_orders} icon="shopping_cart" color="teal" trend="+8%" />
            <StatCard title={t('complaints')} value={data.stats.complaints} icon="report_problem" color="amber" trend="Action required" isAlert />
         </div>

         {/* ── Row 1: Registry & Growth ── */}
         <div className="grid grid-cols-1 xl:grid-cols-5 gap-8 mb-10">
            {/* Recent User Registry */}
            <div className="xl:col-span-3 bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden flex flex-col">
               <div className="p-8 border-b border-outline-variant/20 flex items-center justify-between">
                  <div>
                     <h3 className="text-xl font-black text-on-surface">{t('recent_registry')}</h3>
                     <p className="text-xs text-on-surface-variant font-bold uppercase tracking-widest mt-1">{t('latest_entries')}</p>
                  </div>
                  <button
                     onClick={() => onNavigate('accounts')}
                     className="px-4 py-2 bg-surface-container-high text-primary rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all"
                  >
                     {t('view_full_registry')}
                  </button>
               </div>
               <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left">
                     <thead className="bg-surface-container-low/50 text-[10px] font-black uppercase tracking-widest text-on-surface-variant/70">
                        <tr>
                           <th className="px-8 py-4">{t('entity')}</th>
                           <th className="px-8 py-4">{t('role')}</th>
                           <th className="px-8 py-4">{t('status')}</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-outline-variant/10">
                        {data.recentUsers.map(user => (
                           <tr key={user.id} onClick={() => onNavigate('accounts')} className="hover:bg-primary/[0.02] transition-colors cursor-pointer group">
                              <td className="px-8 py-4">
                                 <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-xs">
                                       {(user.full_name || user.username).charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                       <p className="text-sm font-black text-on-surface group-hover:text-primary transition-colors">{user.full_name || user.username}</p>
                                       <p className="text-[10px] text-on-surface-variant font-medium">{user.email}</p>
                                    </div>
                                 </div>
                              </td>
                              <td className="px-8 py-4">
                                 <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface-variant">
                                    {user.role}
                                 </span>
                              </td>
                              <td className="px-8 py-4">
                                 <div className="flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'active' ? 'bg-green-500' : 'bg-amber-500'}`} />
                                    <span className="text-[10px] font-black uppercase text-on-surface">{user.status}</span>
                                 </div>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>

            {/* Registry Expansion Trend */}
            <div className="xl:col-span-2 bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm p-8">
               <div className="mb-8">
                  <h3 className="text-xl font-black text-on-surface">{t('expansion_trend')}</h3>
                  <p className="text-sm text-on-surface-variant font-medium">{t('expansion_trend_desc')}</p>
               </div>
               <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <AreaChart data={data.registrationTrend}>
                        <defs>
                           <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.1} />
                              <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0} />
                           </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                        <RechartsTooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        <Area type="monotone" dataKey="count" stroke="#1e3a8a" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                     </AreaChart>
                  </ResponsiveContainer>
               </div>
            </div>
         </div>

         {/* ── Row 2: Wilaya & Market Share ── */}
         <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-10">
            <div className="bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm p-8">
               <div className="mb-8 flex justify-between items-center">
                  <div>
                     <h3 className="text-xl font-black text-on-surface">Top Wilaya Adoption</h3>
                     <p className="text-sm text-on-surface-variant font-medium">User concentration across top 5 regions.</p>
                  </div>
               </div>
               <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <BarChart data={data.wilayaData} layout="vertical" margin={{ left: 20 }}>
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 900, fill: '#1e3a8a' }} />
                        <RechartsTooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={32}>
                           {data.wilayaData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={WILAYA_COLORS[index % WILAYA_COLORS.length]} />
                           ))}
                        </Bar>
                     </BarChart>
                  </ResponsiveContainer>
               </div>
            </div>

            <div className="bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm p-8">
               <div className="mb-8">
                  <h3 className="text-xl font-black text-on-surface">Market Share Distribution</h3>
                  <p className="text-sm text-on-surface-variant font-medium">Active platform roles distribution.</p>
               </div>
               <div className="h-[300px] w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                     <PieChart>
                        <Pie
                           data={data.marketShare}
                           cx="50%"
                           cy="50%"
                           innerRadius={60}
                           outerRadius={100}
                           paddingAngle={5}
                           dataKey="value"
                        >
                           {data.marketShare.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                           ))}
                        </Pie>
                        <RechartsTooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        <Legend iconType="circle" verticalAlign="bottom" />
                     </PieChart>
                  </ResponsiveContainer>
               </div>
            </div>
         </div>

         {/* ── Row 3: Price Index (3 Products) & Transactions ── */}
         <div className="grid grid-cols-1 xl:grid-cols-5 gap-8 mb-10">
            {/* Product Price Change */}
            <div className="xl:col-span-3 bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm p-8">
               <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                     <h3 className="text-xl font-black text-on-surface">Official Price Comparison</h3>
                     <p className="text-sm text-on-surface-variant font-medium">Trends for up to 3 selected products.</p>
                  </div>
                  <div className="flex flex-wrap gap-2 max-w-md">
                     {officialProducts.map(p => (
                        <button
                           key={p.id}
                           onClick={() => toggleProduct(p.id)}
                           className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border ${selectedProductIds.includes(p.id)
                                 ? 'bg-primary text-white border-primary shadow-md'
                                 : 'bg-surface-container-low text-on-surface-variant border-outline-variant/30 opacity-60'
                              }`}
                        >
                           {p.product_name}
                        </button>
                     ))}
                  </div>
               </div>

               <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <LineChart data={priceHistoryData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                        <RechartsTooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        <Legend verticalAlign="top" height={36} />
                        {selectedProductIds.map((id, idx) => {
                           const prod = officialProducts.find(p => p.id === id);
                           if (!prod) return null;
                           return (
                              <Line
                                 key={id}
                                 type="monotone"
                                 dataKey={prod.product_name}
                                 stroke={PRODUCT_LINE_COLORS[idx]}
                                 strokeWidth={4}
                                 dot={{ r: 4, fill: PRODUCT_LINE_COLORS[idx] }}
                                 activeDot={{ r: 6 }}
                              />
                           );
                        })}
                     </LineChart>
                  </ResponsiveContainer>
               </div>
            </div>

            {/* Real-time Transaction History */}
            <div className="xl:col-span-2 bg-white rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden flex flex-col">
               <div className="p-8 border-b border-outline-variant/20">
                  <h3 className="text-xl font-black text-on-surface">Live Transactions</h3>
                  <p className="text-xs text-on-surface-variant font-bold uppercase tracking-widest mt-1">Real-time network volume</p>
               </div>
               <div className="flex-1 overflow-y-auto">
                  {data.recentTransactions.map((txn, i) => (
                     <div key={i} className="p-5 border-b border-outline-variant/10 hover:bg-slate-50 transition-colors flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-700 shadow-sm group-hover:scale-110 transition-transform">
                              <span className="material-symbols-outlined text-lg">receipt_long</span>
                           </div>
                           <div>
                              <p className="text-xs font-black text-on-surface uppercase tracking-wider">{txn.buyer}</p>
                              <p className="text-[10px] text-on-surface-variant font-bold uppercase tracking-widest">{txn.date}</p>
                           </div>
                        </div>
                        <div className="text-right">
                           <p className="text-sm font-black text-on-surface">{txn.amount}</p>
                           <p className="text-[10px] font-black text-green-600 uppercase">Paid</p>
                        </div>
                     </div>
                  ))}
               </div>
               <button
                  onClick={() => onNavigate('prices')}
                  className="p-4 text-xs font-black text-primary uppercase tracking-widest hover:bg-primary hover:text-white transition-all text-center border-t border-outline-variant/20"
               >
                  Analyze All Transactions
               </button>
            </div>
         </div>

         {/* ── Complaints Call to Action ── */}
         <div className="mb-12">
            <button
               onClick={() => onNavigate('complaints')}
               className="w-full bg-red-600 hover:bg-red-700 text-white p-8 rounded-[2.5rem] shadow-2xl shadow-red-600/20 flex items-center justify-between group transition-all hover:-translate-y-1 active:scale-[0.99] cursor-pointer"
            >
               <div className="flex items-center gap-6 text-left">
                  <div className="bg-white/20 p-5 rounded-3xl backdrop-blur-md group-hover:rotate-12 transition-transform">
                     <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>report_problem</span>
                  </div>
                  <div>
                     <h3 className="text-3xl font-black tracking-tight">Complaints Management</h3>
                     <p className="text-red-100 font-bold opacity-80 mt-1">Immediate action required on {data.stats.complaints} pending disputes.</p>
                  </div>
               </div>
               <div className="flex items-center gap-3 bg-white/20 px-6 py-3 rounded-2xl backdrop-blur-md font-black uppercase tracking-widest text-xs group-hover:gap-5 transition-all">
                  Manage Disputes <span className="material-symbols-outlined text-sm">arrow_forward</span>
               </div>
            </button>
         </div>

         {/* ── Section Shortcuts ── */}
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {SECTION_SHORTCUTS.map(s => (
               <button
                  key={s.key}
                  onClick={() => onNavigate(s.key)}
                  className="group bg-white rounded-[2rem] border border-outline-variant/30 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 text-left cursor-pointer overflow-hidden flex flex-col"
               >
                  <div className={`h-2.5 w-full bg-gradient-to-r ${s.accent}`} />
                  <div className="p-8 flex-1 flex flex-col">
                     <div className={`${s.lightBg} ${s.lightText} p-4 rounded-2xl w-fit mb-6 shadow-sm`}>
                        <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                     </div>
                     <h4 className="font-black text-on-surface text-xl mb-2 group-hover:text-primary transition-colors">{s.label}</h4>
                     <p className="text-sm text-on-surface-variant font-medium leading-relaxed mb-6 flex-1">{s.description}</p>
                     <div className="mt-auto flex items-center gap-2 text-sm font-black text-primary group-hover:translate-x-2 transition-transform">
                        Enter Module <span className="material-symbols-outlined text-lg">arrow_forward</span>
                     </div>
                  </div>
               </button>
            ))}
         </div>
      </div>
   );
}

function StatCard({ title, value, icon, color, trend, isAlert }) {
   const colorMap = {
      emerald: "bg-emerald-100 text-emerald-700",
      blue: "bg-blue-100 text-blue-700",
      indigo: "bg-indigo-100 text-indigo-700",
      teal: "bg-teal-100 text-teal-700",
      amber: "bg-amber-100 text-amber-700",
      red: "bg-red-100 text-red-700",
   };
   return (
      <div className={`bg-white rounded-[2rem] border border-outline-variant/30 shadow-sm p-6 flex items-center gap-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ${isAlert ? 'border-l-4 border-red-500' : ''}`}>
         <div className={`${colorMap[color]} p-3 rounded-2xl flex-shrink-0 shadow-sm`}>
            <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
         </div>
         <div>
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-on-surface-variant mb-1">{title}</p>
            <p className="text-xl font-black text-on-surface tabular-nums">{value}</p>
            <div className={`mt-2 flex items-center gap-1 px-2 py-0.5 rounded-full w-fit ${isAlert ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
               <span className="material-symbols-outlined text-[12px] font-bold">{isAlert ? 'error' : 'trending_up'}</span>
               <span className="text-[9px] font-black">{trend}</span>
            </div>
         </div>
      </div>
   );
}
