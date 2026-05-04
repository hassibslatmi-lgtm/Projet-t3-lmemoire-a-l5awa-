import React, { useState, useEffect, useMemo } from 'react';
import AddCategoryModal from './AddCategoryModal';
import { getCategories, deleteCategory, addCategory, updateCategory, getMarketAnalytics } from '../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

export default function AdminManageCategories() {
  const [categories, setCategories] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState({
    stats: { transaction_volume: 0, total_categories: 0, total_products: 0, total_orders: 0 },
    revenue_by_category: [],
    orders_by_category: []
  });

  const COLORS = ['#1e3a8a', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  useEffect(() => {
    fetchCategories();
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const data = await getMarketAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error("Error fetching market analytics", err);
    }
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await getCategories();
      setCategories(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error("Error fetching categories", err);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingCategory(null);
    setIsModalOpen(true);
  };

  const handleEdit = (cat) => {
    setEditingCategory({
      id: cat.id,
      name: cat.name,
      desc: cat.description,
      img: cat.image,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this category?")) {
      try {
        await deleteCategory(id);
        setCategories(prev => prev.filter(c => c.id !== id));
      } catch (err) {
        alert("Delete failed.");
      }
    }
  };

  const handleSaveCategory = async (categoryData) => {
    const formData = new FormData();
    formData.append('name', categoryData.name);
    formData.append('description', categoryData.desc);
    
    // التعديل: ربط الملف بـ 'image' ليتوافق مع Backend
    if (categoryData.imageFile) {
      formData.append('image', categoryData.imageFile);
    }

    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, formData);
      } else {
        await addCategory(formData);
      }
      fetchCategories();
      setIsModalOpen(false);
      setEditingCategory(null);
    } catch (err) {
      console.error("Save error:", err);
      alert("Error saving data. Check if category name exists.");
    }
  };

  return (
    <div className="flex-1 p-4 md:p-8 bg-surface-container-lowest min-h-screen space-y-8 animate-in fade-in duration-700">
      
      {/* Header & Stats Section */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h2 className="text-2xl font-black text-on-surface tracking-tight flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-3xl">category</span>
              Ecosystem Product Taxonomy
            </h2>
            <p className="text-on-surface-variant text-sm font-medium mt-1">Strategic management of the national agricultural catalog and category architecture.</p>
          </div>
          <button 
            onClick={handleAdd} 
            className="bg-primary text-on-primary px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">add_circle</span> 
            Define New Category
          </button>
        </div>

        {/* Analytics Top Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: 'Transaction Volume', value: `${analytics.stats.transaction_volume.toLocaleString()} DZD`, icon: 'payments', color: 'bg-blue-100 text-blue-700', trend: 'Global Market' },
            { label: 'Category Count', value: analytics.stats.total_categories, icon: 'account_tree', color: 'bg-green-100 text-green-700', trend: 'Taxonomy Depth' },
            { label: 'Total Inventory', value: analytics.stats.total_products, icon: 'inventory_2', color: 'bg-amber-100 text-amber-700', trend: 'Registered SKU' },
            { label: 'Total Orders', value: analytics.stats.total_orders, icon: 'shopping_cart', color: 'bg-purple-100 text-purple-700', trend: 'Market Velocity' }
          ].map((stat, idx) => (
            <div key={idx} className="bg-surface p-6 rounded-[2rem] border border-outline-variant/30 shadow-sm relative overflow-hidden group hover:border-primary/30 transition-all">
              <div className="absolute top-0 right-0 p-8 bg-primary/5 rounded-full -mr-10 -mt-10 blur-xl group-hover:bg-primary/10 transition-colors"></div>
              <div className={`p-3 ${stat.color} rounded-2xl w-fit mb-4 relative z-10 shadow-sm`}>
                <span className="material-symbols-outlined">{stat.icon}</span>
              </div>
              <p className="text-on-surface-variant text-[10px] font-black uppercase tracking-widest mb-1 relative z-10">{stat.label}</p>
              <h3 className="text-2xl font-black text-on-surface relative z-10 tracking-tight">{stat.value}</h3>
              <p className="text-[10px] text-on-surface-variant/60 font-bold mt-2 flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">analytics</span>
                {stat.trend}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Categories Registry List */}
      <div className="bg-surface rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-outline-variant/30 flex items-center justify-between bg-surface-container-low">
          <h3 className="text-sm font-black text-on-surface uppercase tracking-widest flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">list_alt</span>
            Registry Records
          </h3>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Live Database</span>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-lowest text-on-surface-variant">
                <th className="px-8 py-4 text-[11px] font-black uppercase tracking-widest">Category Asset</th>
                <th className="px-8 py-4 text-[11px] font-black uppercase tracking-widest">Registry Date</th>
                <th className="px-8 py-4 text-[11px] font-black uppercase tracking-widest text-right">Control Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {categories?.map(cat => (
                <tr key={cat.id} className="hover:bg-primary/[0.02] transition-colors group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-5">
                      <div 
                        className="w-14 h-14 rounded-2xl bg-surface-container-high bg-cover bg-center border border-outline-variant/30 flex-shrink-0 flex items-center justify-center overflow-hidden shadow-sm group-hover:border-primary/40 transition-all" 
                        style={{ backgroundImage: cat.image ? `url('${cat.image}')` : 'none' }}
                      >
                        {!cat.image && <span className="material-symbols-outlined text-on-surface-variant/30">image</span>}
                      </div>
                      <div>
                        <p className="font-black text-on-surface group-hover:text-primary transition-colors">{cat.name}</p>
                        <p className="text-xs text-on-surface-variant font-medium line-clamp-1 opacity-70">{cat.description || 'No specialized description provided.'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="text-sm text-on-surface-variant font-bold">
                      {cat.created_at ? new Date(cat.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                    </span>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <div className="flex justify-end gap-3">
                      <button onClick={() => handleEdit(cat)} className="p-2.5 text-on-surface-variant hover:text-primary hover:bg-primary/10 rounded-xl transition-all cursor-pointer border border-transparent hover:border-primary/20">
                        <span className="material-symbols-outlined text-lg">edit</span>
                      </button>
                      <button onClick={() => handleDelete(cat.id)} className="p-2.5 text-on-surface-variant hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer border border-transparent hover:border-red-200">
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && categories.length === 0 && (
            <div className="p-20 text-center text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl opacity-20 mb-3">folder_off</span>
              <p className="font-bold opacity-50 uppercase tracking-widest text-xs">Registry Empty</p>
            </div>
          )}
          {loading && (
            <div className="p-10 text-center">
              <div className="inline-block w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
        </div>
      </div>

      {/* Analytics Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Revenue by Category (Successful Category) */}
        <div className="bg-surface p-8 rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden group">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-black text-on-surface tracking-tight flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">analytics</span>
                Fiscal Performance by Category
              </h3>
              <p className="text-xs text-on-surface-variant font-medium">Total revenue generated across the departmental taxonomy.</p>
            </div>
            <div className="bg-primary/5 px-3 py-1 rounded-full border border-primary/10">
              <span className="text-[10px] font-black text-primary uppercase tracking-wider">Revenue Audit</span>
            </div>
          </div>
          
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.revenue_by_category} margin={{ bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#1e3a8a' }} 
                  angle={-20}
                  textAnchor="end"
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} 
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(30, 58, 138, 0.05)' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Bar 
                  dataKey="revenue" 
                  radius={[8, 8, 0, 0]} 
                  barSize={45}
                  name="Generated Money (DZD)"
                >
                  {analytics.revenue_by_category.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Orders by Category (Pie Chart) */}
        <div className="bg-surface p-8 rounded-[2.5rem] border border-outline-variant/30 shadow-sm overflow-hidden group">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-black text-on-surface tracking-tight flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">pie_chart</span>
                Market Share Distribution
              </h3>
              <p className="text-xs text-on-surface-variant font-medium">Market penetration based on total order volume per category.</p>
            </div>
          </div>
          
          <div className="h-[320px] w-full flex flex-col items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.orders_by_category}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={110}
                  paddingAngle={8}
                  dataKey="order_count"
                >
                  {analytics.orders_by_category.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 'bold' }}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36} 
                  iconType="circle"
                  formatter={(value) => <span className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <AddCategoryModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSave={handleSaveCategory}
        initialData={editingCategory}
      />
    </div>
  );
}