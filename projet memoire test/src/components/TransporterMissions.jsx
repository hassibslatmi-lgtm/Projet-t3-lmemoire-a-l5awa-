import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getTransporterMissions, markOrderAsDelivered } from '../services/api';
import NotificationDropdown from './NotificationDropdown';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';

// Fix missing marker icons in leaflet due to webpack/vite issues
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function TransporterMissions() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [mission, setMission] = useState(location.state?.mission || null);
  const [loading, setLoading] = useState(!mission);
  const [showPermitModal, setShowPermitModal] = useState(false);
  
  const [currentLocation, setCurrentLocation] = useState(null);
  const [speed, setSpeed] = useState(0);
  const [distanceLeft, setDistanceLeft] = useState(0);
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);
  
  // Simulation refs & state
  const [isSimulating, setIsSimulating] = useState(false);
  const isSimulatingRef = useRef(false);
  const routeCoordsRef = useRef([]);
  const simulationStepRef = useRef(0);
  const simulationIntervalRef = useRef(null);
  const liveMarkerRef = useRef(null);
  
  const profilePic = 'https://images.unsplash.com/photo-1541703138379-99a3c9b74074?auto=format&fit=crop&q=80&w=300';
  
  // Statuses: 'placed', 'on_way', 'delivered'
  const [currentStatus, setCurrentStatus] = useState(mission?.status === 'delivered' ? 'delivered' : (mission?.status === 'shipped' ? 'on_way' : 'placed'));
  const [transportFee, setTransportFee] = useState(mission?.total_amount || '');
  
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routingControlRef = useRef(null);

  // Helper function to geocode a location using Nominatim API
  const geocodeLocation = async (address) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`);
      const data = await response.json();
      if (data && data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      }
    } catch (e) {
      console.error('Geocoding error for', address, e);
    }
    return null;
  };

  useEffect(() => {
    if (location.state?.openPermit && mission) {
      setShowPermitModal(true);
    }
  }, [location.state, mission]);

  // Geolocation Tracking Effect
  useEffect(() => {
    if (!navigator.geolocation) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (isSimulatingRef.current) return; // Ignore if simulating
        const { latitude, longitude, speed: rawSpeed } = position.coords;
        setCurrentLocation([latitude, longitude]);
        setLocationPermissionDenied(false);
        
        // Convert speed from m/s to km/h (if available)
        if (rawSpeed !== null && rawSpeed > 0) {
          setSpeed(Math.round(rawSpeed * 3.6));
        } else {
          // If 0 or null, we might set 0, but for demo realism if on_way we could mock a small speed or just 0
          setSpeed(0);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationPermissionDenied(true);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 5000
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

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

  // Map Initialization Effect
  useEffect(() => {
    if (!mission || !mapRef.current) return;

    // Default coordinates if geocoding fails (Algiers as center)
    const defaultBatna = [35.55597, 6.17414];
    const defaultConstantine = [36.365, 6.61472];

    const initializeMap = async () => {
      if (!mapInstanceRef.current) {
        mapInstanceRef.current = L.map(mapRef.current).setView([36.0, 6.4], 8);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(mapInstanceRef.current);
      }

      // Clean up previous routing control
      if (routingControlRef.current) {
        mapInstanceRef.current.removeControl(routingControlRef.current);
      }

      // Try to geocode addresses
      const pickupAddress = mission.pickup_address || mission.pickup || 'Batna, Algeria';
      const deliveryAddress = mission.shipping_address || mission.delivery || 'Constantine, Algeria';
      
      let pickupCoords = await geocodeLocation(pickupAddress);
      let deliveryCoords = await geocodeLocation(deliveryAddress);

      // Fallback if not found
      if (!pickupCoords) pickupCoords = defaultBatna;
      if (!deliveryCoords) deliveryCoords = defaultConstantine;

      // Custom DivIcons for styling
      const createCustomIcon = (iconName, colorClass, bgColorClass) => {
        return L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div class="flex items-center justify-center size-8 rounded-full ${bgColorClass} shadow-lg border-2 border-white">
                   <span class="material-symbols-outlined text-sm ${colorClass}">${iconName}</span>
                 </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
      };

      routingControlRef.current = L.Routing.control({
        waypoints: [
          L.latLng(pickupCoords[0], pickupCoords[1]),
          L.latLng(deliveryCoords[0], deliveryCoords[1])
        ],
        lineOptions: {
          styles: [{ color: '#16a34a', opacity: 0.8, weight: 5 }]
        },
        createMarker: function(i, wp, nWps) {
          if (i === 0) {
            return L.marker(wp.latLng, { icon: createCustomIcon('warehouse', 'text-green-700', 'bg-green-100') }).bindPopup('Pickup: ' + pickupAddress);
          } else if (i === nWps - 1) {
            return L.marker(wp.latLng, { icon: createCustomIcon('sports_score', 'text-orange-700', 'bg-orange-100') }).bindPopup('Delivery: ' + deliveryAddress);
          }
        },
        show: false, // Hide the text instructions box
        addWaypoints: false, // Disable dragging to add new waypoints
        routeWhileDragging: false,
        fitSelectedRoutes: true,
      }).addTo(mapInstanceRef.current);

      routingControlRef.current.on('routesfound', function(e) {
        var routes = e.routes;
        var summary = routes[0].summary;
        // Only set full distance once initially or if not simulating
        setDistanceLeft(prev => prev > 0 ? prev : (summary.totalDistance / 1000).toFixed(1));
        
        // Save coordinates for simulation
        if (routes[0].coordinates && routeCoordsRef.current.length === 0) {
           routeCoordsRef.current = routes[0].coordinates;
        }
      });
      
    };

    initializeMap();

  }, [mission, currentStatus]);

  // Update Route dynamically when currentLocation changes
  useEffect(() => {
    if (currentStatus === 'on_way' && currentLocation && mapInstanceRef.current) {
      // 1. Update or create the standalone Live Marker
      if (!liveMarkerRef.current) {
        const liveIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div class="flex items-center justify-center size-8 rounded-full bg-blue-100 shadow-lg border-2 border-white z-50">
                   <div class="size-4 rounded-full bg-blue-500 animate-ping absolute"></div>
                   <div class="size-3 rounded-full bg-blue-600 relative"></div>
                 </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
        liveMarkerRef.current = L.marker(currentLocation, { icon: liveIcon, zIndexOffset: 1000 }).addTo(mapInstanceRef.current);
      } else {
        liveMarkerRef.current.setLatLng(currentLocation);
      }

      // 2. Center map smoothly on transporter and destination
      if (routingControlRef.current) {
        const waypoints = routingControlRef.current.getWaypoints();
        if (waypoints && waypoints.length >= 2) {
          const dest = waypoints[waypoints.length - 1].latLng;
          mapInstanceRef.current.fitBounds(L.latLngBounds(L.latLng(currentLocation[0], currentLocation[1]), dest), {
            padding: [50, 50],
            maxZoom: 14
          });
        } else {
          mapInstanceRef.current.panTo(currentLocation);
        }
      } else {
        mapInstanceRef.current.panTo(currentLocation);
      }

      // 3. Update dynamic distance left along the polyline route
      if (routeCoordsRef.current && routeCoordsRef.current.length > 0) {
        let currentIndex = 0;
        const currentLatLng = L.latLng(currentLocation[0], currentLocation[1]);
        
        if (isSimulatingRef.current) {
          currentIndex = simulationStepRef.current;
        } else {
          // Find closest point on route to current GPS location
          let minD = Infinity;
          routeCoordsRef.current.forEach((coord, i) => {
             const d = L.latLng(coord).distanceTo(currentLatLng);
             if (d < minD) { minD = d; currentIndex = i; }
          });
        }
        
        // Sum the remaining polyline segments
        let distMeters = 0;
        for (let i = currentIndex; i < routeCoordsRef.current.length - 1; i++) {
           distMeters += L.latLng(routeCoordsRef.current[i]).distanceTo(L.latLng(routeCoordsRef.current[i+1]));
        }
        setDistanceLeft((distMeters / 1000).toFixed(1));
      }

    }
  }, [currentLocation, currentStatus]);

  // Simulation Toggle Handler
  const toggleSimulation = () => {
    if (isSimulating) {
      setIsSimulating(false);
      isSimulatingRef.current = false;
      clearInterval(simulationIntervalRef.current);
      setSpeed(0);
    } else {
      if (routeCoordsRef.current.length === 0) {
        alert("Route not yet loaded. Please wait a second.");
        return;
      }
      setIsSimulating(true);
      isSimulatingRef.current = true;
      
      // Calculate a step size to finish route in ~30-40 steps for a good demo
      const stepSize = Math.max(1, Math.floor(routeCoordsRef.current.length / 40));
      
      simulationIntervalRef.current = setInterval(() => {
        simulationStepRef.current += stepSize;
        
        if (simulationStepRef.current >= routeCoordsRef.current.length) {
           // Reached destination
           simulationStepRef.current = routeCoordsRef.current.length - 1;
           clearInterval(simulationIntervalRef.current);
           setSpeed(0);
           setDistanceLeft(0);
        } else {
           setSpeed(Math.floor(Math.random() * (65 - 45 + 1) + 45)); // 45-65 km/h
           // Distance is automatically updated by the currentLocation effect
        }
        
        const nextCoord = routeCoordsRef.current[simulationStepRef.current];
        setCurrentLocation([nextCoord.lat, nextCoord.lng]);
        
      }, 1500); // update every 1.5 seconds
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
            <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-primary text-white shadow-xl shadow-primary/20 scale-[1.02] cursor-pointer font-bold transition-all group">
              <span className="material-symbols-outlined transition-transform group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>local_shipping</span>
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
                <p className="text-sm font-black truncate text-on-surface">Ahmed Transporter</p>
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
                    
                    {/* Dynamic Leaflet Map Container */}
                    <div 
                      ref={mapRef}
                      className="absolute inset-0 z-0 rounded-xl overflow-hidden shadow-inner w-full h-full"
                    ></div>

                    {/* Floating Map Info Overlay */}
                    <div className="absolute top-6 left-6 z-10 bg-white/95 backdrop-blur-sm p-4 rounded-xl shadow-xl border border-primary/20 max-w-xs min-w-[200px]">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`size-3 rounded-full ${currentStatus === 'delivered' ? 'bg-slate-400' : 'bg-green-500 animate-pulse'}`}></div>
                          <span className="text-sm font-bold text-slate-800">Live Tracking</span>
                        </div>
                        
                        {/* Hidden Simulation Toggle */}
                        {currentStatus === 'on_way' && (
                          <button 
                            onClick={toggleSimulation}
                            className={`p-1 rounded opacity-30 hover:opacity-100 transition-opacity ${isSimulating ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}
                            title="Toggle Demo Simulation"
                          >
                            <span className="material-symbols-outlined text-[14px]">motion_photos_auto</span>
                          </button>
                        )}
                      </div>
                      
                      {locationPermissionDenied && currentStatus === 'on_way' ? (
                        <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg mt-2 font-medium">
                          Location access denied. Please enable GPS permissions to broadcast your live position to the buyer.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Speed</span>
                            <span className="font-bold text-slate-700">{currentStatus === 'delivered' ? '0' : speed} km/h</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Distance Left</span>
                            <span className="font-bold text-slate-700">{currentStatus === 'delivered' ? '0' : distanceLeft} km</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-2">
                            <div className={`h-full transition-all duration-1000 ${currentStatus === 'delivered' ? 'w-full bg-green-500' : currentStatus === 'on_way' ? 'w-[65%] bg-primary' : 'w-[10%] bg-orange-400'}`}></div>
                          </div>
                        </div>
                      )}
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
