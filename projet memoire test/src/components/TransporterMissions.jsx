import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getTransporterMissions, markOrderAsDelivered } from '../services/api';
import NotificationDropdown from './NotificationDropdown';

export default function TransporterMissions() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mission, setMission] = useState(location.state?.mission || null);
  const [loading, setLoading] = useState(!mission);
  const [showPermitModal, setShowPermitModal] = useState(false);
  
  const profilePic = 'https://images.unsplash.com/photo-1541703138379-99a3c9b74074?auto=format&fit=crop&q=80&w=300';
  
  // Statuses: 'placed', 'on_way', 'delivered'
  const [currentStatus, setCurrentStatus] = useState(mission?.status === 'delivered' ? 'delivered' : (mission?.status === 'shipped' ? 'on_way' : 'placed'));
  const [transportFee, setTransportFee] = useState(mission?.total_amount || '');

  useEffect(() => {
    if (location.state?.openPermit && mission) {
      setShowPermitModal(true);
    }
  }, [location.state, mission]);

  useEffect(() => {
    if (!mission) {
      const fetchMission = async () => {
        try {
          const missions = await getTransporterMissions();
          const active = missions.find(m => m.status === 'shipped' || m.status === 'processing');
          if (active) {
            setMission(active);
            setCurrentStatus(active.status === 'shipped' ? 'on_way' : 'placed');
            setTransportFee(active.total_amount);
          }
        } catch (error) {
          console.error("Failed to fetch active mission", error);
        } finally {
          setLoading(false);
        }
      };
      fetchMission();
    }
  }, [mission]);

  const handleUpdateStatus = async (newStatus) => {
    if (newStatus === 'delivered' && mission) {
      try {
        await markOrderAsDelivered(mission.id);
        setCurrentStatus('delivered');
        alert("Mission successfully marked as Delivered!");
      } catch (err) {
        alert("Error updating mission: " + (err.data?.error || "Unknown error"));
      }
    } else {
      setCurrentStatus(newStatus);
    }
  };

  const handlePrintPermit = (missionData) => {
    const printWindow = window.open('', '_blank');
    const today = new Date().toLocaleDateString();
    
    // Generate simple Barcode SVG
    const barcodeSvg = `
      <svg width="200" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="60" fill="white"/>
        ${Array.from({length: 40}).map((_, i) => `
          <rect x="${10 + i*4.5}" y="10" width="${Math.random() > 0.5 ? 2 : 1}" height="40" fill="black"/>
        `).join('')}
      </svg>
    `;

    printWindow.document.write(`
      <html>
        <head>
          <title>Transport Permit - ${missionData.id}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; line-height: 1.5; }
            .header { text-align: center; border-bottom: 4px double #166534; padding-bottom: 20px; margin-bottom: 30px; }
            .ministry { font-weight: 900; text-transform: uppercase; letter-spacing: 2px; color: #166534; margin-bottom: 5px; font-size: 18px; }
            .doc-title { font-size: 28px; font-weight: 900; margin: 10px 0; color: #0f172a; }
            .permit-number { font-family: monospace; font-weight: bold; color: #166534; background: #f0fdf4; padding: 5px 15px; border-radius: 5px; }
            
            .badge-container { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; }
            .verification-badge { border: 3px solid #166534; color: #166534; padding: 10px 20px; font-weight: 900; border-radius: 50%; transform: rotate(-15deg); font-size: 14px; text-align: center; width: 100px; height: 100px; display: flex; items-center; justify-center; }
            
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 40px; }
            .section { border: 1px solid #e2e8f0; padding: 20px; rounded: 10px; }
            .section-title { font-size: 12px; font-weight: 900; text-transform: uppercase; color: #64748b; margin-bottom: 10px; border-bottom: 1px solid #f1f5f9; padding-bottom: 5px; display: flex; align-items: center; gap: 8px; }
            
            .details p { margin: 5px 0; font-size: 14px; font-weight: 500; }
            .details span { color: #64748b; font-weight: 400; font-size: 12px; display: block; }
            
            .cargo-table { w-full border-collapse: collapse; margin-top: 20px; }
            .cargo-table th { background: #f8fafc; text-align: left; padding: 12px; font-size: 11px; text-transform: uppercase; border-bottom: 2px solid #e2e8f0; }
            .cargo-table td { padding: 12px; font-size: 14px; border-bottom: 1px solid #f1f5f9; font-weight: 700; }
            
            .footer { margin-top: 60px; padding-top: 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-end; }
            .barcode { text-align: center; }
            .signature { text-align: center; border-top: 1px solid #94a3b8; width: 200px; padding-top: 10px; font-size: 12px; font-weight: bold; }
            
            @media print {
              body { padding: 0; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="ministry">People's Democratic Republic of Algeria</div>
            <div style="font-weight: 700; font-size: 14px; color: #475569;">Ministry of Agriculture & Rural Development</div>
            <h1 class="doc-title">TRANSPORT AUTHORIZATION</h1>
            <div class="permit-number">REF: ${missionData.authorization_id || `AUT-TR-2026-${missionData.id}`}</div>
          </div>

          <div class="badge-container">
            <div>
              <p style="font-size: 14px; font-weight: bold; margin: 0;">Date of Issue: ${missionData.authorized_at ? new Date(missionData.authorized_at).toLocaleDateString() : today}</p>
              <p style="font-size: 12px; color: #64748b; margin: 0;">Valid for 48 hours from issuance</p>
            </div>
            <div class="verification-badge">VERIFIED<br>OFFICIAL</div>
          </div>

          <div class="grid">
            <div class="section">
              <div class="section-title">ORIGIN (FARMER)</div>
              <div class="details">
                <p><span>Name / Entity:</span> ${missionData.farmer_name || 'AgriGov Registered Farmer'}</p>
                <p><span>Pickup Location:</span> ${missionData.pickup_address || missionData.pickup || 'Verified Farm'}</p>
                <p><span>Contact Phone:</span> ${missionData.farmer_phone || 'N/A'}</p>
              </div>
            </div>
            <div class="section">
              <div class="section-title">DESTINATION (BUYER)</div>
              <div class="details">
                <p><span>Full Name:</span> ${missionData.buyer_name || 'Registered Buyer'}</p>
                <p><span>Delivery Address:</span> ${missionData.shipping_address || missionData.delivery}</p>
                <p><span>Recipient Phone:</span> ${missionData.phone_number || 'N/A'}</p>
              </div>
            </div>
            <div class="section" style="grid-column: span 2;">
              <div class="section-title">LOGISTICS PROVIDER (TRANSPORTER)</div>
              <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 0; margin-bottom: 0; border: none;">
                <div class="details">
                  <p><span>Driver Name:</span> ${missionData.transporter_name || 'Authorized Carrier'}</p>
                  <p><span>Vehicle Description:</span> ${missionData.vehicle_name || 'Light Truck'}</p>
                </div>
                <div class="details">
                  <p><span>Contact Number:</span> ${missionData.transporter_phone || 'N/A'}</p>
                  <p><span>Authorization ID:</span> AG-TR-${missionData.id}-SEC</p>
                </div>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">CARGO DESCRIPTION</div>
            <table class="cargo-table" style="width: 100%;">
              <thead>
                <tr>
                  <th>Description of Goods</th>
                  <th style="text-align: center;">Total Quantity</th>
                  <th style="text-align: right;">Verified Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Verified Agricultural Products (Order #${missionData.id})</td>
                  <td style="text-align: center;">${missionData.quantity || 'Bulk Load'} Units</td>
                  <td style="text-align: right; color: #166534;">CERTIFIED</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="footer">
            <div class="barcode">
              ${barcodeSvg}
              <p style="font-size: 10px; font-family: monospace; margin: 0;">SCAN TO VERIFY AUTHENTICITY</p>
            </div>
            <div class="signature">
              STAMP & SIGNATURE<br>
              <span style="font-size: 10px; font-weight: normal; color: #64748b;">AgriGov Digital Oversight Authority</span>
            </div>
          </div>
          
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() { window.close(); };
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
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

  const handleLogout = () => {
    localStorage.removeItem('agrigov_token');
    localStorage.removeItem('agrigov_role');
    navigate('/login');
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
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary text-on-primary shadow-md shadow-primary/20 cursor-pointer font-medium">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_shipping</span>
              <span>My Missions</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/orders')}>
              <span className="material-symbols-outlined">list_alt</span>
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
              <div className="w-10 h-10 rounded-full bg-center bg-cover border border-outline-variant/50" style={{ backgroundImage: `url("${profilePic}")` }}></div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-bold truncate text-on-surface">Ahmed Transporter</p>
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
                <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none" placeholder="Search routes..." type="text" />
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

          <div className="flex-grow flex flex-col p-4 md:p-8 gap-8 max-w-7xl mx-auto w-full">
            {/* Page Title */}
            <div className="flex flex-col gap-2">
              <nav className="flex text-sm text-slate-500 gap-2 items-center">
                <span className="hover:text-primary cursor-pointer" onClick={() => navigate('/transporter/profile')}>Dashboard</span>
                <span className="material-symbols-outlined text-xs">chevron_right</span>
                <span className="text-slate-900 font-medium">My Missions</span>
              </nav>
              <h1 className="text-primary text-3xl font-black tracking-tight">Current Mission</h1>
            </div>

            {loading ? (
              <div className="flex justify-center items-center h-64">
                <p className="text-slate-500 font-bold">Loading active mission...</p>
              </div>
            ) : !mission ? (
              <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl border border-outline-variant/30 shadow-sm mt-8 border-dashed">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4">
                  <span className="material-symbols-outlined text-4xl">inventory_2</span>
                </div>
                <h2 className="text-xl font-bold text-slate-800 mb-2">No Active Mission</h2>
                <p className="text-slate-500 text-center max-w-md mb-6">You currently have no active deliveries. Browse the available requests to accept a new mission.</p>
                <button 
                  onClick={() => navigate('/transporter/requests')}
                  className="bg-primary hover:bg-primary/90 text-white font-bold py-3 px-8 rounded-xl shadow-md transition-all">
                  Browse Requests
                </button>
              </div>
            ) : (
              /* Two Column Layout */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Left Column: Mission Info & Status */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                  {/* Current Mission Card */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-primary/20 flex flex-col gap-4">
                    <div className="flex justify-between items-start">
                      <div>
                        {currentStatus === 'delivered' ? (
                          <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded tracking-wider uppercase">Completed</span>
                        ) : (
                          <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-1 rounded tracking-wider uppercase">In Progress</span>
                        )}
                        <h3 className="text-lg font-bold mt-2 text-slate-800">Mission #MS-849{mission.id}</h3>
                      </div>
                      <div className="flex flex-col gap-2 items-end">
                        <span className="material-symbols-outlined text-primary">local_shipping</span>
                        <button 
                          onClick={() => setShowPermitModal(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white font-bold text-[10px] uppercase rounded-lg hover:shadow-lg transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">description</span>
                          Permit
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4 pt-2">
                      {mission.image && (
                         <div className="w-full h-32 rounded-xl bg-cover bg-center border border-slate-200" style={{ backgroundImage: `url("${mission.image}")` }}></div>
                      )}
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-slate-400 text-xl">inventory_2</span>
                        <p className="text-sm font-medium text-slate-700">Order from Farmland</p>
                      </div>
                      
                      <div className="flex items-start gap-3">
                        <span className="material-symbols-outlined text-slate-400 text-xl text-primary">location_on</span>
                        <div className="flex flex-col">
                          <p className="text-[10px] text-slate-500 uppercase tracking-wide font-black">Pickup</p>
                          <p className="text-sm font-bold text-slate-800">{mission.pickup_address || mission.pickup || 'Farm'}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start gap-3">
                        <span className="material-symbols-outlined text-slate-400 text-xl text-orange-600">flag</span>
                        <div className="flex flex-col">
                          <p className="text-[10px] text-slate-500 uppercase tracking-wide font-black">Delivery</p>
                          <p className="text-sm font-bold text-slate-800">{mission.shipping_address || mission.delivery}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transportation Fee Section */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-outline-variant/30 flex flex-col gap-2">
                    <h3 className="text-slate-900 font-bold mb-2 text-lg">Agreed Transportation Fee</h3>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black text-lg material-symbols-outlined">payments</span>
                      <input 
                        type="number" 
                        placeholder="Enter agreed fee..." 
                        value={transportFee}
                        onChange={(e) => setTransportFee(e.target.value)}
                        className="w-full bg-surface-container border border-outline-variant/50 rounded-xl pl-12 pr-4 py-4 text-lg font-black text-primary focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white outline-none transition-all"
                      />
                    </div>
                    <p className="text-xs text-slate-500 font-medium">Please enter the delivery fee confirmed with the buyer.</p>
                  </div>

                  {/* Status Selection Section */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-outline-variant/30">
                    <h3 className="text-slate-900 font-bold mb-6 text-lg">Select Current Status</h3>
                    <div className="flex flex-col gap-4">
                      
                      {/* Status Option 1 (Order Placed - Disabled but Checked) */}
                      <div className="relative flex items-center p-4 rounded-xl border border-primary/20 bg-primary/5 opacity-80 select-none">
                        <div className="flex items-center gap-4 w-full">
                          <div className="size-10 rounded-full bg-primary flex items-center justify-center text-white">
                            <span className="material-symbols-outlined">check</span>
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">Order Placed</span>
                            <span className="text-xs text-slate-500">Always Verified</span>
                          </div>
                        </div>
                      </div>

                      {/* Status Option 2 (On the Way) */}
                      <label 
                        className={`relative flex items-center p-4 rounded-xl cursor-pointer transition-all ${
                          currentStatus === 'on_way' 
                            ? 'border-2 border-primary bg-white shadow-lg shadow-primary/5' 
                            : 'border border-slate-200 bg-white hover:border-primary/50'
                        }`}>
                        <input 
                          checked={currentStatus === 'on_way'} 
                          onChange={() => handleUpdateStatus('on_way')}
                          className="hidden" 
                          name="status" 
                          type="radio" 
                        />
                        <div className="flex items-center gap-4 w-full">
                          <div className={`size-10 rounded-full flex items-center justify-center ${
                            currentStatus === 'on_way' || currentStatus === 'delivered' ? 'bg-primary/20 text-primary ring-2 ring-primary' : 'bg-slate-100 text-slate-400'
                          }`}>
                            <span className="material-symbols-outlined">{currentStatus === 'delivered' ? 'check' : 'route'}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className={`font-bold ${currentStatus === 'on_way' ? 'text-primary' : 'text-slate-600'}`}>On the Way</span>
                            {currentStatus === 'on_way' && <span className="text-xs text-primary/70">Transit Active</span>}
                          </div>
                          {currentStatus === 'on_way' && (
                            <div className="ml-auto">
                              <div className="size-5 rounded-full border-4 border-primary"></div>
                            </div>
                          )}
                        </div>
                      </label>

                      {/* Status Option 3 (Delivered) */}
                      <label 
                        className={`relative flex items-center p-4 rounded-xl cursor-pointer transition-all ${
                          currentStatus === 'delivered' 
                            ? 'border-2 border-primary bg-white shadow-lg shadow-primary/5' 
                            : 'border border-slate-200 bg-white hover:border-primary/50'
                        }`}>
                        <input 
                          checked={currentStatus === 'delivered'} 
                          onChange={() => {
                            if(window.confirm('Are you sure you want to mark this order as Delivered? This cannot be undone.')){
                              handleUpdateStatus('delivered');
                            }
                          }}
                          className="hidden" 
                          name="status" 
                          type="radio" 
                        />
                        <div className="flex items-center gap-4 w-full">
                          <div className={`size-10 rounded-full flex items-center justify-center ${
                            currentStatus === 'delivered' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'
                          }`}>
                            <span className="material-symbols-outlined">{currentStatus === 'delivered' ? 'verified' : 'check_circle'}</span>
                          </div>
                          <div className="flex flex-col">
                            <span className={`font-bold ${currentStatus === 'delivered' ? 'text-primary' : 'text-slate-500'}`}>Delivered</span>
                            <span className="text-xs text-slate-400">Final destination drop-off</span>
                          </div>
                           {currentStatus === 'delivered' && (
                            <div className="ml-auto">
                              <div className="size-5 rounded-full border-4 border-primary"></div>
                            </div>
                          )}
                        </div>
                      </label>

                    </div>
                  </div>
                </div>

                {/* Right Column: Map View */}
                <div className="lg:col-span-2 flex flex-col gap-4">
                  <div className="relative bg-slate-100 p-2 rounded-2xl shadow-sm border border-primary/20 h-[500px] md:h-full min-h-[500px] overflow-hidden">
                    
                    {/* Interactive OpenStreetMap iframe centered roughly on Algeria (Algiers) */}
                    <div className="absolute inset-0 z-0 rounded-xl overflow-hidden shadow-inner">
                       <iframe 
                         width="100%" 
                         height="100%" 
                         frameBorder="0" 
                         scrolling="no" 
                         marginHeight="0" 
                         marginWidth="0" 
                         src="https://www.openstreetmap.org/export/embed.html?bbox=2.9127502441406254%2C36.67139265215682%2C3.1709289550781254%2C36.79157297838501&amp;layer=mapnik" 
                         className="w-full h-full object-cover">
                       </iframe>
                    </div>

                    {/* Floating Map Info Overlay */}
                    <div className="absolute top-6 left-6 z-10 bg-white/95 backdrop-blur-sm p-4 rounded-xl shadow-xl border border-primary/20 max-w-xs min-w-[200px]">
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`size-3 rounded-full ${currentStatus === 'delivered' ? 'bg-slate-400' : 'bg-green-500 animate-pulse'}`}></div>
                        <span className="text-sm font-bold text-slate-800">Live Tracking</span>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Speed</span>
                          <span className="font-bold text-slate-700">{currentStatus === 'delivered' ? '0' : '45'} mph</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Distance Left</span>
                          <span className="font-bold text-slate-700">{currentStatus === 'delivered' ? '0' : '12.4'} km</span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-2">
                          <div className={`h-full transition-all duration-1000 ${currentStatus === 'delivered' ? 'w-full bg-green-500' : currentStatus === 'on_way' ? 'w-[65%] bg-primary' : 'w-[10%] bg-orange-400'}`}></div>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            )}
            
          </div>
        </main>
      </div>

      {/* --- Transport Permit Modal (High Fidelity) --- */}
      {showPermitModal && mission && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in zoom-in duration-300">
          <div className="bg-white w-full max-w-4xl max-h-[95vh] rounded-[2rem] shadow-2xl overflow-hidden flex flex-col relative">
            
            {/* Header */}
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-green-100 rounded-xl">
                  <span className="material-symbols-outlined text-green-700 text-2xl">verified_user</span>
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-800">Digital Transport Permit</h2>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Order Authorization ID: TR-${mission.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => handlePrintPermit(mission)}
                  className="flex items-center gap-2 px-5 py-2.5 border border-slate-900 text-slate-900 font-bold text-xs rounded-xl hover:bg-slate-50 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">print</span>
                  Print
                </button>
                <button 
                  onClick={() => handleDownloadPDF('permit-content', `Transport_Permit_${mission.id}`)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl hover:shadow-lg transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">download</span>
                  PDF
                </button>
                <button onClick={() => setShowPermitModal(false)} className="w-10 h-10 flex items-center justify-center text-slate-400 hover:bg-slate-100 rounded-full transition-colors cursor-pointer">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            {/* Scrollable Content (Permit Preview) */}
            <div className="overflow-y-auto flex-1 p-8 bg-slate-100/30">
              <div id="permit-content" className="bg-white mx-auto shadow-sm border border-slate-200 rounded-xl p-10 max-w-[800px] min-h-[1000px] flex flex-col">
                
                {/* Official Header */}
                <div className="text-center border-b-2 border-slate-800 pb-6 mb-8">
                  <h3 className="text-sm font-black text-slate-400 uppercase tracking-[0.3em] mb-2">People's Democratic Republic of Algeria</h3>
                  <h4 className="text-xs font-bold text-slate-600 mb-4">Ministry of Agriculture & Rural Development</h4>
                  <h1 className="text-3xl font-black text-slate-900 mb-1">TRANSPORT PERMIT</h1>
                  <p className="text-sm font-mono font-bold text-green-700 bg-green-50 inline-block px-3 py-1 rounded">{mission.authorization_id || `AGRI-AUTH-TRANS-2026-${mission.id}`}</p>
                </div>

                {/* Stamp & Status */}
                <div className="flex justify-between items-center mb-10">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Issuance Date</p>
                    <p className="font-bold text-slate-800">{mission.authorized_at ? new Date(mission.authorized_at).toLocaleDateString() : new Date().toLocaleDateString()}</p>
                  </div>
                  <div className="w-24 h-24 border-4 border-green-700/30 rounded-full flex items-center justify-center rotate-[-15deg]">
                    <div className="text-center">
                      <p className="text-[8px] font-black text-green-700 uppercase leading-none">AgriGov</p>
                      <p className="text-[12px] font-black text-green-700 uppercase">VERIFIED</p>
                      <p className="text-[8px] font-black text-green-700 uppercase leading-none">Official</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Validity</p>
                    <p className="font-bold text-green-700">48 HOURS</p>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-8 mb-10">
                  <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-xs">location_on</span>
                      Pickup Origin
                    </h5>
                    <div className="space-y-3">
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Supplier</p>
                        <p className="text-sm font-black text-slate-800">{mission.farmer_name || 'Registered Farmer'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Location</p>
                        <p className="text-sm font-bold text-slate-600">{mission.pickup_address || mission.pickup || 'Verified Pickup Point'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-xs">flag</span>
                      Final Destination
                    </h5>
                    <div className="space-y-3">
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Consignee</p>
                        <p className="text-sm font-black text-slate-800">{mission.buyer_name || 'Registered Buyer'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Address</p>
                        <p className="text-sm font-bold text-slate-600">{mission.shipping_address || mission.delivery}</p>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-2 p-6 border-2 border-slate-100 rounded-2xl">
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-xs">local_shipping</span>
                      Authorized Logistics Agent
                    </h5>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Carrier Name</p>
                        <p className="text-sm font-black text-slate-800">{mission.transporter_name || 'AgriGov Partner'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">Vehicle Plate/ID</p>
                        <p className="text-sm font-black text-slate-800">{mission.vehicle_name || 'T-842-AG'}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">License Reference</p>
                        <p className="text-sm font-black text-slate-800">TR-AUTH-100{mission.id}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cargo Table */}
                <div className="mb-10 flex-1">
                   <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Verified Cargo Details</h5>
                   <table className="w-full text-left">
                     <thead className="bg-slate-50">
                       <tr>
                         <th className="px-4 py-3 text-[10px] font-black text-slate-500 uppercase">Item Description</th>
                         <th className="px-4 py-3 text-[10px] font-black text-slate-500 uppercase text-center">Unit</th>
                         <th className="px-4 py-3 text-[10px] font-black text-slate-500 uppercase text-right">Verification</th>
                       </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                       <tr>
                         <td className="px-4 py-4">
                           <p className="text-sm font-black text-slate-800">Agricultural Goods (Bulk Load)</p>
                           <p className="text-[10px] text-slate-400">Order Ref: #${mission.id}</p>
                         </td>
                         <td className="px-4 py-4 text-center font-bold text-slate-700">{mission.quantity || '1'} KG</td>
                         <td className="px-4 py-4 text-right">
                           <span className="px-2 py-1 bg-green-50 text-green-700 text-[10px] font-black rounded uppercase">Authorized</span>
                         </td>
                       </tr>
                     </tbody>
                   </table>
                </div>

                {/* Footer QR */}
                <div className="mt-auto pt-10 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 bg-white border border-slate-200 p-2 rounded-lg">
                       <svg width="100%" height="100%" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                        <rect width="100%" height="100%" fill="white"/>
                        <path d="M10 10h10v10H10zM10 30h10v10H10zM30 10h10v10H30zM50 50h40v40H50z" fill="black"/>
                        <path d="M70 10h20v20H70zM10 70h20v20H10z" fill="#166534"/>
                      </svg>
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Digital Verification</p>
                      <p className="text-[9px] font-mono font-bold text-slate-500">Scan code to verify transport permit on AgriGov Blockchain</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Generated by AgriGov Oversight</p>
                    <p className="text-[9px] italic text-slate-400">Official Document &bull; 2026 Platform Version</p>
                  </div>
                </div>

              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-8 py-5 border-t border-slate-100 flex items-center justify-between bg-white">
              <p className="text-[11px] text-slate-400 font-medium">This permit is legally binding under the Ministry of Agriculture digital framework.</p>
              <button onClick={() => setShowPermitModal(false)} className="px-6 py-2 bg-slate-100 text-slate-600 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all cursor-pointer">
                Close Preview
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
