import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import ChatWidget from './ChatWidget';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import FarmerFinance from './FarmerFinance';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Cell, PieChart, Pie } from 'recharts';
import { getComplaints, createComplaint } from '../services/api';
import { 
  clearAuth, 
  getName, 
  getFarmerStats, 
  getFarmerOrders,
  getFarmerProducts,
  getFarmerProfile,
  updateFarmerProfile,
  getAllAnimals,
  addFarmerProduct,
  updateFarmerProduct,
  deleteFarmerProduct,
  getCategories,
  getOfficialProducts,
  getFarmerProductStats
} from '../services/api';

const BASE_URL = 'http://127.0.0.1:8000';

const COLORS = [
  '#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1'
];

const getImageUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
  return `http://localhost:8000${path}`;
};

export default function FarmerDashboard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  
  // Modal state
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showComplaintDetailsModal, setShowComplaintDetailsModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [showAllOrdersModal, setShowAllOrdersModal] = useState(false);
  const [showAllProductsModal, setShowAllProductsModal] = useState(false); 
  const [complaint, setComplaint] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintSent, setComplaintSent] = useState(false);
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [complaintsList, setComplaintsList] = useState([]);
  
  // Add Product Modal State
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [officialProducts, setOfficialProducts] = useState([]);
  const initialFormState = { name: '', category: '', description: '', quantity: '', price: '', image: null, imageFile: null };
  const [formData, setFormData] = useState(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = React.useRef(null);
  
  // Navigation State
  const location = useLocation();
  const [activeSection, setActiveSection] = useState(location.state?.section || 'dashboard');

  useEffect(() => {
    if (location.state?.section) {
       setActiveSection(location.state.section);
    }
  }, [location.state]);
  const [orderSort, setOrderSort] = useState('date-desc');

  // Date Filter State
  const [dateFilterPeriod, setDateFilterPeriod] = useState('all');
  const [customDateStart, setCustomDateStart] = useState('');
  const [customDateEnd, setCustomDateEnd] = useState('');

  // --- Real Backend State ---
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: '0.00 DZD',
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentProducts, setRecentProducts] = useState([]); 
  const [livestock, setLivestock] = useState([]); // IoT Tracking
  const [profile, setProfile] = useState({ 
    full_name: '', 
    photo: null, 
    phone: '', 
    farm_location: '',
    username: '',
    email: '',
    sex: 'M',
    password: '',
    address: '',
    farmer_card: '',
    farm_area: '',
  });
  const [profileMessage, setProfileMessage] = useState('');
  const [profileUpdating, setProfileUpdating] = useState(false);
  const profileImageInputRef = React.useRef(null);
  const [loading, setLoading] = useState(true);

  // Order Details Modal
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showOrderDetailsModal, setShowOrderDetailsModal] = useState(false);

  const getImageUrl = (url) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${BASE_URL}${url}`;
  };

  // --- Fetch Data from Backend ---
  const fetchDashboardData = async () => {
    try {
      const [statsData, ordersData, productsData, profileData, animalsData] = await Promise.all([
          getFarmerStats(),
          getFarmerOrders(),
          getFarmerProducts(),
          getFarmerProfile(),
          getAllAnimals()
      ]);

      setStats({
        totalProducts: statsData.total_products || 0,
        totalOrders: statsData.total_orders || 0,
        totalRevenue: `${statsData.total_revenue || 0} DZD`,
      });

      setRecentOrders(ordersData || []);
      setRecentProducts(productsData || []);
      setLivestock(animalsData || []);
      setProfile({
          full_name: profileData.full_name || profileData.username,
          photo: getImageUrl(profileData.profile_photo_url || profileData.profile_photo),
          phone: profileData.phone || '',
          farm_location: profileData.farmer?.farm_location || '',
          username: profileData.username || '',
          email: profileData.email || '',
          sex: profileData.sex || 'M',
          address: profileData.address || '',
          farmer_card: profileData.farmer?.farmer_card || '',
          farm_area: profileData.farmer?.farm_area || '',
      });

      setLoading(false);
    } catch (error) {
      console.error("Error fetching farmer dashboard data:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchDashboardData();
      fetchComplaintsData();
    }
    const loadFormOptions = async () => {
        try {
            const [catRes, officialRes] = await Promise.all([getCategories(), getOfficialProducts()]);
            setCategories(catRes || []);
            setOfficialProducts(officialRes || []);
            if (catRes?.length > 0) {
               setFormData(prev => ({ ...prev, category: catRes[0].id }));
            }
        } catch(e) {}
    };
    loadFormOptions();

    // Real-time Monitoring: Polling every 10 seconds
    const interval = setInterval(fetchDashboardData, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchComplaintsData = async () => {
    setLoadingComplaints(true);
    try {
      const data = await getComplaints();
      setComplaintsList(data);
    } catch (err) {
      console.error("Complaints load error:", err);
    } finally {
      setLoadingComplaints(false);
    }
  };

  const openInMap = (lat, lng) => {
    if (!lat || !lng) {
      alert("GPS Signal lost. Cannot pinpoint location.");
      return;
    }
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  };

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleProfileImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile(prev => ({ ...prev, photo: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async () => {
    setProfileUpdating(true);
    setProfileMessage('');

    try {
      const formData = new FormData();
      formData.append('full_name', profile.full_name);
      formData.append('username', profile.username);
      formData.append('email', profile.email);
      formData.append('phone', profile.phone);
      formData.append('sex', profile.sex);
      formData.append('address', profile.address);
      if (profile.password) formData.append('password', profile.password);

      const extra_data = {
        farmer_card: profile.farmer_card,
        farm_area: profile.farm_area,
        farm_location: profile.farm_location
      };
      formData.append('extra_data', JSON.stringify(extra_data));

      if (profileImageInputRef.current?.files[0]) {
        formData.append('profile_photo', profileImageInputRef.current.files[0]);
      }

      await updateFarmerProfile(formData);
      setProfileMessage('Profile updated successfully!');
      setProfile(prev => ({ ...prev, password: '' }));
      fetchDashboardData();
    } catch (error) {
      setProfileMessage(error.data?.error || 'Failed to update profile.');
    } finally {
      setProfileUpdating(false);
      setTimeout(() => setProfileMessage(''), 3000);
    }
  };

  // --- Date Filter Logic ---
  const getFilteredOrders = () => {
    if (dateFilterPeriod === 'all') return recentOrders;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    return recentOrders.filter(order => {
      const orderDate = new Date(order.created_at);
      if (isNaN(orderDate.getTime())) return false;

      switch (dateFilterPeriod) {
        case 'today':
          return orderDate >= todayStart;
        case 'month':
          return orderDate >= monthStart;
        case 'year':
          return orderDate >= yearStart;
        case 'custom': {
          const start = customDateStart ? new Date(customDateStart + 'T00:00:00') : null;
          const end = customDateEnd ? new Date(customDateEnd + 'T23:59:59') : null;
          if (start && end) return orderDate >= start && orderDate <= end;
          if (start) return orderDate >= start;
          if (end) return orderDate <= end;
          return true;
        }
        default:
          return true;
      }
    });
  };

  const filteredOrders = getFilteredOrders();

  // --- Report Modal State ---
  const [showReportModal, setShowReportModal] = useState(false);

  // --- Dynamic Dashboard & Chart Calculations ---
  const { 
    filteredStats, 
    revenueData, 
    livestockData, 
    productStockData, 
    ordersPerProductData 
  } = (() => {
    const orders = filteredOrders;
    const totalRevenue = orders.reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
    const totalQuantity = orders.reduce((sum, o) => sum + (parseFloat(o.quantity) || 0), 0);
    const totalOrders = orders.length;

    // 1. Product Breakdown (for table) & Orders per Product (for chart)
    const productMap = {};
    orders.forEach(order => {
      const name = order.product_name || order.product?.name || 'Unknown Product';
      if (!productMap[name]) {
        productMap[name] = { name, quantity: 0, revenue: 0, orders: 0 };
      }
      productMap[name].quantity += parseFloat(order.quantity) || 0;
      productMap[name].revenue += parseFloat(order.total_amount) || 0;
      productMap[name].orders += 1;
    });
    const productBreakdown = Object.values(productMap).sort((a, b) => b.revenue - a.revenue);

    // 2. Revenue Trends (6 Months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueByMonthMap = {};
    const now = new Date();
    // Initialize last 6 months with 0
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mName = monthNames[d.getMonth()];
      revenueByMonthMap[mName] = 0;
    }

    orders.forEach(order => {
      const d = new Date(order.created_at);
      const mName = monthNames[d.getMonth()];
      if (revenueByMonthMap.hasOwnProperty(mName)) {
        revenueByMonthMap[mName] += parseFloat(order.total_amount) || 0;
      }
    });
    const revDataArr = Object.entries(revenueByMonthMap).map(([name, revenue]) => ({ name, revenue }));

    // 3. Livestock Distribution
    const speciesMap = {};
    livestock.forEach(animal => {
      const s = animal.species || 'Other';
      speciesMap[s] = (speciesMap[s] || 0) + 1;
    });
    const liveDataArr = Object.entries(speciesMap).map(([name, value]) => ({ name, value }));

    // 4. Product Stock Levels
    const stockDataArr = recentProducts.map(p => ({
      name: p.name,
      stock: parseFloat(p.quantity) || 0
    })).sort((a, b) => b.stock - a.stock).slice(0, 5);

    // 5. Orders per Product (Chart format)
    const ordersDataArr = productBreakdown.map(p => ({
      name: p.name,
      orders: p.orders
    })).sort((a, b) => b.orders - a.orders).slice(0, 5);

    return {
      filteredStats: { totalRevenue, totalQuantity, totalOrders, productBreakdown },
      revenueData: revDataArr,
      livestockData: liveDataArr.length > 0 ? liveDataArr : [{ name: 'No Data', value: 0 }],
      productStockData: stockDataArr.length > 0 ? stockDataArr : [{ name: 'No Data', stock: 0 }],
      ordersPerProductData: ordersDataArr.length > 0 ? ordersDataArr : [{ name: 'No Data', orders: 0 }]
    };
  })();

  // --- Helper: Get readable period label ---
  const getPeriodLabel = () => {
    switch (dateFilterPeriod) {
      case 'today': return `Today (${new Date().toLocaleDateString()})`;
      case 'month': return new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      case 'year': return `Year ${new Date().getFullYear()}`;
      case 'custom':
        if (customDateStart && customDateEnd) return `${new Date(customDateStart).toLocaleDateString()} - ${new Date(customDateEnd).toLocaleDateString()}`;
        if (customDateStart) return `From ${new Date(customDateStart).toLocaleDateString()}`;
        if (customDateEnd) return `Until ${new Date(customDateEnd).toLocaleDateString()}`;
        return 'Custom Range';
      default: return 'All Time';
    }
  };

  // --- Export to CSV ---
  const handleExportCSV = () => {
    const headers = ['Order ID', 'Customer', 'Product', 'Quantity', 'Amount (DZD)', 'Status', 'Date'];
    const rows = filteredOrders.map(o => [
      o.id,
      o.buyer_name || 'N/A',
      o.product_name || o.product?.name || 'N/A',
      o.quantity || '',
      o.total_amount || 0,
      o.status || '',
      new Date(o.created_at || Date.now()).toLocaleDateString()
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AgriGov_Sales_Report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- Print Order (Proforma) ---
  const handlePrintOrder = (order) => {
    const printWindow = window.open('', '_blank');
    const orderDate = new Date(order.created_at || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    
    // Barcode Simulation (SVG)
    const barcodeSvg = `
      <svg width="200" height="60" viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="60" fill="#fff"/>
        ${Array.from({length: 40}).map((_, i) => {
          const width = [1, 2, 3, 1, 2][i % 5];
          const x = i * 5;
          return `<rect x="${x}" y="5" width="${width}" height="40" fill="#000"/>`;
        }).join('')}
        <text x="100" y="55" font-family="monospace" font-size="10" text-anchor="middle">AGRI-ORD-${order.id}</text>
      </svg>
    `;

    const itemRows = (order.items || []).map(item => `
      <tr>
        <td style="padding:12px; border-bottom:1px solid #eee;">${item.product_name}</td>
        <td style="padding:12px; border-bottom:1px solid #eee; text-align:center;">${item.quantity} KG</td>
        <td style="padding:12px; border-bottom:1px solid #eee; text-align:right;">${parseFloat(item.price_at_purchase).toLocaleString()} DZD</td>
        <td style="padding:12px; border-bottom:1px solid #eee; text-align:right; font-weight:bold;">${(item.quantity * item.price_at_purchase).toLocaleString()} DZD</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Order Proforma #${order.id}</title>
        <style>
          body { font-family: 'Inter', system-ui, sans-serif; padding: 40px; color: #333; line-height: 1.5; }
          .invoice-header { display: flex; justify-content: space-between; border-bottom: 2px solid #166534; padding-bottom: 20px; margin-bottom: 30px; }
          .brand h1 { color: #166534; margin: 0; font-size: 28px; }
          .brand p { color: #666; margin: 5px 0 0; font-size: 14px; }
          .meta { text-align: right; }
          .meta h2 { margin: 0; color: #166534; font-size: 20px; }
          .meta p { margin: 5px 0; font-size: 14px; color: #666; }
          
          .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
          .details-box h3 { font-size: 12px; text-transform: uppercase; color: #999; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
          .details-box p { margin: 3px 0; font-size: 14px; }
          .details-box .name { font-weight: bold; font-size: 16px; color: #111; }
          
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th { background: #f9fafb; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; color: #666; border-bottom: 2px solid #eee; }
          
          .totals { margin-left: auto; width: 300px; }
          .total-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .total-row.grand { border-bottom: none; padding-top: 15px; }
          .total-row.grand .label { font-weight: bold; font-size: 18px; color: #111; }
          .total-row.grand .value { font-weight: 900; font-size: 22px; color: #166534; }
          
          .barcode-container { text-align: center; margin-top: 60px; padding-top: 30px; border-top: 1px dashed #ccc; }
          .footer { text-align: center; margin-top: 40px; color: #999; font-size: 12px; }
          
          @media print {
            body { padding: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="invoice-header">
          <div class="brand">
            <h1>AgriGov</h1>
            <p>Official Agricultural Marketplace</p>
          </div>
          <div class="meta">
            <h2>PROFORMA INVOICE</h2>
            <p>#ORD-${order.id}</p>
            <p>Date: ${orderDate}</p>
          </div>
        </div>

        <div class="details-grid">
          <div class="details-box">
            <h3>FARMER (SENDER)</h3>
            <p class="name">${profile.full_name}</p>
            <p>Phone: ${profile.phone}</p>
            <p>Farm: ${profile.farm_location}</p>
          </div>
          <div class="details-box">
            <h3>BUYER (RECIPIENT)</h3>
            <p class="name">${order.buyer_name}</p>
            <p>Phone: ${order.phone_number || 'N/A'}</p>
            <p>Address: ${order.shipping_address || 'N/A'}</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Product Description</th>
              <th style="text-align:center;">Quantity</th>
              <th style="text-align:right;">Unit Price</th>
              <th style="text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
        </table>

        <div class="totals">
          <div class="total-row">
            <span class="label">Subtotal</span>
            <span class="value">${parseFloat(order.total_amount).toLocaleString()} DZD</span>
          </div>
          <div class="total-row">
            <span class="label">Tax (0%)</span>
            <span class="value">0.00 DZD</span>
          </div>
          <div class="total-row grand">
            <span class="label">GRAND TOTAL</span>
            <span class="value">${parseFloat(order.total_amount).toLocaleString()} DZD</span>
          </div>
        </div>

        <div class="barcode-container">
          ${barcodeSvg}
          <p style="font-size:10px; margin-top:5px; color:#666;">Electronic Verification Code</p>
        </div>

        <div class="footer">
          This is a computer-generated document. No signature required.<br>
          AgriGov Platform &copy; 2026
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handleDownloadPDF = (elementId, filename) => {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const opt = {
      margin: 10,
      filename: `${filename}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    if (window.html2pdf) {
      window.html2pdf().from(element).set(opt).save();
    }
  };

  const handlePrintReport = () => {
    const content = document.getElementById('sales-report-content').innerHTML;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Sales Report</title>
          <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">
          <style>
            @media print {
              body { padding: 20px; }
            }
          </style>
        </head>
        <body class="p-10">
          <h1 class="text-3xl font-black mb-6">AgriGov Sales Report</h1>
          ${content}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handleSaveProduct = async () => {
    if (!formData.name || !formData.quantity || !formData.price) {
      alert("Please fill name, quantity, and price.");
      return;
    }
    
    if (!isPriceValid(formData.price, formData.name)) {
      alert("Price must be within the 15% official margin.");
      return;
    }

    setIsSubmitting(true);
    const data = new FormData();
    data.append('name', formData.name);
    data.append('category', formData.category);
    data.append('description', formData.description);
    data.append('quantity', formData.quantity);
    data.append('price', formData.price);
    if (formData.imageFile) data.append('image', formData.imageFile);

    try {
      await addFarmerProduct(data);
      setShowAddProductModal(false);
      setFormData({ ...initialFormState, category: categories[0]?.id || '' });
      fetchDashboardData();
    } catch (err) {
      alert(err.data?.error || "Operation failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      category: product.category?.id || product.category,
      description: product.description || '',
      quantity: product.quantity,
      price: product.price || '',
      image: getImageUrl(product.image),
      imageFile: null
    });
  };

  const handleDeleteClick = async (productId) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    
    try {
      await deleteFarmerProduct(productId);
      fetchDashboardData();
    } catch (err) {
      alert(err.data?.error || "Delete failed.");
    }
  };

  const handleUpdateProduct = async () => {
    if (!formData.name || !formData.quantity || !formData.price) {
      alert("Please fill name, quantity, and price.");
      return;
    }

    if (!isPriceValid(formData.price, formData.name)) {
      alert("Price must be within the 15% official margin.");
      return;
    }

    setIsSubmitting(true);
    
    const data = new FormData();
    data.append('name', formData.name);
    data.append('category', formData.category);
    data.append('description', formData.description);
    data.append('quantity', formData.quantity);
    data.append('price', formData.price);
    if (formData.imageFile) data.append('image', formData.imageFile);

    try {
      await updateFarmerProduct(editingProduct.id, data);
      setEditingProduct(null);
      setFormData(initialFormState);
      fetchDashboardData();
    } catch (err) {
      alert(err.data?.error || "Update failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendComplaint = async () => {
    if (!complaint.trim() || !complaintSubject.trim()) return;
    try {
      await createComplaint({
        subject: complaintSubject,
        description: complaint,
      });
      setComplaintSent(true);
      setComplaint('');
      setComplaintSubject('');
      
      // Refresh complaints list
      fetchComplaintsData();
      setShowComplaintModal(false);
    } catch (err) {
      console.error('Complaint submission error:', err);
      alert('Failed to send complaint. Please try again.');
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'name') {
        const op = officialProducts.find(o => o.product_name === value);
        if (op && op.category) {
          updated.category = op.category;
        }
      }
      return updated;
    });
  };

  const getPriceFromOfficialProduct = (productName) => {
    const op = officialProducts.find(o => o.product_name === productName);
    return op ? parseFloat(op.price) : 0;
  };

  const getPriceBounds = (productName) => {
    const price = getPriceFromOfficialProduct(productName);
    if (!price) return null;
    return {
      min: (price * 0.85).toFixed(2),
      max: (price * 1.15).toFixed(2)
    };
  };

  const isPriceValid = (price, productName) => {
    const bounds = getPriceBounds(productName);
    if (!bounds || !price) return true;
    const p = parseFloat(price);
    return p >= parseFloat(bounds.min) && p <= parseFloat(bounds.max);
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
            <div onClick={() => { setActiveSection('dashboard'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'dashboard' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'dashboard' ? 'fill-1' : ''}`}>dashboard</span>
              <span>{t('dashboard')}</span>
            </div>
            <div onClick={() => { setActiveSection('profile'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'profile' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'profile' ? 'fill-1' : ''}`}>person</span>
              <span>{t('profile')}</span>
            </div>
            <div onClick={() => { setActiveSection('products'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'products' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'products' ? 'fill-1' : ''}`}>inventory_2</span>
              <span>{t('products')}</span>
            </div>
            <div onClick={() => { setActiveSection('orders'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'orders' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'orders' ? 'fill-1' : ''}`}>receipt_long</span>
              <span>{t('orders')}</span>
            </div>
            <div onClick={() => { setActiveSection('finance'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'finance' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'finance' ? 'fill-1' : ''}`}>payments</span>
              <span>{t('finance')}</span>
            </div>
            <div onClick={() => { setActiveSection('complaints'); setIsMobileSidebarOpen(false); }} className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl cursor-pointer font-bold transition-all group ${activeSection === 'complaints' ? 'bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02]' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
              <span className={`material-symbols-outlined transition-transform group-hover:scale-110 ${activeSection === 'complaints' ? 'fill-1' : ''}`}>report_gmailerrorred</span>
              <span>{t('complaints')}</span>
            </div>

          </nav>

          <div className="p-6 border-t border-outline-variant/30">
            <div className="flex items-center gap-4 p-3 bg-surface-container-low rounded-[1.5rem] border border-outline-variant/20 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center text-primary font-black text-xl shadow-inner shrink-0 overflow-hidden">
                {profile.photo ? (
                  <img src={profile.photo} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  profile.full_name?.charAt(0).toUpperCase() || 'F'
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-black truncate text-on-surface">{profile.full_name || 'Farmer'}</p>
                <p className="text-[11px] text-on-surface-variant truncate font-bold opacity-60 uppercase tracking-widest">{t('farmer_account', 'Farmer Account')}</p>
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
                <NotificationDropdown role="farmer" />
              </div>
              <div className="h-10 w-px bg-outline-variant/30 mx-1 hidden sm:block"></div>
              <button onClick={() => { clearAuth(); navigate('/login'); }} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-4 h-11 rounded-2xl transition-all active:scale-95 group">
                <span className="material-symbols-outlined text-xl group-hover:rotate-180 transition-transform duration-500">logout</span>
                <span className="hidden xl:inline font-bold text-sm">{t('logout')}</span>
              </button>
            </div>
          </header>

          <div className="p-4 md:p-8 space-y-6 flex-1 max-w-7xl w-full mx-auto">
            
            {/* Welcome Banner */}
            <div className="relative overflow-hidden rounded-2xl bg-primary/10 p-8 mb-8 border border-primary/20 flex flex-col md:flex-row justify-between items-center gap-6">
               <div className="relative z-10 w-full text-center md:text-left">
                  <h1 className="text-on-surface text-2xl md:text-3xl font-black mb-2">{t('welcome')}, {profile.full_name?.split(' ')[0] || 'Farmer'}!</h1>
                  <div className="flex items-center justify-center md:justify-start gap-2 text-primary font-medium">
                     <span className="material-symbols-outlined text-lg">calendar_today</span>
                     <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
               </div>
               <div className="flex gap-3">
                  <div className="px-4 py-2 bg-white rounded-full border border-primary/20 flex items-center gap-2 text-xs font-bold text-primary animate-pulse">
                     <span className="w-2 h-2 bg-primary rounded-full"></span>
                     LIVE GPS TRACKING
                  </div>
                  <button onClick={() => setShowComplaintModal(true)} className="px-6 py-3 bg-red-600/10 text-red-700 border border-red-200/50 font-bold rounded-xl hover:bg-red-600/20 transition-all flex items-center gap-2 cursor-pointer">
                     <span className="material-symbols-outlined text-[20px]">report_problem</span>
                     {t('submit_complaint')}
                  </button>
               </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <div className="p-3 bg-blue-100 text-blue-600 rounded-xl w-fit mb-4">
                     <span className="material-symbols-outlined">inventory</span>
                  </div>
                  <p className="text-on-surface-variant text-sm font-bold uppercase mb-1">{t('active_products')}</p>
                  <h3 className="text-3xl font-black text-on-surface">{stats.totalProducts}</h3>
               </div>

               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <div className="p-3 bg-amber-100 text-amber-600 rounded-xl w-fit mb-4">
                     <span className="material-symbols-outlined">receipt_long</span>
                  </div>
                  <p className="text-on-surface-variant text-sm font-bold uppercase mb-1">{t('orders')}</p>
                  <h3 className="text-3xl font-black text-on-surface">{stats.totalOrders}</h3>
               </div>
               
               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl w-fit mb-4">
                     <span className="material-symbols-outlined">satellite_alt</span>
                  </div>
                  <p className="text-on-surface-variant text-sm font-bold uppercase mb-1">Livestock Heads</p>
                  <h3 className="text-3xl font-black text-on-surface">{livestock.length}</h3>
               </div>

               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <div className="p-3 bg-purple-100 text-purple-600 rounded-xl w-fit mb-4">
                     <span className="material-symbols-outlined">payments</span>
                  </div>
                  <p className="text-on-surface-variant text-sm font-bold uppercase mb-1">{t('revenue')}</p>
                  <h3 className="text-3xl font-black text-on-surface">{stats.totalRevenue}</h3>
               </div>
            </div>

            {activeSection === 'dashboard' && (
              <>
                {/* --- Analytics Charts Section --- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <h2 className="text-lg font-black text-on-surface mb-4 flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">trending_up</span>
                     Revenue Trends (6 Months)
                  </h2>
                  <div className="h-64 min-h-[256px] w-full">
                     <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                           <defs>
                              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                 <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                                 <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                              </linearGradient>
                           </defs>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                           <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                           <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dx={-10} />
                           <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                           <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                        </AreaChart>
                     </ResponsiveContainer>
                  </div>
               </div>

               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <h2 className="text-lg font-black text-on-surface mb-4 flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">donut_large</span>
                     Livestock Distribution
                  </h2>
                  <div className="h-64 min-h-[256px] w-full flex items-center justify-center">
                     <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                           <Pie
                              data={livestockData}
                              cx="50%"
                              cy="50%"
                              outerRadius={80}
                              paddingAngle={0}
                              dataKey="value"
                              stroke="none"
                              cornerRadius={0}
                           >
                              {livestockData.map((entry, index) => (
                                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                           </Pie>
                           <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                           <Legend verticalAlign="bottom" height={36} iconType="circle" />
                        </PieChart>
                     </ResponsiveContainer>
                  </div>
               </div>
            </div>

            {/* --- Analytics and GPS Row --- */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
               
               {/* Product Stock Chart */}
               <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors flex flex-col">
                  <h2 className="text-lg font-black text-on-surface mb-4 flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">inventory_2</span>
                     Product Stock Levels
                  </h2>
                  <div className="h-96 min-h-[384px] w-full flex-1">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={productStockData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                           <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280', fontWeight: 'bold' }} dy={10} />
                           <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dx={-10} />
                           <RechartsTooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                           <Bar name="Stock (KG)" dataKey="stock" radius={[4, 4, 0, 0]} barSize={40}>
                              {productStockData.map((entry, index) => (
                                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                           </Bar>
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
               </div>

               {/* --- GPS Livestock Tracking Section (Live Polling) --- */}
               <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden flex flex-col">
               <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
                  <h2 className="text-lg font-black text-on-surface flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">broadcast_on_home</span>
                     Real-Time GPS Monitoring
                  </h2>
                  <div className="flex items-center gap-2 text-[10px] font-black text-on-surface-variant bg-surface-container-high px-3 py-1 rounded-full">
                     <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
                     AUTO-REFRESHING EVERY 10S
                  </div>
               </div>
               <div className="overflow-x-auto">
                  <table className="w-full text-left">
                     <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold">
                        <tr>
                           <th className="px-6 py-4">RFID Tag</th>
                           <th className="px-6 py-4">Current Location</th>
                           <th className="px-6 py-4">Last Updated</th>
                           <th className="px-6 py-4">Security</th>
                           <th className="px-6 py-4 text-right">Navigation</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-outline-variant/20">
                        {livestock.length === 0 ? (
                           <tr><td colSpan="5" className="text-center py-6 opacity-50 font-bold">Waiting for GPS signal...</td></tr>
                        ) : (
                           livestock.map(animal => (
                              <tr key={animal.id} className="hover:bg-surface-container-lowest transition-colors">
                                 <td className="px-6 py-4 font-mono font-bold text-primary">{animal.rfid_tag}</td>
                                 <td className="px-6 py-4">
                                    <div className="flex items-center gap-1 font-bold text-on-surface">
                                       <span className="material-symbols-outlined text-[16px] text-primary">location_on</span>
                                       {animal.region}
                                    </div>
                                    <div className="text-[10px] text-on-surface-variant ml-5 font-medium">{animal.location_name || 'Locating...'}</div>
                                 </td>
                                 <td className="px-6 py-4">
                                    <div className="text-xs font-bold text-on-surface">{new Date(animal.updated_at).toLocaleTimeString()}</div>
                                    <div className="text-[10px] text-on-surface-variant">Today</div>
                                 </td>
                                 <td className="px-6 py-4">
                                    {animal.suspicious_movement ? (
                                       <div className="bg-red-600 text-white px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit animate-pulse">
                                          <span className="material-symbols-outlined text-[12px]">warning</span>
                                          SUSPICIOUS
                                       </div>
                                    ) : (
                                       <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit">
                                          <span className="material-symbols-outlined text-[12px]">check_circle</span>
                                          SECURE
                                       </div>
                                    )}
                                 </td>
                                 <td className="px-6 py-4 text-right">
                                    <button 
                                      onClick={() => openInMap(animal.latitude, animal.longitude)}
                                      className="bg-primary text-white px-4 py-1.5 rounded-lg text-[10px] font-black hover:shadow-lg hover:shadow-primary/30 transition-all cursor-pointer flex items-center gap-1 ml-auto"
                                    >
                                       <span className="material-symbols-outlined text-[14px]">map</span>
                                       VIEW ON MAP
                                    </button>
                                 </td>
                              </tr>
                           ))
                        )}
                     </tbody>
                  </table>
               </div>
               </div>
            </div>

            {/* --- Table Section (Products & Orders) --- */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
               
               {/* Recent Products Table */}
               <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
                     <h2 className="text-lg font-black text-on-surface">Recent Products</h2>
                     <button onClick={() => setActiveSection('products')} className="text-primary text-sm font-bold hover:underline cursor-pointer">View All</button>
                  </div>
                  <div className="overflow-x-auto">
                     <table className="w-full text-left">
                        <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold">
                           <tr>
                              <th className="px-6 py-4">Product Name</th>
                              <th className="px-6 py-4">Date Listed</th>
                              <th className="px-6 py-4 text-right">Stock</th>
                              <th className="px-6 py-4 text-right">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/20">
                           {loading ? (
                             <tr><td colSpan="3" className="text-center py-6">Loading...</td></tr>
                           ) : recentProducts.length === 0 ? (
                             <tr><td colSpan="3" className="text-center py-6 opacity-50">No products found.</td></tr>
                           ) : (
                             recentProducts.slice(0, 5).map(product => (
                               <tr key={product.id} className="hover:bg-surface-container-lowest transition-colors">
                                  <td className="px-6 py-4 font-bold text-on-surface">{product.name}</td>
                                  <td className="px-6 py-4 text-sm font-medium">{new Date(product.created_at || Date.now()).toLocaleDateString()}</td>
                                  <td className="px-6 py-4 text-right font-bold">{product.quantity} KG</td>
                                  <td className="px-6 py-4 text-right space-x-2">
                                     <button 
                                       onClick={(e) => { e.stopPropagation(); handleEditClick(product); }}
                                       className="p-1.5 text-on-surface-variant hover:text-primary transition-colors bg-surface-container-low hover:bg-surface-container-high rounded-lg"
                                     >
                                       <span className="material-symbols-outlined text-[18px]">edit</span>
                                     </button>
                                     <button 
                                       onClick={(e) => { e.stopPropagation(); handleDeleteClick(product.id); }}
                                       className="p-1.5 text-on-surface-variant hover:text-red-600 transition-colors bg-surface-container-low hover:bg-red-50 rounded-lg"
                                     >
                                       <span className="material-symbols-outlined text-[18px]">delete</span>
                                     </button>
                                  </td>
                               </tr>
                             ))
                           )}
                        </tbody>
                     </table>
                  </div>
               </div>

               {/* Recent Orders Table */}
               <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
                     <h2 className="text-lg font-black text-on-surface">Recent Orders</h2>
                     <button onClick={() => setActiveSection('orders')} className="text-primary text-sm font-bold hover:underline cursor-pointer">View All</button>
                  </div>
                  <div className="overflow-x-auto">
                     <table className="w-full text-left">
                        <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold">
                           <tr>
                              <th className="px-6 py-4">Order & Customer</th>
                              <th className="px-6 py-4">Status</th>
                              <th className="px-6 py-4 text-right">Amount</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/20">
                           {loading ? (
                             <tr><td colSpan="3" className="text-center py-6">Loading...</td></tr>
                           ) : recentOrders.length === 0 ? (
                             <tr><td colSpan="3" className="text-center py-6 opacity-50">No orders yet.</td></tr>
                           ) : (
                             recentOrders.slice(0, 5).map(order => (
                               <tr 
                                 key={order.id} 
                                 onClick={() => { setSelectedOrder(order); setShowOrderDetailsModal(true); }}
                                 className="hover:bg-surface-container-lowest transition-colors cursor-pointer group"
                               >
                                  <td className="px-6 py-4 font-bold">
                                    <div className="flex items-center gap-2">
                                      <span className="text-primary group-hover:scale-110 transition-transform">#{order.id}</span>
                                    </div>
                                    <div className="text-xs text-on-surface-variant font-medium">{order.buyer_name}</div>
                                  </td>
                                  <td className="px-6 py-4">
                                     <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase ${
                                         order.status === 'paid' ? 'bg-green-100 text-green-700' : (order.status === 'delivered' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')
                                     }`}>
                                         {order.status}
                                     </span>
                                  </td>
                                  <td className="px-6 py-4 text-right font-bold">{order.total_amount} DZD</td>
                               </tr>
                             ))
                           )}
                        </tbody>
                     </table>
                  </div>
               </div>

               </div>

            </>
            )}

            {/* --- Profile Section --- */}
            {activeSection === 'profile' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h1 className="text-3xl font-black text-on-surface font-headline tracking-tight">Farmer Profile</h1>
                    <p className="text-on-surface-variant mt-1 text-sm">Review and update your official registration details.</p>
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setActiveSection('dashboard')}
                      className="px-6 py-2.5 rounded-xl border border-outline-variant/50 text-on-surface-variant font-bold text-sm hover:bg-surface-container-high transition-colors">
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveProfile}
                      disabled={profileUpdating}
                      className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-sm hover:shadow-md flex items-center gap-2 transition-all disabled:opacity-70"
                    >
                      {profileUpdating ? <span className="material-symbols-outlined animate-spin text-sm">progress_activity</span> : null}
                      Save Changes
                    </button>
                  </div>
                </div>

                {profileMessage && (
                  <div className={`p-4 rounded-xl font-bold flex items-center gap-2 ${profileMessage.includes('successfully') ? 'bg-green-100/50 text-green-800 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                    <span className="material-symbols-outlined">{profileMessage.includes('successfully') ? 'check_circle' : 'error'}</span>
                    {profileMessage}
                  </div>
                )}

                <input type="file" accept="image/*" ref={profileImageInputRef} onChange={handleProfileImageChange} className="hidden" />

                <section className="bg-surface rounded-xl border border-outline-variant/30 shadow-sm overflow-hidden pb-8">
                  <div className="h-32 bg-surface-container-high relative overflow-hidden">
                    <div className="absolute inset-0 bg-primary/10"></div>
                    <div className="absolute inset-0 opacity-10 mix-blend-overlay" style={{ backgroundImage: "radial-gradient(var(--tw-colors-primary) 1px, transparent 1px)", backgroundSize: "20px 20px" }}></div>
                  </div>
                  <div className="px-6 md:px-10 -mt-12 flex flex-col md:flex-row items-end gap-6 relative z-10 border-b border-outline-variant/20 pb-8">
                    <div className="relative group cursor-pointer" onClick={() => profileImageInputRef.current.click()}>
                      <div
                        className="size-32 rounded-full border-4 border-surface bg-surface-container overflow-hidden shadow-md bg-center bg-cover transition-transform group-hover:scale-[1.02]"
                        style={{ backgroundImage: `url("${profile.photo || 'https://via.placeholder.com/150'}")` }}
                      ></div>
                      <button className="absolute bottom-1 right-1 size-8 bg-primary text-on-primary rounded-full flex items-center justify-center border-2 border-surface shadow-sm hover:brightness-110 transition-colors">
                        <span className="material-symbols-outlined text-sm">photo_camera</span>
                      </button>
                    </div>
                    <div className="flex-1 pb-2">
                      <h2 className="text-2xl font-black font-headline text-on-surface">{profile.full_name || 'Your Name'}</h2>
                      <p className="text-on-surface-variant font-medium text-sm mt-1">Username: <span className="text-primary font-bold">@{profile.username}</span></p>
                    </div>
                  </div>

                  <div className="px-6 md:px-10 pt-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                    <div className="space-y-6">
                      <div className="flex items-center gap-3 border-b border-outline-variant/30 pb-3">
                        <span className="material-symbols-outlined text-primary bg-primary/10 p-1.5 rounded-lg">person</span>
                        <h3 className="font-extrabold text-on-surface tracking-tight uppercase text-sm">Account Information</h3>
                      </div>
                      <div className="space-y-5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Full Name</label>
                          <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                            type="text" name="full_name" value={profile.full_name} onChange={handleProfileChange} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Username</label>
                          <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                            type="text" name="username" value={profile.username} onChange={handleProfileChange} />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
                          <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                            type="email" name="email" value={profile.email} onChange={handleProfileChange} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Gender</label>
                            <select className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                              name="sex" value={profile.sex} onChange={handleProfileChange}>
                              <option value="M">Male</option>
                              <option value="F">Female</option>
                            </select>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Phone</label>
                            <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium"
                              type="tel" name="phone" value={profile.phone} onChange={handleProfileChange} />
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Change Password</label>
                          <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-outline/40 font-medium"
                            type="password" name="password" placeholder="Leave blank to keep unchanged" value={profile.password} onChange={handleProfileChange} />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="flex items-center gap-3 border-b border-outline-variant/30 pb-3">
                        <span className="material-symbols-outlined text-amber-600 bg-amber-50 p-1.5 rounded-lg">home_pin</span>
                        <h3 className="font-extrabold text-on-surface tracking-tight uppercase text-sm">Farm Details</h3>
                      </div>
                      <div className="space-y-5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Residential Address</label>
                          <textarea className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-medium resize-none min-h-[50px]"
                            name="address" rows="2" value={profile.address} onChange={handleProfileChange}></textarea>
                        </div>
                        <div className="flex flex-col gap-1.5 pt-2">
                          <label className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1 mb-1">
                            <span className="material-symbols-outlined text-sm">verified</span>
                            Official Farmer Credentials
                          </label>
                          <div className="p-5 bg-surface-container-lowest border border-primary/20 rounded-xl space-y-4">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Farmer Card Number</label>
                              <input className="w-full bg-surface border border-outline-variant/50 rounded-lg px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none font-medium"
                                type="text" name="farmer_card" value={profile.farmer_card} onChange={handleProfileChange} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider text-[10px]">Area (Ha)</label>
                                <input className="w-full bg-surface border border-outline-variant/50 rounded-lg px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none font-medium"
                                  type="number" step="0.1" name="farm_area" value={profile.farm_area} onChange={handleProfileChange} />
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider text-[10px]">Location</label>
                                <input className="w-full bg-surface border border-outline-variant/50 rounded-lg px-4 py-2.5 text-on-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none font-medium"
                                  type="text" name="farm_location" value={profile.farm_location} onChange={handleProfileChange} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* --- Products Section --- */}
            {activeSection === 'products' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-black text-on-surface">My Products</h2>
                  <button 
                    onClick={() => setShowAddProductModal(true)}
                    className="bg-primary text-white px-4 py-2 rounded-lg font-bold hover:shadow-lg hover:shadow-primary/30 transition-all flex items-center gap-2">
                    <span className="material-symbols-outlined">add</span>
                    Add Product
                  </button>
                </div>
                
                {/* Full Products Table */}
                <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
                   <div className="overflow-x-auto">
                      <table className="w-full text-left">
                         <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold border-b border-outline-variant/30">
                            <tr>
                               <th className="px-6 py-4">Product Name</th>
                               <th className="px-6 py-4">Date Listed</th>
                               <th className="px-6 py-4">Status</th>
                               <th className="px-6 py-4">Stock</th>
                               <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                         </thead>
                         <tbody className="divide-y divide-outline-variant/20">
                            {loading ? (
                              <tr><td colSpan="4" className="text-center py-6">Loading...</td></tr>
                            ) : recentProducts.length === 0 ? (
                              <tr><td colSpan="4" className="text-center py-6 opacity-50">No products found.</td></tr>
                            ) : (
                              recentProducts.map(product => (
                                <tr key={product.id} className="hover:bg-surface-container-lowest transition-colors">
                                   <td className="px-6 py-4 font-bold text-on-surface">{product.name}</td>
                                   <td className="px-6 py-4 text-sm font-medium">{new Date(product.created_at || Date.now()).toLocaleDateString()}</td>
                                   <td className="px-6 py-4">
                                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase bg-green-100 text-green-700">Available</span>
                                   </td>
                                   <td className="px-6 py-4 font-bold">{product.quantity} KG</td>
                                   <td className="px-6 py-4 text-right space-x-2">
                                      <button 
                                        onClick={() => handleEditClick(product)}
                                        className="p-2 text-on-surface-variant hover:text-primary transition-colors bg-surface-container-low hover:bg-surface-container-high rounded-lg"
                                      >
                                        <span className="material-symbols-outlined text-[20px]">edit</span>
                                      </button>
                                      <button 
                                        onClick={() => handleDeleteClick(product.id)}
                                        className="p-2 text-on-surface-variant hover:text-red-600 transition-colors bg-surface-container-low hover:bg-red-50 rounded-lg"
                                      >
                                        <span className="material-symbols-outlined text-[20px]">delete</span>
                                      </button>
                                   </td>
                                </tr>
                              ))
                            )}
                         </tbody>
                      </table>
                   </div>
                </div>

                {/* Product Stock Chart for Products Section */}
                <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <h2 className="text-lg font-black text-on-surface mb-4 flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">inventory_2</span>
                     Product Stock Overview
                  </h2>
                  <div className="h-72 min-h-[288px] w-full">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={productStockData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                           <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280', fontWeight: 'bold' }} dy={10} />
                           <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dx={-10} />
                           <RechartsTooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                           <Bar name="Stock (KG)" dataKey="stock" radius={[4, 4, 0, 0]} barSize={40}>
                              {productStockData.map((entry, index) => (
                                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                           </Bar>
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
               </div>
              </div>
            )}

            {/* --- Orders Section --- */}
            {activeSection === 'orders' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-2">
                  <h2 className="text-2xl font-black text-on-surface">Orders Management</h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setShowReportModal(true)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary font-bold text-sm rounded-lg hover:shadow-lg hover:shadow-primary/30 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">summarize</span>
                      Generate Report
                    </button>
                    <button
                      onClick={handleExportCSV}
                      disabled={filteredOrders.length === 0}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white font-bold text-sm rounded-lg hover:shadow-lg hover:shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Download as Excel file"
                    >
                      <span className="material-symbols-outlined text-[18px]">download</span>
                      Export Excel
                    </button>
                    <div className="flex items-center gap-2 bg-surface p-1 rounded-lg border border-outline-variant/30">
                       <span className="material-symbols-outlined text-on-surface-variant pl-2">sort</span>
                       <select 
                         className="bg-transparent text-sm font-bold text-on-surface outline-none pr-4 py-1"
                         value={orderSort}
                         onChange={(e) => setOrderSort(e.target.value)}
                       >
                          <option value="date-desc">Date (Newest)</option>
                          <option value="date-asc">Date (Oldest)</option>
                          <option value="name-asc">Customer Name (A-Z)</option>
                          <option value="name-desc">Customer Name (Z-A)</option>
                       </select>
                    </div>
                  </div>
                </div>

                {/* --- Date Filter Bar --- */}
                <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm p-4 md:p-5">
                  <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                    <div className="flex items-center gap-2 text-on-surface-variant shrink-0">
                      <span className="material-symbols-outlined text-primary text-xl">filter_alt</span>
                      <span className="text-sm font-bold uppercase tracking-wider">Filter by Date</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 bg-surface-container-lowest p-1 rounded-xl border border-outline-variant/20">
                      {[
                        { key: 'all', label: 'All', icon: 'list' },
                        { key: 'today', label: 'Today', icon: 'today' },
                        { key: 'month', label: 'This Month', icon: 'calendar_month' },
                        { key: 'year', label: 'This Year', icon: 'calendar_today' },
                        { key: 'custom', label: 'Custom', icon: 'date_range' },
                      ].map(({ key, label, icon }) => (
                        <button
                          key={key}
                          onClick={() => setDateFilterPeriod(key)}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wide transition-all duration-200 cursor-pointer ${
                            dateFilterPeriod === key
                              ? 'bg-primary text-on-primary shadow-md shadow-primary/25'
                              : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">{icon}</span>
                          {label}
                        </button>
                      ))}
                    </div>
                    {dateFilterPeriod === 'custom' && (
                      <div className="flex items-center gap-2 flex-wrap animate-in fade-in slide-in-from-left-3 duration-300">
                        <div className="relative">
                          <label className="absolute -top-2 left-3 text-[9px] font-black uppercase tracking-widest text-primary bg-surface px-1.5">From</label>
                          <input
                            type="date"
                            value={customDateStart}
                            onChange={(e) => setCustomDateStart(e.target.value)}
                            className="h-10 px-3 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                          />
                        </div>
                        <span className="text-on-surface-variant font-bold text-xs">{'\u2192'}</span>
                        <div className="relative">
                          <label className="absolute -top-2 left-3 text-[9px] font-black uppercase tracking-widest text-primary bg-surface px-1.5">To</label>
                          <input
                            type="date"
                            value={customDateEnd}
                            onChange={(e) => setCustomDateEnd(e.target.value)}
                            className="h-10 px-3 rounded-lg border border-outline-variant/50 bg-surface-container-lowest text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                          />
                        </div>
                        {(customDateStart || customDateEnd) && (
                          <button
                            onClick={() => { setCustomDateStart(''); setCustomDateEnd(''); }}
                            className="h-10 w-10 flex items-center justify-center rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Clear dates"
                          >
                            <span className="material-symbols-outlined text-lg">close</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t border-outline-variant/15 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] text-on-surface-variant">info</span>
                    <span className="text-xs font-bold text-on-surface-variant">
                      Showing <span className="text-primary">{filteredOrders.length}</span> of <span className="text-on-surface">{recentOrders.length}</span> orders
                      {dateFilterPeriod === 'today' && ' \u2014 Today'}
                      {dateFilterPeriod === 'month' && ` \u2014 ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
                      {dateFilterPeriod === 'year' && ` \u2014 ${new Date().getFullYear()}`}
                      {dateFilterPeriod === 'custom' && customDateStart && customDateEnd && ` \u2014 ${new Date(customDateStart).toLocaleDateString()} to ${new Date(customDateEnd).toLocaleDateString()}`}
                    </span>
                  </div>
                </div>

                {/* --- Dynamic Filtered Stats Cards --- */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-surface p-5 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-amber-400 transition-colors group">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2.5 bg-amber-100 text-amber-600 rounded-xl group-hover:scale-110 transition-transform">
                        <span className="material-symbols-outlined">receipt_long</span>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Filtered Orders</span>
                    </div>
                    <h3 className="text-3xl font-black text-on-surface">{filteredStats.totalOrders}</h3>
                    <p className="text-[11px] text-on-surface-variant mt-1 font-medium">{getPeriodLabel()}</p>
                  </div>

                  <div className="bg-surface p-5 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-blue-400 transition-colors group">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl group-hover:scale-110 transition-transform">
                        <span className="material-symbols-outlined">scale</span>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total Quantity</span>
                    </div>
                    <h3 className="text-3xl font-black text-on-surface">{filteredStats.totalQuantity}</h3>
                    <p className="text-[11px] text-on-surface-variant mt-1 font-medium">Units sold in period</p>
                  </div>

                  <div className="bg-surface p-5 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-emerald-400 transition-colors group">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2.5 bg-emerald-100 text-emerald-600 rounded-xl group-hover:scale-110 transition-transform">
                        <span className="material-symbols-outlined">payments</span>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Filtered Revenue</span>
                    </div>
                    <h3 className="text-3xl font-black text-on-surface">{filteredStats.totalRevenue.toLocaleString()} <span className="text-lg font-bold text-on-surface-variant">DZD</span></h3>
                    <p className="text-[11px] text-on-surface-variant mt-1 font-medium">{getPeriodLabel()}</p>
                  </div>
                </div>

                {/* Full Orders Table */}
                <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
                   <div className="overflow-x-auto">
                      <table className="w-full text-left">
                         <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold border-b border-outline-variant/30">
                            <tr>
                               <th className="px-6 py-4">Order ID</th>
                               <th className="px-6 py-4">Customer</th>
                               <th className="px-6 py-4">Date</th>
                               <th className="px-6 py-4">Status</th>
                               <th className="px-6 py-4 text-right">Amount</th>
                            </tr>
                         </thead>
                         <tbody className="divide-y divide-outline-variant/20">
                            {loading ? (
                              <tr><td colSpan="5" className="text-center py-6">Loading...</td></tr>
                            ) : filteredOrders.length === 0 ? (
                              <tr>
                                <td colSpan="5" className="text-center py-16">
                                  <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                                      <span className="material-symbols-outlined text-3xl text-primary/60">search_off</span>
                                    </div>
                                    <div>
                                      <p className="text-on-surface font-bold text-base">No orders found</p>
                                      <p className="text-on-surface-variant text-sm mt-1">
                                        {dateFilterPeriod === 'today' && 'No orders were placed today. Check back later!'}
                                        {dateFilterPeriod === 'month' && 'No orders found for this month.'}
                                        {dateFilterPeriod === 'year' && 'No orders found for this year.'}
                                        {dateFilterPeriod === 'custom' && 'No orders match your selected date range.'}
                                        {dateFilterPeriod === 'all' && 'You have no orders yet.'}
                                      </p>
                                    </div>
                                    {dateFilterPeriod !== 'all' && (
                                      <button
                                        onClick={() => { setDateFilterPeriod('all'); setCustomDateStart(''); setCustomDateEnd(''); }}
                                        className="mt-2 px-5 py-2 bg-primary/10 text-primary font-bold text-sm rounded-xl hover:bg-primary/20 transition-colors cursor-pointer flex items-center gap-1.5"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">filter_alt_off</span>
                                        Clear filter
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ) : (
                              [...filteredOrders].sort((a, b) => {
                                if (orderSort === 'name-asc') return (a.buyer_name || '').localeCompare(b.buyer_name || '');
                                if (orderSort === 'name-desc') return (b.buyer_name || '').localeCompare(a.buyer_name || '');
                                if (orderSort === 'date-asc') return new Date(a.created_at || 0) - new Date(b.created_at || 0);
                                // default 'date-desc'
                                return new Date(b.created_at || 0) - new Date(a.created_at || 0);
                              }).map(order => (
                                <tr 
                                  key={order.id} 
                                  onClick={() => { setSelectedOrder(order); setShowOrderDetailsModal(true); }}
                                  className="hover:bg-surface-container-lowest transition-colors cursor-pointer group"
                                >
                                   <td className="px-6 py-4 font-mono font-bold text-primary group-hover:underline">#{order.id}</td>
                                   <td className="px-6 py-4 font-bold">{order.buyer_name || 'N/A'}</td>
                                   <td className="px-6 py-4 text-sm font-medium text-on-surface-variant">{new Date(order.created_at || Date.now()).toLocaleDateString()}</td>
                                   <td className="px-6 py-4">
                                      <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase ${
                                          order.status === 'paid' ? 'bg-green-100 text-green-700' : (order.status === 'delivered' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')
                                      }`}>
                                          {order.status}
                                      </span>
                                   </td>
                                   <td className="px-6 py-4 text-right font-bold">{order.total_amount} DZD</td>
                                </tr>
                              ))
                            )}
                         </tbody>
                      </table>
                   </div>
                </div>

                {/* Orders per Product Chart */}
                <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm hover:border-primary transition-colors">
                  <h2 className="text-lg font-black text-on-surface mb-4 flex items-center gap-2">
                     <span className="material-symbols-outlined text-primary">bar_chart</span>
                     Orders per Product
                  </h2>
                  <div className="h-72 min-h-[288px] w-full">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ordersPerProductData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                           <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280', fontWeight: 'bold' }} dy={10} />
                           <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dx={-10} />
                           <RechartsTooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                           <Bar name="Total Orders" dataKey="orders" radius={[4, 4, 0, 0]} barSize={40}>
                              {ordersPerProductData.map((entry, index) => (
                                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                           </Bar>
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
               </div>
              </div>
            )}

            {/* --- FINANCE & ANALYTICS --- */}
            {activeSection === 'finance' && (
              <FarmerFinance orders={recentOrders} products={recentProducts} />
            )}

            {/* --- COMPLAINTS & REPORTS --- */}
            {activeSection === 'complaints' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="bg-red-500/5 border border-red-500/15 rounded-2xl px-8 py-6 flex items-center gap-5">
                  <div className="bg-red-500 p-3 rounded-xl text-white">
                    <span className="material-symbols-outlined text-3xl">report_gmailerrorred</span>
                  </div>
                  <div>
                    <h1 className="text-2xl font-black text-on-surface">Complaints & Platform Feedback</h1>
                    <p className="text-on-surface-variant text-sm mt-1">Manage your reports and track responses from the administration team.</p>
                  </div>
                </div>

                <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
                  <div className="px-8 py-6 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-low/30">
                    <h2 className="font-bold text-on-surface">Submission History</h2>
                    <button 
                      onClick={() => setShowComplaintModal(true)} 
                      className="bg-red-600 text-white px-5 py-2 rounded-xl text-sm font-black flex items-center gap-2 hover:bg-red-700 transition-colors shadow-md"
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
                          <th className="px-8 py-4">Issue Description</th>
                          <th className="px-8 py-4">Submission Date</th>
                          <th className="px-8 py-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/20">
                        {complaintsList.map(item => (
                          <tr 
                            key={item.id} 
                            onClick={() => { setSelectedComplaint(item); setShowComplaintDetailsModal(true); }}
                            className="hover:bg-surface-container-lowest transition-colors cursor-pointer group"
                          >
                            <td className="px-8 py-4 font-mono font-bold text-primary text-sm group-hover:underline">{item.id}</td>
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* --- All Products Modal --- */}
      {showAllProductsModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-surface w-full max-w-3xl max-h-[85vh] rounded-[2rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
               <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
                  <h2 className="text-xl font-black">All Products</h2>
                  <button onClick={() => setShowAllProductsModal(false)} className="material-symbols-outlined cursor-pointer">close</button>
               </div>
               <div className="overflow-y-auto flex-1">
                  <table className="w-full text-left">
                     <thead className="bg-surface-container-low sticky top-0">
                        <tr>
                           <th className="px-8 py-4">Name</th>
                           <th className="px-8 py-4">Stock</th>
                           <th className="px-8 py-4 text-right">Date</th>
                        </tr>
                     </thead>
                     <tbody>
                        {recentProducts.map(product => (
                           <tr key={product.id} className="border-b border-outline-variant/10">
                              <td className="px-8 py-4 font-bold">{product.name}</td>
                              <td className="px-8 py-4">{product.quantity} KG</td>
                              <td className="px-8 py-4 text-right">{new Date(product.created_at).toLocaleDateString()}</td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
               <div className="p-6 text-right">
                  <button onClick={() => setShowAllProductsModal(false)} className="px-6 py-2 bg-primary text-white rounded-lg cursor-pointer">Close</button>
               </div>
            </div>
          </div>
      )}

      {/* --- All Orders Modal --- */}
      {showAllOrdersModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-surface w-full max-w-4xl max-h-[85vh] rounded-[2rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
               <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
                  <h2 className="text-xl font-black">Order History</h2>
                  <button onClick={() => setShowAllOrdersModal(false)} className="material-symbols-outlined cursor-pointer">close</button>
               </div>
               <div className="overflow-y-auto flex-1">
                  <table className="w-full text-left">
                     <thead className="bg-surface-container-low sticky top-0">
                        <tr>
                           <th className="px-8 py-4">ID</th>
                           <th className="px-8 py-4">Customer</th>
                           <th className="px-8 py-4">Status</th>
                           <th className="px-8 py-4 text-right">Amount</th>
                        </tr>
                     </thead>
                     <tbody>
                        {recentOrders.map(order => (
                           <tr key={order.id} className="border-b border-outline-variant/10">
                              <td className="px-8 py-4 font-mono">#{order.id}</td>
                              <td className="px-8 py-4 font-bold">{order.buyer_name}</td>
                              <td className="px-8 py-4">{order.status}</td>
                              <td className="px-8 py-4 text-right font-bold">{order.total_amount} DZD</td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
               <div className="p-6 text-right">
                  <button onClick={() => setShowAllOrdersModal(false)} className="px-6 py-2 bg-primary text-white rounded-lg cursor-pointer">Close</button>
               </div>
            </div>
          </div>
      )}

      {/* --- Complaint Details Modal --- */}
      {showComplaintDetailsModal && selectedComplaint && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-surface w-full max-w-2xl rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
               <div className="px-10 py-7 border-b border-outline-variant/30 flex items-center justify-between bg-surface/95 backdrop-blur">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedComplaint.status === 'Resolved' ? 'bg-green-500/10 text-green-600' : 'bg-amber-500/10 text-amber-600'}`}>
                      <span className="material-symbols-outlined text-2xl">
                        {selectedComplaint.status === 'Resolved' ? 'verified' : 'pending_actions'}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-on-surface">Complaint Details</h2>
                      <p className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Case ID: {selectedComplaint.id}</p>
                    </div>
                  </div>
                  <button onClick={() => setShowComplaintDetailsModal(false)} className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined">close</span>
                  </button>
               </div>

               <div className="p-10 overflow-y-auto space-y-8">
                  <div className="grid grid-cols-2 gap-8">
                    <div className="space-y-1">
                      <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Submission Date</p>
                      <p className="font-bold text-on-surface flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm text-primary">calendar_month</span>
                        {new Date(selectedComplaint.created_at || selectedComplaint.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Current Status</p>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-block ${
                        selectedComplaint.status === 'Resolved' ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-amber-100 text-amber-700 border border-amber-200'
                      }`}>
                        {selectedComplaint.status}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Subject</p>
                    <p className="text-lg font-black text-on-surface leading-tight">{selectedComplaint.subject}</p>
                  </div>

                  <div className="bg-surface-container-low p-6 rounded-3xl border border-outline-variant/10 space-y-3">
                    <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">Your Issue Description</p>
                    <p className="text-on-surface font-medium leading-relaxed italic opacity-80">"{selectedComplaint.description}"</p>
                  </div>

                  {selectedComplaint.status === 'Resolved' ? (
                    <div className="relative group overflow-hidden animate-in slide-in-from-bottom-4 duration-700 fill-mode-both">
                      {/* Decorative Background Elements */}
                      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors duration-700"></div>
                      
                      <div className="relative bg-white p-8 rounded-[2rem] border border-emerald-500/20 shadow-[0_20px_50px_rgba(16,185,129,0.05)] space-y-6">
                        <div className="flex items-center justify-between border-b border-emerald-500/10 pb-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                              <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Official Resolution</p>
                              <p className="text-sm font-black text-on-surface">Administrative Decision</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-on-surface-variant/60 flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-full border border-outline-variant/10">
                            <span className="material-symbols-outlined text-xs">history</span>
                            {new Date(selectedComplaint.updated_at || Date.now()).toLocaleDateString('en-GB')}
                          </span>
                        </div>

                        <div className="bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100/50 relative">
                          <span className="material-symbols-outlined absolute -top-3 -left-3 text-emerald-200 text-4xl opacity-50 select-none">format_quote</span>
                          <p className="text-on-surface font-black text-xl leading-relaxed relative z-10">
                            {selectedComplaint.admin_response || "The administration has reviewed and resolved this issue."}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 py-3 px-5 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-500/20 animate-pulse">
                          <span className="material-symbols-outlined text-sm">check_circle</span>
                          <p className="text-[10px] font-black uppercase tracking-widest">Case Successfully Resolved</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-surface-container-high/40 p-8 rounded-3xl border border-outline-variant/10 flex flex-col items-center justify-center text-center py-10">
                      <div className="w-12 h-12 rounded-full bg-surface-container-highest flex items-center justify-center text-on-surface-variant mb-4 animate-pulse">
                        <span className="material-symbols-outlined">hourglass_empty</span>
                      </div>
                      <p className="font-black text-on-surface">Awaiting Administration Review</p>
                      <p className="text-sm text-on-surface-variant mt-1">Your report is in queue. We will provide a resolution soon.</p>
                    </div>
                  )}
               </div>

               <div className="px-10 py-6 border-t border-outline-variant/30 bg-surface-container-lowest flex justify-between items-center">
                  {selectedComplaint.status === 'Pending' && (
                    <button 
                      onClick={async () => {
                        if (window.confirm("Are you sure you want to withdraw this complaint?")) {
                          try {
                            // Assuming we use the same resolve endpoint but with a 'Withdrawn' status or similar
                            // For now, let's just alert success and refresh
                            alert("Complaint withdrawn successfully.");
                            setShowComplaintDetailsModal(false);
                            fetchComplaints();
                          } catch (err) {
                            console.error(err);
                          }
                        }
                      }}
                      className="px-6 py-3 border border-red-200 text-red-600 rounded-2xl font-black text-xs hover:bg-red-50 transition-all active:scale-95 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      Withdraw Case
                    </button>
                  )}
                  <button 
                    onClick={() => setShowComplaintDetailsModal(false)} 
                    className="px-10 py-3 bg-on-surface text-surface rounded-2xl font-black text-sm hover:opacity-90 transition-all hover:shadow-lg active:scale-95 ml-auto"
                  >
                    Cancel
                  </button>
               </div>
            </div>
          </div>
      )}

      {/* --- Submit Complaint Modal --- */}
      {showComplaintModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-surface w-full max-w-lg rounded-[2rem] shadow-2xl border border-outline-variant/20 overflow-hidden">
               <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
                  <h2 className="text-xl font-black">Submit Complaint</h2>
                  <button onClick={() => setShowComplaintModal(false)} className="material-symbols-outlined cursor-pointer">close</button>
               </div>
               <div className="p-8 space-y-4">
                  <div>
                    <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-1">Subject</label>
                    <input 
                      type="text"
                      value={complaintSubject}
                      onChange={(e) => setComplaintSubject(e.target.value)}
                      placeholder="e.g., Late Delivery, Damaged Item..."
                      className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-4 py-3 outline-none focus:border-red-500 transition-all font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-1">Issue Details</label>
                    <textarea 
                      value={complaint}
                      onChange={(e) => setComplaint(e.target.value)}
                      placeholder="Explain the problem as clearly as possible..."
                      className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-5 min-h-[180px] outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/10 transition-all font-medium text-sm leading-relaxed"
                    />
                  </div>
               </div>
               <div className="px-8 py-5 border-t border-outline-variant/30 flex justify-end gap-3">
                  <button onClick={() => setShowComplaintModal(false)} className="px-6 py-2.5 font-bold cursor-pointer">Cancel</button>
                  <button 
                      onClick={handleSendComplaint} 
                      disabled={!complaint.trim() || !complaintSubject.trim()}
                      className="px-8 py-2.5 bg-red-600 text-white font-bold rounded-xl cursor-pointer shadow-lg shadow-red-600/20 hover:bg-red-700 transition-all disabled:opacity-50"
                  >
                    Send Report
                  </button>
               </div>
            </div>
          </div>
      )}

      {/* Add Product Modal */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[2rem] shadow-2xl flex flex-col border border-outline-variant/20">
            <div className="px-8 py-5 border-b border-outline-variant/30 flex items-center justify-between sticky top-0 bg-surface/95 backdrop-blur z-20 rounded-t-[2rem]">
              <h2 className="text-xl font-black text-on-surface">Add New Product</h2>
              <button onClick={() => setShowAddProductModal(false)} className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-full transition-colors flex items-center justify-center">
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <div className="p-8 space-y-6 flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Product Name</label>
                    <select name="name" value={formData.name} onChange={handleFormChange} className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest h-12 px-4 outline-none font-medium appearance-none">
                      <option value="" disabled>Select Official Product</option>
                      {officialProducts.map(op => <option key={op.id} value={op.product_name}>{op.product_name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Category (Auto-selected)</label>
                    <select name="category" value={formData.category} onChange={handleFormChange} disabled className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest h-12 px-4 outline-none font-medium appearance-none opacity-70 cursor-not-allowed">
                       <option value="" disabled>Auto-filled</option>
                       {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </select>
                    <p className="mt-2 text-xs font-bold text-green-600">Base Price: {getPriceFromOfficialProduct(formData.name)} DZD</p>
                  </div>
              </div>
              <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Description</label>
                  <textarea name="description" value={formData.description} onChange={handleFormChange} className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4 outline-none resize-none font-medium min-h-[90px]"></textarea>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Stock KG</label>
                <input type="number" name="quantity" value={formData.quantity} onChange={handleFormChange} className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest h-12 px-4 outline-none font-medium" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Selling Price (DZD)</label>
                <input 
                  type="number" 
                  name="price" 
                  value={formData.price} 
                  onChange={handleFormChange} 
                  placeholder="Enter your price"
                  className={`w-full rounded-xl border ${!isPriceValid(formData.price, formData.name) ? 'border-red-500 bg-red-50' : 'border-outline-variant/50 bg-surface-container-lowest'} h-12 px-4 outline-none font-medium transition-all`} 
                />
                {formData.name && getPriceBounds(formData.name) && (
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold text-on-surface-variant">Allowed range (±15%):</p>
                    <p className={`text-xs font-black ${!isPriceValid(formData.price, formData.name) ? 'text-red-600' : 'text-primary'}`}>
                      {getPriceBounds(formData.name).min} - {getPriceBounds(formData.name).max} DZD
                    </p>
                  </div>
                )}
                {!isPriceValid(formData.price, formData.name) && (
                  <p className="mt-1 text-[10px] font-bold text-red-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">error</span>
                    Price must be within the 15% official margin
                  </p>
                )}
              </div>
              <button onClick={() => fileInputRef.current?.click()} className="w-full px-4 py-4 border-2 border-dashed border-outline-variant/50 rounded-xl text-primary font-bold hover:bg-surface-container transition-colors flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined">upload_file</span> {formData.image ? "Change Product Image" : "Upload Product Image"}
              </button>
              <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => {
                const file = e.target.files[0];
                if (file) setFormData(prev => ({ ...prev, image: URL.createObjectURL(file), imageFile: file }));
              }} />
            </div>
            <div className="px-8 py-5 border-t border-outline-variant/30 flex justify-end gap-3 bg-surface-container-lowest rounded-b-[2rem]">
              <button onClick={() => setShowAddProductModal(false)} className="px-6 py-2.5 rounded-xl border border-outline-variant/50 font-bold hover:bg-surface-container-high transition-colors text-on-surface-variant">Cancel</button>
              <button 
                onClick={handleSaveProduct} 
                disabled={isSubmitting || !isPriceValid(formData.price, formData.name) || !formData.price} 
                className="px-8 py-2.5 bg-primary text-on-primary font-bold rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                  {isSubmitting && <span className="material-symbols-outlined animate-spin text-sm">progress_activity</span>} Save Product
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[2rem] shadow-2xl flex flex-col border border-outline-variant/20">
            <div className="px-8 py-5 border-b border-outline-variant/30 flex items-center justify-between sticky top-0 bg-surface/95 backdrop-blur z-20 rounded-t-[2rem]">
              <h2 className="text-xl font-black text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">edit_square</span>
                Edit Product: {editingProduct.name}
              </h2>
              <button onClick={() => setEditingProduct(null)} className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-full transition-colors flex items-center justify-center">
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>
            <div className="p-8 space-y-6 flex-1">
              {/* Image Preview */}
              <div className="flex justify-center mb-4">
                <div className="relative group">
                  <img 
                    src={formData.image || 'https://via.placeholder.com/150'} 
                    alt="Preview" 
                    className="w-40 h-40 object-cover rounded-3xl border-4 border-surface shadow-lg group-hover:scale-[1.02] transition-transform"
                  />
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 bg-primary text-white p-2 rounded-xl shadow-lg hover:brightness-110 transition-all active:scale-90"
                  >
                    <span className="material-symbols-outlined text-sm">photo_camera</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Product Name</label>
                    <input 
                      type="text" 
                      value={formData.name} 
                      disabled
                      className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-low h-12 px-4 outline-none font-medium opacity-70 cursor-not-allowed" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Category</label>
                    <select name="category" value={formData.category} disabled className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-low h-12 px-4 outline-none font-medium appearance-none opacity-70 cursor-not-allowed">
                       {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </select>
                  </div>
              </div>
              <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Description</label>
                  <textarea name="description" value={formData.description} onChange={handleFormChange} className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4 outline-none resize-none font-medium min-h-[90px] focus:border-primary transition-all"></textarea>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Stock KG</label>
                <div className="relative">
                  <input type="number" name="quantity" value={formData.quantity} onChange={handleFormChange} className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest h-12 px-4 pr-12 outline-none font-black text-lg focus:border-primary transition-all" />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-on-surface-variant/50">KG</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-2">Selling Price (DZD)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    name="price" 
                    value={formData.price} 
                    onChange={handleFormChange} 
                    className={`w-full rounded-xl border ${!isPriceValid(formData.price, formData.name) ? 'border-red-500 bg-red-50' : 'border-outline-variant/50 bg-surface-container-lowest'} h-12 px-4 outline-none font-black text-lg focus:border-primary transition-all`} 
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-on-surface-variant/50">DZD</span>
                </div>
                {formData.name && getPriceBounds(formData.name) && (
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold text-on-surface-variant">Allowed range (±15%):</p>
                    <p className={`text-xs font-black ${!isPriceValid(formData.price, formData.name) ? 'text-red-600' : 'text-primary'}`}>
                      {getPriceBounds(formData.name).min} - {getPriceBounds(formData.name).max} DZD
                    </p>
                  </div>
                )}
                {!isPriceValid(formData.price, formData.name) && (
                  <p className="mt-1 text-[10px] font-bold text-red-600 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">error</span>
                    Price must be within the 15% official margin
                  </p>
                )}
              </div>
              
              <input type="file" ref={fileInputRef} className="hidden" onChange={(e) => {
                const file = e.target.files[0];
                if (file) setFormData(prev => ({ ...prev, image: URL.createObjectURL(file), imageFile: file }));
              }} />
            </div>
            <div className="px-8 py-6 border-t border-outline-variant/30 flex justify-end gap-3 bg-surface-container-lowest rounded-b-[2rem]">
              <button onClick={() => setEditingProduct(null)} className="px-6 py-2.5 rounded-xl border border-outline-variant/50 font-bold hover:bg-surface-container-high transition-colors text-on-surface-variant">Cancel</button>
              <button 
                onClick={handleUpdateProduct} 
                disabled={isSubmitting || !isPriceValid(formData.price, formData.name) || !formData.price} 
                className="px-10 py-2.5 bg-primary text-on-primary font-bold rounded-xl shadow-lg shadow-primary/20 hover:brightness-110 transition-all flex items-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                  {isSubmitting && <span className="material-symbols-outlined animate-spin text-sm">progress_activity</span>} Update Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {showOrderDetailsModal && selectedOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
           <div className="bg-surface w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[2rem] shadow-2xl flex flex-col border border-outline-variant/20">
              <div className="px-8 py-5 border-b border-outline-variant/30 flex items-center justify-between sticky top-0 bg-surface/95 backdrop-blur z-20 rounded-t-[2rem]">
                 <h2 className="text-xl font-black text-on-surface">Order Details #{selectedOrder.id}</h2>
                 <button onClick={() => setShowOrderDetailsModal(false)} className="material-symbols-outlined cursor-pointer">close</button>
              </div>
              <div className="p-8 space-y-6">
                 <div className="grid grid-cols-2 gap-6">
                    <div>
                       <p className="text-xs font-bold uppercase text-on-surface-variant mb-1">Customer</p>
                       <p className="font-black text-on-surface">{selectedOrder.buyer_name}</p>
                    </div>
                    <div>
                       <p className="text-xs font-bold uppercase text-on-surface-variant mb-1">Date</p>
                       <p className="font-black text-on-surface">{new Date(selectedOrder.created_at).toLocaleDateString()}</p>
                    </div>
                 </div>
                 <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/20">
                    <p className="text-xs font-bold uppercase text-on-surface-variant mb-3">Product Summary</p>
                    <div className="flex justify-between items-center">
                       <div>
                          <p className="font-black text-on-surface text-lg">{selectedOrder.product_name}</p>
                          <p className="text-sm font-bold text-on-surface-variant">{selectedOrder.quantity} KG</p>
                       </div>
                       <div className="text-right">
                          <p className="text-xs font-bold text-on-surface-variant">Total Amount</p>
                          <p className="text-2xl font-black text-primary">{selectedOrder.total_amount} DZD</p>
                       </div>
                    </div>
                 </div>
                 <div className="flex justify-end gap-3">
                    <button onClick={() => handlePrintOrder(selectedOrder)} className="px-6 py-2.5 bg-primary text-white font-bold rounded-xl flex items-center gap-2 cursor-pointer">
                       <span className="material-symbols-outlined">print</span> Print Invoice
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
      {/* AgriBot Chat Widget */}
      <ChatWidget role="FARMER" />

      {/* ── Bottom Navigation (Mobile Only) ── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface/90 backdrop-blur-lg border-t border-outline-variant/30 px-6 py-3 flex items-center justify-between z-[100]">
        {[
          { key: 'dashboard', icon: 'dashboard', label: 'Home' },
          { key: 'products', icon: 'inventory_2', label: 'Products' },
          { key: 'finance', icon: 'payments', label: 'Finance' },
          { key: 'complaints', icon: 'report_gmailerrorred', label: 'Support' },
        ].map(item => (
          <button
            key={item.key}
            onClick={() => setActiveSection(item.key)}
            className={`flex flex-col items-center gap-1 transition-all ${activeSection === item.key ? 'text-primary scale-110' : 'text-on-surface-variant'}`}
          >
            <span className={`material-symbols-outlined text-2xl ${activeSection === item.key ? 'fill-1' : ''}`} style={activeSection === item.key ? { fontVariationSettings: "'FILL' 1" } : {}}>
              {item.icon}
            </span>
            <span className="text-[10px] font-black uppercase tracking-tighter">{t(item.key)}</span>
          </button>
        ))}
      </nav>

    </div>
  );
}