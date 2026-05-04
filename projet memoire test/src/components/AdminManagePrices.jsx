import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import SetPriceModal from './SetPriceModal';
import { getTransactionAnalytics, getPriceHistory } from '../services/api';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Cell } from 'recharts';

const getToken = () => localStorage.getItem('agrigov_token');
const BASE_URL = 'http://127.0.0.1:8000';



export default function AdminManagePrices() {
  const [products, setProducts] = useState([]); 
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [historyProduct, setHistoryProduct] = useState(null);
  const [priceHistory, setPriceHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Analytics State
  const [analytics, setAnalytics] = useState({
    stats: { total_orders: 0, total_products: 0, successful_orders: 0, total_volume: 0 },
    transactions: [],
    weekly_orders: [],
    product_list: []
  });
  const [selectedProduct, setSelectedProduct] = useState('All');
  const [timeFilter, setTimeFilter] = useState('All Time');

  // جلب البيانات من الباكيند
  const fetchPrices = async () => {
    setLoading(true);
    try {
      const [pricesRes, catRes, analyticsData] = await Promise.all([
        axios.get(`${BASE_URL}/api/products/official-prices/`),
        axios.get(`${BASE_URL}/api/products/categories/`),
        getTransactionAnalytics(timeFilter)
      ]);
      setProducts(pricesRes.data);
      setCategories(catRes.data);
      setAnalytics(analyticsData);
    } catch (err) {
      console.error("Error fetching prices:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPrices(); }, [timeFilter]);

  // Load History when historyProduct changes
  useEffect(() => {
    if (historyProduct) {
      setLoadingHistory(true);
      getPriceHistory(historyProduct.id)
        .then(data => setPriceHistory(data))
        .finally(() => setLoadingHistory(false));
    }
  }, [historyProduct]);

  const handleExport = () => {
    const token = getToken();
    window.open(`${BASE_URL}/users/admin/export-transactions/?token=${token}`, '_blank');
  };

  // Filtered Data for Line Chart
  const lineChartData = useMemo(() => {
    return analytics.weekly_orders;
  }, [analytics.weekly_orders]);

  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

const handleSavePrice = async (formData) => {
    const token = getToken();
    const config = { 
      headers: { 
        'Authorization': `Token ${token}`
        // ملاحظة: نحينا Content-Type يدوياً، Axios سيتكفل بالأمر
      } 
    };

    try {
      if (editingProduct) {
        await axios.patch(`${BASE_URL}/api/products/official-prices/update/${editingProduct.id}/`, formData, config);
      } else {
        await axios.post(`${BASE_URL}/api/products/official-prices/add/`, formData, config);
      }
      fetchPrices(); 
      setIsModalOpen(false);
    } catch (err) { 
      // عرض تفاصيل الخطأ بدقة في حالة الـ 500 أو الـ 400
      const errorData = err.response?.data;
      alert("Error: " + (typeof errorData === 'object' ? JSON.stringify(errorData) : errorData || "Server Error"));
      console.error("Full Error Response:", err.response);
    }
  };

  // دالة الحذف
  const handleDeletePrice = async (id) => {
    if (!window.confirm("Are you sure you want to delete this price?")) return;
    try {
      await axios.delete(`${BASE_URL}/api/products/official-prices/delete/${id}/`, {
        headers: { 'Authorization': `Token ${getToken()}` }
      });
      setProducts(products.filter(p => p.id !== id));
    } catch (err) { 
      alert("Delete failed"); 
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">Transactions & Prices</h2>
          <p className="text-slate-500 font-medium mt-1">Monitor financial activities and set official product prices.</p>
        </div>
        <button 
          onClick={handleExport}
          className="flex items-center justify-center gap-2 bg-green-800 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-green-900 transition-all shadow-lg shadow-green-900/20"
        >
          <span className="material-symbols-outlined text-xl">file_download</span> Export Report
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard title="Total Orders" value={analytics.stats.total_orders} trend="+8.2%" icon="shopping_cart" color="blue" />
        <StatCard title="Total Products" value={analytics.stats.total_products} trend="+5.4%" icon="inventory_2" color="amber" />
        <StatCard title="Successful" value={analytics.stats.successful_orders} trend="+12.5%" icon="check_circle" color="green" />
        <StatCard title="Total Volume" value={`${analytics.stats.total_volume.toLocaleString()} DA`} trend="+15%" icon="payments" color="green" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-8 mb-8">
        
        {/* --- Weekly Orders Line Chart (NEW) --- */}
        <div className="xl:col-span-3 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-6 border-b flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
            <div>
              <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-blue-600">trending_up</span> Product Order Trends
              </h3>
              <p className="text-xs text-slate-500 font-medium">Weekly number of orders per product</p>
            </div>
            
            <div className="flex items-center gap-2">
              <select 
                value={selectedProduct} 
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="All">All Products</option>
                {analytics.product_list.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select 
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option>Last 3 Months</option>
                <option>Last 6 Months</option>
                <option>All Time</option>
              </select>
            </div>
          </div>
          
          <div className="p-6 flex-1 min-h-[400px]">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lineChartData}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                   <XAxis 
                      dataKey="week" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fill: '#64748b', fontWeight: 'bold' }} 
                      dy={10} 
                      interval="preserveStartEnd"
                   />
                   <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} 
                      dx={-10} 
                   />
                   <RechartsTooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} 
                   />
                   <Legend verticalAlign="top" height={36} iconType="circle" />
                   
                   {selectedProduct === 'All' ? (
                     analytics.product_list.map((prod, idx) => (
                       <Line 
                          key={prod}
                          type="monotone" 
                          dataKey={prod} 
                          stroke={COLORS[idx % COLORS.length]} 
                          strokeWidth={3} 
                          dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} 
                          activeDot={{ r: 6, strokeWidth: 0 }} 
                       />
                     ))
                   ) : (
                     <Line 
                        type="monotone" 
                        dataKey={selectedProduct} 
                        stroke="#2563eb" 
                        strokeWidth={4} 
                        dot={{ r: 5, strokeWidth: 2, fill: '#fff' }} 
                        activeDot={{ r: 8, strokeWidth: 0 }} 
                     />
                   )}
                </LineChart>
             </ResponsiveContainer>
          </div>
        </div>

        {/* --- Official Prices (Dynamic from Backend) --- */}
        <div className="xl:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b flex items-center justify-between bg-green-50/30">
            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
              <span className="material-symbols-outlined text-green-700">sell</span> Official Prices
            </h3>
            <button onClick={() => { setEditingProduct(null); setIsModalOpen(true); }} className="bg-green-800 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm shadow-md hover:bg-green-900 transition-all">
              <span className="material-symbols-outlined text-base">add</span> Manage Price
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-bold border-b">
                <tr>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Price Info</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                   <tr><td colSpan="3" className="text-center py-10 text-slate-400">Loading Prices...</td></tr>
                ) : products.length === 0 ? (
                   <tr><td colSpan="3" className="text-center py-10 text-slate-400">No prices found.</td></tr>
                ) : products.map(prod => (
                  <tr key={prod.id} className="hover:bg-slate-50 transition-colors">
                    <td 
                        className="px-6 py-4 flex items-center gap-3 cursor-pointer group" 
                        onClick={() => setHistoryProduct(prod)}
                        title="View Price History"
                    >
                      <div className="relative">
                        <img 
                          src={prod.image || 'https://via.placeholder.com/100'} 
                          className="size-12 rounded-lg border object-cover shadow-sm group-hover:brightness-90 transition-all" 
                          onError={(e) => e.target.src='https://via.placeholder.com/100'} 
                        />
                        <div className="absolute -bottom-1 -right-1 bg-blue-100 text-blue-600 rounded-full p-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="material-symbols-outlined text-[10px]">history</span>
                        </div>
                      </div>
                      <div className="flex flex-col group-hover:text-blue-700 transition-colors">
                        <span className="font-bold text-sm text-slate-800 group-hover:text-blue-700 transition-colors">{prod.product_name}</span>
                        <span className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                          Added: {new Date(prod.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-black text-green-700 text-md">{prod.price} DA</span>
                        <span className="text-[10px] font-medium text-blue-500 flex items-center gap-1 mt-0.5">
                          <span className="material-symbols-outlined text-[12px]">update</span>
                          Updated: {new Date(prod.date_set).toLocaleDateString()}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setHistoryProduct(prod)} className="p-2 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-full transition-all" title="View History">
                          <span className="material-symbols-outlined text-[20px]">history</span>
                        </button>
                        <button onClick={() => { setEditingProduct(prod); setIsModalOpen(true); }} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-all" title="Edit Price">
                          <span className="material-symbols-outlined text-[20px]">edit</span>
                        </button>
                        <button onClick={() => handleDeletePrice(prod.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all">
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* --- Relocated Transaction History (NEW POSITION) --- */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-8">
        <div className="p-6 border-b flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
          <div>
            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
              <span className="material-symbols-outlined text-green-700">receipt_long</span> Real-time Transaction History
            </h3>
            <p className="text-xs text-slate-500 font-medium">Log of all placed and paid orders across the platform.</p>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">filter_alt</span>
                <select 
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-green-500/20 cursor-pointer"
                >
                  <option value="All Time">All Time</option>
                  <option value="Today">Today</option>
                  <option value="Last 7 Days">Last 7 Days</option>
                  <option value="This Month">This Month</option>
                </select>
             </div>
             <button 
              onClick={handleExport}
              className="bg-slate-100 text-slate-600 px-4 py-2 rounded-lg font-bold text-xs hover:bg-slate-200 transition-all"
             >
                Export Log
             </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-black tracking-wider border-b">
              <tr>
                <th className="px-6 py-4">Transaction ID</th>
                <th className="px-6 py-4">Execution Date</th>
                <th className="px-6 py-4">Buyer</th>
                <th className="px-6 py-4">Farmer</th>
                <th className="px-6 py-4">Settlement Amount</th>
                <th className="px-6 py-4">Lifecycle Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="6" className="text-center py-10 text-slate-400">Loading history...</td></tr>
              ) : analytics.transactions.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-10 text-slate-400">No transactions recorded.</td></tr>
              ) : analytics.transactions.map((txn, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded border border-blue-100">{txn.id}</span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500 font-medium">{txn.date}</td>
                  <td className="px-6 py-4 text-sm font-bold text-slate-800">{txn.buyer}</td>
                  <td className="px-6 py-4 text-sm font-bold text-slate-800">{txn.seller}</td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-black text-slate-800">{txn.amount}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                      txn.status === 'Delivered' ? 'bg-green-50 text-green-700 border-green-200' : 
                      txn.status === 'Cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                      'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {txn.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 bg-slate-50/50 border-t flex justify-center">
            <button className="text-xs font-black text-slate-400 hover:text-slate-600 transition-colors flex items-center gap-2">
                Show More Results <span className="material-symbols-outlined text-sm">expand_more</span>
            </button>
        </div>
      </div>

      <SetPriceModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSave={handleSavePrice} 
        initialData={editingProduct} 
        categories={categories}
      />

      {/* History Modal */}
      {historyProduct && (
         <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden">
               <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white z-20">
                  <div className="flex items-center gap-3">
                     <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                        <span className="material-symbols-outlined">update</span>
                     </div>
                     <div>
                         <h2 className="text-lg font-black text-slate-800 leading-tight">Price History</h2>
                         <p className="text-xs text-slate-500 font-medium">Tracking changes for: <span className="font-bold text-slate-800">{historyProduct.product_name}</span></p>
                     </div>
                  </div>
                  <button onClick={() => setHistoryProduct(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors flex items-center justify-center">
                     <span className="material-symbols-outlined text-lg">close</span>
                  </button>
               </div>
               
               <div className="p-8 bg-slate-50/50 flex-1 overflow-y-auto max-h-[60vh]">
                   <div className="relative mx-auto max-w-md">
                      {/* Vertical Line */}
                      <div className="absolute left-6 top-5 bottom-5 w-0.5 bg-slate-200"></div>
                      
                      {loadingHistory ? (
                          <div className="text-center py-10 text-slate-400 font-bold">Loading price history...</div>
                       ) : priceHistory.length === 0 ? (
                          <div className="text-center py-10 text-slate-400 font-bold">No history recorded yet.</div>
                       ) : priceHistory.map((entry, idx) => (
                          <div key={idx} className="relative pl-16 py-4 group">
                              <div className={`absolute left-2 top-1/2 -translate-y-1/2 flex items-center justify-center ${idx === 0 ? 'w-8 h-8 bg-blue-500 text-white' : 'w-7 h-7 bg-slate-200 text-slate-500'} rounded-full border-4 border-slate-50 shadow-sm z-10 transition-transform group-hover:scale-110`}>
                                  <span className="material-symbols-outlined text-[14px]">{idx === 0 ? 'sell' : 'history'}</span>
                              </div>
                              <div className={`bg-white p-5 rounded-xl border ${idx === 0 ? 'border-blue-100 shadow-sm' : 'border-slate-200 opacity-70'} hover:opacity-100 transition-opacity relative`}>
                                  <div className={`absolute w-3 h-3 bg-white border-l border-b ${idx === 0 ? 'border-blue-100' : 'border-slate-200'} rotate-45 -left-[7px] top-1/2 -translate-y-1/2`}></div>
                                  <div className="flex items-center justify-between mb-1">
                                      <span className={`font-black ${idx === 0 ? 'text-slate-800 text-lg' : 'text-slate-600 text-base'}`}>{entry.price} DA</span>
                                      {idx === 0 && <span className="text-[10px] uppercase tracking-wider font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded border border-blue-100">Current Price</span>}
                                  </div>
                                  <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                                    <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                                    {entry.date}
                                  </p>
                              </div>
                          </div>
                       ))}
                   </div>
               </div>
               
               <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end">
                   <button onClick={() => setHistoryProduct(null)} className="px-8 py-2.5 bg-slate-800 text-white font-bold rounded-xl shadow-md hover:bg-slate-900 transition-all text-sm">
                       Close Timeline
                   </button>
               </div>
            </div>
         </div>
      )}
    </div>
  );
}

// Stat Card Component
function StatCard({ title, value, trend, icon, color }) {
  const colorMap = {
    green: "bg-green-100 text-green-600",
    amber: "bg-amber-100 text-amber-600",
    red: "bg-red-100 text-red-600",
    blue: "bg-blue-100 text-blue-600"
  };
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-lg ${colorMap[color]}`}>
          <span className="material-symbols-outlined">{icon}</span>
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-black text-slate-800">{value}</span>
        <span className={`${trend.startsWith('+') ? 'text-green-600' : 'text-red-600'} text-xs font-bold bg-slate-50 px-1.5 py-0.5 rounded`}>
          {trend}
        </span>
      </div>
    </div>
  );
}