import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import { getComplaints, createComplaint } from '../services/api';

export default function TransporterComplaints() {
  const navigate = useNavigate();
  const token = localStorage.getItem('agrigov_token');
  const [profilePic] = useState('https://images.unsplash.com/photo-1541703138379-99a3c9b74074?auto=format&fit=crop&q=80&w=300');

  // Complaint State
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showComplaintDetailsModal, setShowComplaintDetailsModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [complaint, setComplaint] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintSent, setComplaintSent] = useState(false);
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [complaintsList, setComplaintsList] = useState([]);

  useEffect(() => {
    fetchComplaintsData();
  }, []);

  const fetchComplaintsData = async () => {
    setLoadingComplaints(true);
    try {
      const data = await getComplaints();
      // Filter for transporter role if necessary, though backend usually handles this based on token
      setComplaintsList(data);
    } catch (error) {
      console.error("Failed to fetch complaints", error);
    } finally {
      setLoadingComplaints(false);
    }
  };

  const handleSendComplaint = async () => {
    if (!complaintSubject || !complaint) {
      alert("Please fill in both subject and description.");
      return;
    }

    try {
      await createComplaint({
        subject: complaintSubject,
        description: complaint,
        category: 'Transporter Issue'
      });
      setComplaintSent(true);
      setComplaint('');
      setComplaintSubject('');
      fetchComplaintsData();
      setTimeout(() => {
        setShowComplaintModal(false);
        setComplaintSent(false);
      }, 2000);
    } catch (error) {
      alert("Failed to send complaint: " + (error.data?.error || "Unknown error"));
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
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/missions')}>
              <span className="material-symbols-outlined">local_shipping</span>
              <span>My Missions</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer font-medium"
                 onClick={() => navigate('/transporter/orders')}>
              <span className="material-symbols-outlined">list_alt</span>
              <span>Orders</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-600 text-white shadow-md shadow-red-200 cursor-pointer font-medium">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>report_gmailerrorred</span>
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
                <input className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none" placeholder="Search complaints..." type="text" />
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

          <div className="flex-grow flex flex-col p-4 md:p-8 gap-8 max-w-7xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Page Header */}
            <div className="bg-red-500/5 border border-red-500/15 rounded-2xl px-8 py-6 flex items-center gap-5">
              <div className="bg-red-500 p-3 rounded-xl text-white">
                <span className="material-symbols-outlined text-3xl">report_gmailerrorred</span>
              </div>
              <div>
                <h1 className="text-2xl font-black text-on-surface">Complaints & Support</h1>
                <p className="text-on-surface-variant text-sm mt-1">Report issues regarding missions, routes, or payments to the administration.</p>
              </div>
            </div>

            {/* Complaints List */}
            <div className="bg-surface rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
              <div className="px-8 py-6 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-low/30">
                <h2 className="font-bold text-on-surface">Your Submissions</h2>
                <button 
                  onClick={() => setShowComplaintModal(true)} 
                  className="bg-red-600 text-white px-5 py-2 rounded-xl text-sm font-black flex items-center gap-2 hover:bg-red-700 transition-colors shadow-md cursor-pointer"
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
                      <th className="px-8 py-4">Subject</th>
                      <th className="px-8 py-4">Submission Date</th>
                      <th className="px-8 py-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loadingComplaints ? (
                      <tr>
                        <td colSpan="4" className="px-8 py-12 text-center text-on-surface-variant font-medium">Loading your complaints...</td>
                      </tr>
                    ) : complaintsList.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="px-8 py-12 text-center text-on-surface-variant font-medium">No complaints found.</td>
                      </tr>
                    ) : (
                      complaintsList.map(item => (
                        <tr 
                          key={item.id} 
                          onClick={() => { setSelectedComplaint(item); setShowComplaintDetailsModal(true); }}
                          className="hover:bg-surface-container-lowest transition-colors cursor-pointer group"
                        >
                          <td className="px-8 py-4 font-mono font-bold text-primary text-sm group-hover:underline">#{item.id}</td>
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
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* New Complaint Modal */}
      {showComplaintModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <div className="bg-surface w-full max-w-lg rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden flex flex-col">
            <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
              <h2 className="text-xl font-black">New Support Request</h2>
              <button onClick={() => setShowComplaintModal(false)} className="material-symbols-outlined cursor-pointer hover:bg-surface-container rounded-full p-2">close</button>
            </div>
            <div className="p-8 space-y-6">
              {complaintSent ? (
                <div className="flex flex-col items-center py-12 text-center animate-in zoom-in duration-300">
                  <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>
                  <h3 className="text-xl font-black">Complaint Sent!</h3>
                  <p className="text-on-surface-variant">Our team will review your report shortly.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase tracking-widest text-on-surface-variant ml-1">Subject</label>
                    <input 
                      type="text" 
                      placeholder="Issue Title (e.g. Missing Payment, Route Error)"
                      className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                      value={complaintSubject}
                      onChange={(e) => setComplaintSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-black uppercase tracking-widest text-on-surface-variant ml-1">Description</label>
                    <textarea 
                      rows="4" 
                      placeholder="Please provide details about your issue..."
                      className="w-full bg-surface-container-lowest border border-outline-variant/50 rounded-2xl px-5 py-4 font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                      value={complaint}
                      onChange={(e) => setComplaint(e.target.value)}
                    ></textarea>
                  </div>
                  <button 
                    onClick={handleSendComplaint}
                    className="w-full bg-red-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-red-700 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined">send</span>
                    Submit Complaint
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Complaint Details Modal */}
      {showComplaintDetailsModal && selectedComplaint && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-300">
          <div className="bg-surface w-full max-w-xl rounded-[2.5rem] shadow-2xl border border-outline-variant/20 overflow-hidden">
            <div className="px-8 py-6 border-b border-outline-variant/30 flex items-center justify-between">
              <h2 className="text-xl font-black">Complaint Details</h2>
              <button onClick={() => setShowComplaintDetailsModal(false)} className="material-symbols-outlined cursor-pointer hover:bg-surface-container rounded-full p-2">close</button>
            </div>
            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">Status</p>
                  <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider ${
                    selectedComplaint.status === 'Resolved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {selectedComplaint.status}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">ID</p>
                  <p className="font-mono font-bold text-primary">#{selectedComplaint.id}</p>
                </div>
              </div>
              
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-1">Subject</p>
                <p className="text-lg font-black">{selectedComplaint.subject}</p>
              </div>

              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/30">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-variant mb-2">Description</p>
                <p className="text-on-surface-variant leading-relaxed font-medium">{selectedComplaint.description}</p>
              </div>

              {selectedComplaint.response && (
                <div className="bg-primary/5 p-6 rounded-2xl border border-primary/20">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary mb-2">Admin Response</p>
                  <p className="text-on-surface font-bold leading-relaxed">{selectedComplaint.response}</p>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 text-[10px] font-black uppercase tracking-widest text-on-surface-variant/50">
                <p>Submitted: {new Date(selectedComplaint.created_at || selectedComplaint.date).toLocaleString()}</p>
                {selectedComplaint.resolved_at && <p>Resolved: {new Date(selectedComplaint.resolved_at).toLocaleString()}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
