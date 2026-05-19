import React, { useState, useEffect, useRef } from 'react';
import { 
  getNationalSummary, 
  getAllAnimals, 
  getFarmerInventory, 
  verifyAnimal,
  getAnimalByRfid,
  updateAnimalHealth
} from '../services/api';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix missing marker icons in leaflet due to webpack/vite issues
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const NationalOversightTab = () => {
  const [summary, setSummary] = useState([]);
  const [animals, setAnimals] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterRegion, setFilterRegion] = useState('');
  const [filterSpecies, setFilterSpecies] = useState('');

  // RFID Simulator State
  const [searchRfid, setSearchRfid] = useState('');
  const [scannedAnimal, setScannedAnimal] = useState(null);
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);

  // Map references
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersGroupRef = useRef(null);

  const mockTags = [
    { tag: 'DZ-001-2026', desc: 'Cow - Brown Angus (El Oued)' },
    { tag: 'DZ-002-2026', desc: 'Sheep - Ouled Djelal (Batna)' },
    { tag: 'DZ-003-2026', desc: 'Goat - Arabia (Biskra)' },
    { tag: 'DZ-004-2026', desc: 'Cow - Holstein (Mascara)' },
  ];

  const fetchData = async () => {
    try {
      const [sumData, animData, invData] = await Promise.all([
        getNationalSummary(),
        getAllAnimals(),
        getFarmerInventory()
      ]);
      setSummary(sumData || []);
      setAnimals(animData || []);
      setInventory(invData || []);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching oversight data:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Real-time Monitoring: Refresh every 10 seconds
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Map Initialization & Updates
  useEffect(() => {
    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current).setView([34.5, 3.0], 6); // Centered on Algeria
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapInstanceRef.current);
      markersGroupRef.current = L.layerGroup().addTo(mapInstanceRef.current);
    }

    if (markersGroupRef.current) {
      markersGroupRef.current.clearLayers();

      animals.forEach(a => {
        if (!a.latitude || !a.longitude) return;

        let bgColor = 'bg-blue-600';
        let iconName = 'pets';

        if (a.species?.toLowerCase() === 'sheep') {
          bgColor = 'bg-green-600';
        } else if (a.species?.toLowerCase() === 'goat') {
          bgColor = 'bg-amber-600';
        }

        if (a.suspicious_movement) {
          bgColor = 'bg-red-600 animate-pulse border-4 border-red-300';
          iconName = 'warning';
        }

        const customIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `<div class="flex items-center justify-center w-8 h-8 rounded-full ${bgColor} shadow-lg border-2 border-white text-white">
                   <span class="material-symbols-outlined text-[14px]">${iconName}</span>
                 </div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        const marker = L.marker([parseFloat(a.latitude), parseFloat(a.longitude)], { icon: customIcon })
          .bindPopup(`
            <div class="p-2 text-slate-800 font-sans">
              <p class="font-black text-sm text-primary mb-1">${a.rfid_tag}</p>
              <p class="text-xs font-semibold">Breed: ${a.breed}</p>
              <p class="text-xs">Owner: ${a.farmer_name}</p>
              <p class="text-xs font-bold ${a.suspicious_movement ? 'text-red-600' : 'text-green-600'} mt-1">
                ${a.suspicious_movement ? '⚠️ SUSPICIOUS MOVEMENT' : '✅ HEALTHY / SAFE'}
              </p>
            </div>
          `);

        markersGroupRef.current.addLayer(marker);
      });
    }
  }, [animals]);

  const handleVerify = async (id) => {
    try {
      await verifyAnimal(id);
      fetchData();
      if (scannedAnimal && scannedAnimal.id === id) {
        // Refresh scanned card
        const updated = await getAnimalByRfid(scannedAnimal.rfid_tag);
        setScannedAnimal(updated);
      }
    } catch (err) {
      alert("Verification failed");
    }
  };

  const handleToggleHealth = async (id, isVerified, suspiciousMovement) => {
    try {
      const updatedResponse = await updateAnimalHealth(id, {
        is_verified: isVerified,
        suspicious_movement: suspiciousMovement
      });
      fetchData();
      if (updatedResponse && updatedResponse.animal) {
        setScannedAnimal(updatedResponse.animal);
      }
    } catch (err) {
      alert("Failed to update health status: " + (err.data?.error || "Error"));
    }
  };

  const handleRfidScan = async (tagToScan) => {
    const queryTag = tagToScan || searchRfid;
    if (!queryTag.trim()) {
      setScanError('Please enter or select an RFID tag ID.');
      return;
    }
    setScanning(true);
    setScanError('');
    setScannedAnimal(null);

    try {
      const data = await getAnimalByRfid(queryTag.trim());
      if (data) {
        setScannedAnimal(data);
        if (data.latitude && data.longitude && mapInstanceRef.current) {
          mapInstanceRef.current.setView([parseFloat(data.latitude), parseFloat(data.longitude)], 12, { animate: true });
        }
      } else {
        setScanError(`RFID Tag "${queryTag}" not found in National Registry database.`);
      }
    } catch (err) {
      setScanError(`RFID Tag "${queryTag}" is unregistered or not found.`);
    } finally {
      setScanning(false);
    }
  };

  const selectMockTag = (tag) => {
    setSearchRfid(tag);
    handleRfidScan(tag);
  };

  const filteredAnimals = animals.filter(a => {
    return (filterRegion === '' || a.region === filterRegion) &&
           (filterSpecies === '' || a.species === filterSpecies);
  });

  const regions = [...new Set(animals.map(a => a.region).filter(Boolean))];
  const speciesList = [...new Set(animals.map(a => a.species).filter(Boolean))];

  const totalLivestock = animals.length;
  const suspiciousCount = animals.filter(a => a.suspicious_movement).length;
  const activeFarmers = inventory.length;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      
      {/* ── Top Metrics Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-on-surface-variant text-xs font-black uppercase tracking-wider mb-1">National Livestock</p>
            <h3 className="text-3xl font-black text-on-surface">{totalLivestock.toLocaleString()} <span className="text-sm font-bold text-slate-400">Heads</span></h3>
          </div>
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl">
            <span className="material-symbols-outlined text-2xl">agriculture</span>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm flex items-center justify-between border-l-4 border-red-500">
          <div>
            <p className="text-on-surface-variant text-xs font-black uppercase tracking-wider mb-1">Suspicious Alerts</p>
            <h3 className="text-3xl font-black text-red-600">{suspiciousCount} <span className="text-sm font-bold text-red-400">Flagged</span></h3>
          </div>
          <div className="p-3 bg-red-100 text-red-600 rounded-2xl animate-pulse">
            <span className="material-symbols-outlined text-2xl">warning</span>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-on-surface-variant text-xs font-black uppercase tracking-wider mb-1">Active Farmers</p>
            <h3 className="text-3xl font-black text-on-surface">{activeFarmers} <span className="text-sm font-bold text-slate-400">Users</span></h3>
          </div>
          <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl">
            <span className="material-symbols-outlined text-2xl">group</span>
          </div>
        </div>
      </div>

      {/* ── Wilaya Statistics (Analytics) ── */}
      <div className="bg-surface p-6 rounded-2xl border border-outline-variant/30 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-black text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">analytics</span>
            National Distribution (by Wilaya)
          </h3>
          <div className="flex items-center gap-2 text-[10px] font-black text-primary bg-primary/10 px-3 py-1 rounded-full animate-pulse">
            <span className="w-2 h-2 bg-primary rounded-full"></span>
            LIVE GPS TRACKING ACTIVE
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {summary.map((s, idx) => (
            <div key={idx} className="bg-surface-container-low border border-outline-variant/50 px-4 py-2 rounded-xl flex items-center gap-3 hover:border-primary transition-colors cursor-default">
              <span className="font-black text-primary">{s.region}</span>
              <div className="h-4 w-px bg-outline-variant/30"></div>
              <span className="text-on-surface font-bold">{s.count} <small className="text-[10px] opacity-50 uppercase">heads</small></span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Hardware Scanner Simulator Widget ── */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-6 rounded-2xl border border-emerald-700/50 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <h3 className="text-xl font-black flex items-center gap-2">
              <span className="material-symbols-outlined animate-spin">sensors</span>
              RFID / NFC Electronic Scanner Simulator
            </h3>
            <p className="text-xs text-emerald-100 font-medium max-w-xl">
              Simulate high-frequency RFID ear tag scans. Select a mock tag or type custom tags to retrieve full electronic profiles instantly from the Django backend registry.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center shrink-0">
            {/* Mock Tag Selector Dropdown */}
            <select
              onChange={(e) => selectMockTag(e.target.value)}
              className="bg-emerald-950/70 border border-emerald-600 text-white text-xs font-bold rounded-xl px-4 py-3 outline-none cursor-pointer"
            >
              <option value="">-- Quick Select Tag --</option>
              {mockTags.map(t => (
                <option key={t.tag} value={t.tag}>{t.tag} ({t.desc})</option>
              ))}
            </select>

            {/* Custom Input Search Bar */}
            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                placeholder="Type Tag ID (e.g. DZ-001-2026)"
                value={searchRfid}
                onChange={(e) => setSearchRfid(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRfidScan()}
                className="w-full bg-emerald-950/70 border border-emerald-600 rounded-xl px-4 py-3 pr-10 text-xs font-mono font-bold text-white outline-none focus:border-white transition-all placeholder:text-emerald-300"
              />
              <button 
                onClick={() => handleRfidScan()} 
                disabled={scanning}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-white hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">{scanning ? 'autorenew' : 'search'}</span>
              </button>
            </div>
          </div>
        </div>

        {scanError && (
          <div className="mt-4 p-3 bg-red-900/40 border border-red-500/50 rounded-xl flex items-center gap-2 text-xs font-bold text-red-200 animate-shake">
            <span className="material-symbols-outlined text-sm">error</span>
            {scanError}
          </div>
        )}
      </div>

      {/* ── Active Scanned Profile Card & Live Map Layout ── */}
      {scannedAnimal && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in zoom-in-95 duration-300">
          {/* Pillar 1: Digital Electronic Profile Card */}
          <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden flex flex-col justify-between">
            <div className="p-6 border-b border-outline-variant/20 bg-surface-container-low flex justify-between items-center">
              <div className="space-y-1">
                <span className="text-[10px] font-black tracking-widest text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full uppercase">
                  البطاقة الصحية الرقمية
                </span>
                <h3 className="text-lg font-black text-on-surface flex items-center gap-2 pt-1">
                  <span className="material-symbols-outlined text-emerald-600">badge</span>
                  Digital Electronic Profile
                </h3>
              </div>
              <span className="font-mono text-xs font-black text-emerald-600 bg-emerald-100/50 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
                {scannedAnimal.rfid_tag}
              </span>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Animal Breed</span>
                  <span className="text-sm font-bold text-on-surface">{scannedAnimal.breed || 'Unknown'}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Species Type</span>
                  <span className="text-sm font-bold text-on-surface capitalize">{scannedAnimal.species || 'Unknown'}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Registered Owner</span>
                  <span className="text-sm font-bold text-primary flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">person</span>
                    {scannedAnimal.farmer_name || 'AgriGov Farmer'}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Coordinates</span>
                  <span className="text-sm font-mono font-bold text-on-surface-variant">
                    {scannedAnimal.latitude?.slice(0, 7)}, {scannedAnimal.longitude?.slice(0, 7)}
                  </span>
                </div>
              </div>

              {/* Security Alerts Banner */}
              {scannedAnimal.suspicious_movement && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-800 animate-pulse">
                  <span className="material-symbols-outlined text-red-600">warning</span>
                  <div>
                    <h4 className="text-xs font-black uppercase">Suspicious Movement Alarm</h4>
                    <p className="text-[11px] font-medium leading-relaxed mt-0.5 text-red-700">
                      Our spatial tracking system has registered coordinate anomalies exceeding 5.0km. Transporter logs or field sensors may have triggered this check.
                    </p>
                  </div>
                </div>
              )}

              {/* Pillar 2: Current Vaccination Log (سجل التلقيحات الحالية) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">vaccines</span>
                    سجل التلقيحات الحالية (Vaccination Logs)
                  </h4>
                  <div className="flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    <span className="material-symbols-outlined text-xs">verified_user</span>
                    MINISTRY APPROVED
                  </div>
                </div>

                <div className="overflow-hidden border border-outline-variant/30 rounded-xl bg-surface-container-lowest">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-container-low text-on-surface-variant font-bold">
                      <tr>
                        <th className="px-4 py-2">Vaccine / Disease</th>
                        <th className="px-4 py-2">Date Administered</th>
                        <th className="px-4 py-2 text-right">Oversight Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20 font-medium">
                      <tr>
                        <td className="px-4 py-2.5 font-bold">FMD (Foot-and-Mouth)</td>
                        <td className="px-4 py-2.5 text-slate-500">Jan 12, 2026</td>
                        <td className="px-4 py-2.5 text-right text-emerald-600 font-black">APPROVED</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold">Brucellosis</td>
                        <td className="px-4 py-2.5 text-slate-500">Mar 05, 2026</td>
                        <td className="px-4 py-2.5 text-right text-emerald-600 font-black">APPROVED</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Dashboard Control Buttons to toggle health/alerts */}
            <div className="p-6 bg-surface-container-low border-t border-outline-variant/20 flex flex-wrap gap-3">
              <button
                onClick={() => handleToggleHealth(scannedAnimal.id, !scannedAnimal.is_verified, scannedAnimal.suspicious_movement)}
                className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  scannedAnimal.is_verified 
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/10' 
                    : 'bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200'
                }`}
              >
                <span className="material-symbols-outlined text-sm">verified</span>
                {scannedAnimal.is_verified ? 'Verified Health (Active)' : 'Flag Health as Verified'}
              </button>

              <button
                onClick={() => handleToggleHealth(scannedAnimal.id, scannedAnimal.is_verified, !scannedAnimal.suspicious_movement)}
                className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  scannedAnimal.suspicious_movement 
                    ? 'bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/10 animate-pulse' 
                    : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                }`}
              >
                <span className="material-symbols-outlined text-sm">warning</span>
                {scannedAnimal.suspicious_movement ? 'Clear Suspicious Alert' : 'Flag Suspicious Movement'}
              </button>
            </div>
          </div>

          {/* Pillar 3: Live GPS Tracking Map Container */}
          <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-outline-variant/20 bg-surface-container-low flex justify-between items-center shrink-0">
              <div className="space-y-1">
                <span className="text-[10px] font-black tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full uppercase">
                  نظام التتبع الحيوي والـ GPS
                </span>
                <h3 className="text-lg font-black text-on-surface flex items-center gap-2 pt-1">
                  <span className="material-symbols-outlined text-primary">map</span>
                  Live Spatial GPS Tracking
                </h3>
              </div>
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></span>
            </div>

            {/* Interactive Leaflet Map Div Container */}
            <div className="flex-1 min-h-[350px] relative">
              <div
                ref={mapRef}
                className="absolute inset-0 z-0 w-full h-full"
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Registry Table ── */}
      <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-outline-variant/30 flex flex-col md:flex-row justify-between items-center gap-4">
          <h2 className="text-lg font-black text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">list_alt</span>
            National Registry Database
          </h2>
          <div className="flex gap-3">
            <select 
              className="bg-surface-container-low border border-outline-variant/50 rounded-xl px-4 py-2 text-sm font-bold outline-none"
              onChange={(e) => setFilterRegion(e.target.value)} 
              value={filterRegion}
            >
              <option value="">All Regions</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <select 
              className="bg-surface-container-low border border-outline-variant/50 rounded-xl px-4 py-2 text-sm font-bold outline-none"
              onChange={(e) => setFilterSpecies(e.target.value)} 
              value={filterSpecies}
            >
              <option value="">All Species</option>
              {speciesList.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-surface-container-low text-on-surface-variant text-xs uppercase font-bold">
              <tr>
                <th className="px-6 py-4">Animal ID</th>
                <th className="px-6 py-4">Owner</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Verification</th>
                <th className="px-6 py-4">Security</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {loading ? (
                <tr><td colSpan="6" className="text-center py-10 font-bold opacity-50">Synchronizing database...</td></tr>
              ) : filteredAnimals.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-10 opacity-50">No livestock found.</td></tr>
              ) : (
                filteredAnimals.map(a => (
                  <tr key={a.id} className={`hover:bg-surface-container-lowest transition-colors ${a.suspicious_movement ? 'bg-red-50/50' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="font-mono font-bold text-primary cursor-pointer hover:underline" onClick={() => selectMockTag(a.rfid_tag)}>
                        {a.rfid_tag}
                      </div>
                      <div className="text-[10px] opacity-70 font-bold">{a.species} - {a.breed}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-on-surface">{a.farmer_name}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1 font-bold text-on-surface">
                          <span className="material-symbols-outlined text-[16px] text-primary">location_on</span>
                          {a.region}
                        </div>
                        <div className="text-[10px] text-on-surface-variant ml-5 font-medium">{a.location_name || 'Calculating GPS...'}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {a.is_verified ? (
                        <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit">
                          <span className="material-symbols-outlined text-[12px]">verified</span>
                          VERIFIED
                        </div>
                      ) : (
                        <div className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit">
                          <span className="material-symbols-outlined text-[12px]">schedule</span>
                          PENDING
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {a.suspicious_movement ? (
                        <div className="bg-red-600 text-white px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit animate-pulse">
                          <span className="material-symbols-outlined text-[12px]">warning</span>
                          SUSPICIOUS
                        </div>
                      ) : (
                        <div className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1 w-fit">
                          <span className="material-symbols-outlined text-[12px]">verified_user</span>
                          SAFE
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => selectMockTag(a.rfid_tag)}
                        className="bg-primary text-white px-4 py-1.5 rounded-lg text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer"
                      >
                        Inspect RFID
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
  );
};

export default NationalOversightTab;
