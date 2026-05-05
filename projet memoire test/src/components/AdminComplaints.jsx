import React, { useState, useEffect, useMemo } from 'react';
import { getComplaints, resolveComplaint } from '../services/api';

const MOCK_COMPLAINTS = [
  { id: 'C-8821', name: 'Sarah Chen', role: 'Farmer', date: '2023-10-24', dateLabel: 'Oct 24, 2023', type: 'Product Quality', status: 'Waiting', initials: 'SC', color: 'bg-rose-400',
    product: 'Organic Red Tomatoes - 5kg', message: '"The product I received was damaged and the delivery was late."',
    chat: [{ from: 'user', text: 'Is there any way to get a refund? The tomatoes are bruised.', time: '10:45 AM' }, { from: 'admin', text: "Hello Sarah, I'm sorry to hear that. Could you please upload a photo of the damaged items?", time: '10:52 AM' }, { from: 'user', text: 'Sure, sending them now.', time: '11:05 AM' }] },
  { id: 'C-8819', name: 'Robert Miller', role: 'Buyer', date: '2023-10-23', dateLabel: 'Oct 23, 2023', type: 'Delivery', status: 'Waiting', initials: 'RM', color: 'bg-blue-400',
    product: 'Organic Wheat Bags - 50kg', message: '"My delivery arrived 5 days late with no notification."',
    chat: [{ from: 'user', text: 'Where is my order? It was supposed to arrive 5 days ago.', time: '09:12 AM' }] },
  { id: 'C-8815', name: 'Emma Wilson', role: 'Buyer', date: '2023-10-22', dateLabel: 'Oct 22, 2023', type: 'Payment', status: 'Resolved', initials: 'EW', color: 'bg-purple-400',
    product: 'Dairy Yogurt Pack - 12 Units', message: '"I was double charged for my last order."',
    chat: [{ from: 'user', text: 'I was charged twice for the same order.', time: '02:30 PM' }, { from: 'admin', text: 'We have processed a full refund for the duplicate charge.', time: '03:45 PM' }, { from: 'user', text: 'Thank you! I can see the refund now.', time: '04:00 PM' }] },
  { id: 'C-8812', name: 'David Smith', role: 'Farmer', date: '2023-10-22', dateLabel: 'Oct 22, 2023', type: 'Product Quality', status: 'Waiting', initials: 'DS', color: 'bg-amber-500',
    product: 'Fresh Apple Crate - 20kg', message: '"More than half the apples were rotten on arrival."',
    chat: [{ from: 'user', text: 'Half the apples in my crate were rotten!', time: '11:00 AM' }] },
  { id: 'C-8809', name: 'Leila Mansouri', role: 'Transporter', date: '2023-10-20', dateLabel: 'Oct 20, 2023', type: 'Service', status: 'Waiting', initials: 'LM', color: 'bg-teal-500',
    product: 'Transport Service — Oran Route', message: '"The transporter did not show up at the agreed time."',
    chat: [{ from: 'user', text: 'The transporter never showed up on time. We lost the whole load.', time: '08:00 AM' }] },
];

const STATUS_STYLES = {
  'Pending':  'bg-amber-100 text-amber-700',
  'In Progress': 'bg-blue-100 text-blue-700',
  'Resolved': 'bg-green-100 text-green-700',
};

const ROLE_STYLES = {
  'Farmer':      'bg-green-100 text-green-800',
  'Buyer':       'bg-blue-100 text-blue-800',
  'Transporter': 'bg-orange-100 text-orange-800',
};

const TABS = ['All', 'Pending', 'In Progress', 'Resolved'];
const ROLES = ['All Roles', 'Farmer', 'Buyer', 'Transporter'];

export default function AdminComplaints() {
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterRole, setFilterRole] = useState('All Roles');
  const [sortBy, setSortBy] = useState('Date');
  const [selectedId, setSelectedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [complaints, setComplaints] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchComplaints();
  }, []);

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const data = await getComplaints();
      setComplaints(data);
    } catch (err) {
      console.error("Failed to fetch complaints:", err);
    } finally {
      setLoading(false);
    }
  };

  const selected = complaints.find(c => c.id === selectedId);

  const filtered = useMemo(() => {
    let result = complaints;
    if (filterStatus !== 'All') result = result.filter(c => c.status === filterStatus);
    if (filterRole !== 'All Roles') result = result.filter(c => c.role === filterRole);
    if (searchText) result = result.filter(c =>
      (c.sender_name || "").toLowerCase().includes(searchText.toLowerCase()) ||
      String(c.id).toLowerCase().includes(searchText.toLowerCase()) ||
      (c.subject || "").toLowerCase().includes(searchText.toLowerCase())
    );
    if (sortBy === 'Date') result = [...result].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    if (sortBy === 'Status') result = [...result].sort((a, b) => (a.status || "").localeCompare(b.status || ""));
    if (sortBy === 'Type') result = [...result].sort((a, b) => (a.subject || "").localeCompare(b.subject || ""));
    if (sortBy === 'User') result = [...result].sort((a, b) => (a.sender_name || "").localeCompare(b.sender_name || ""));
    if (sortBy === 'Role') result = [...result].sort((a, b) => a.role.localeCompare(b.role));
    return result;
  }, [complaints, filterStatus, filterRole, sortBy, searchText]);

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await resolveComplaint(id, { status: newStatus, admin_response: replyText || "Status updated by admin." });
      fetchComplaints();
      setReplyText('');
    } catch (err) {
      console.error("Failed to update status:", err);
      alert("Failed to update status.");
    }
  };

  const handleReply = async () => {
    if (!replyText.trim() || !selectedId) return;
    try {
      await resolveComplaint(selectedId, { 
        status: selected.status === 'Pending' ? 'In Progress' : selected.status, 
        admin_response: replyText 
      });
      fetchComplaints();
      setReplyText('');
    } catch (err) {
      console.error("Failed to send response:", err);
      alert("Failed to send response.");
    }
  };

  const totalWaiting = complaints.filter(c => c.status === 'Waiting').length;
  const totalResolved = complaints.filter(c => c.status === 'Resolved').length;

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-surface-container-lowest flex flex-col gap-6">

      {/* Page Title */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-on-surface tracking-tight">Complaints Management</h2>
          <p className="text-on-surface-variant font-medium mt-1">Review and resolve farmer and buyer concerns.</p>
        </div>
        <button className="flex items-center justify-center gap-2 bg-primary text-white px-6 py-2.5 rounded-xl font-bold hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg shadow-primary/20 shrink-0 cursor-pointer">
          <span className="material-symbols-outlined text-xl">download</span>
          Export Report
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-outline-variant/30 shadow-sm">
          <p className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Total Complaints</p>
          <div className="flex items-end justify-between mt-1">
            <p className="text-2xl font-black text-on-surface">{complaints.length}</p>
            <span className="text-green-600 text-xs font-bold flex items-center bg-green-50 px-1.5 py-0.5 rounded">+12% <span className="material-symbols-outlined text-xs">trending_up</span></span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-outline-variant/30 shadow-sm">
          <p className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Pending</p>
          <div className="flex items-end justify-between mt-1">
            <p className="text-2xl font-black text-on-surface">{complaints.filter(c => c.status === 'Pending').length}</p>
            <span className="text-amber-600 text-xs font-bold bg-amber-50 px-1.5 py-0.5 rounded">Action required</span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-outline-variant/30 shadow-sm">
          <p className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Resolved</p>
          <div className="flex items-end justify-between mt-1">
            <p className="text-2xl font-black text-on-surface">{complaints.filter(c => c.status === 'Resolved').length}</p>
            <span className="text-green-600 text-xs font-bold flex items-center bg-green-50 px-1.5 py-0.5 rounded"><span className="material-symbols-outlined text-xs">check_circle</span></span>
          </div>
        </div>
      </div>

      {/* Main View (Full Width) */}
      <div className="flex flex-col gap-4">
        {/* Filters + Role Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-outline-variant/30 shadow-sm">
          <div className="flex flex-wrap gap-1 items-center">
            {TABS.map(tab => (
              <button key={tab} onClick={() => setFilterStatus(tab)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${filterStatus === tab ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-surface-container-high'}`}>
                {tab}
              </button>
            ))}
            <span className="mx-1 text-outline-variant/40">|</span>
            {ROLES.map(role => (
              <button key={role} onClick={() => setFilterRole(role)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  filterRole === role
                    ? role === 'All Roles' ? 'bg-slate-600 text-white' : `${ROLE_STYLES[role]} ring-1 ring-inset ring-current`
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                }`}>
                {role}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-on-surface-variant uppercase">Sort by:</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-surface-container-lowest border border-outline-variant/50 rounded-lg text-xs font-bold py-1.5 pl-2 pr-6 focus:ring-1 focus:ring-primary/40 cursor-pointer">
              <option>Date</option>
              <option>Status</option>
              <option>Type</option>
              <option>User</option>
              <option>Role</option>
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
          <input value={searchText} onChange={e => setSearchText(e.target.value)} type="text" placeholder="Search by user, type, or ID..." className="w-full pl-10 pr-4 py-2.5 bg-white border border-outline-variant/30 rounded-xl text-sm focus:ring-2 focus:ring-primary/30 transition-all" />
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-outline-variant/30 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[560px]">
              <thead>
                <tr className="bg-surface-container-lowest border-b border-outline-variant/30">
                  <th className="px-5 py-3 text-xs font-bold text-on-surface-variant uppercase">User</th>
                  <th className="px-5 py-3 text-xs font-bold text-on-surface-variant uppercase">Role</th>
                  <th className="px-5 py-3 text-xs font-bold text-on-surface-variant uppercase">Type</th>
                  <th className="px-5 py-3 text-xs font-bold text-on-surface-variant uppercase">Date</th>
                  <th className="px-5 py-3 text-xs font-bold text-on-surface-variant uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {loading ? (
                  <tr><td colSpan="5" className="py-12 text-center text-on-surface-variant text-sm">Loading complaints...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan="5" className="py-12 text-center text-on-surface-variant text-sm">No complaints match your filter.</td></tr>
                ) : filtered.map(c => (
                  <tr key={c.id} onClick={() => setSelectedId(c.id)}
                    className="cursor-pointer transition-colors hover:bg-primary/5">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`size-9 rounded-full bg-primary flex items-center justify-center text-white text-xs font-black flex-shrink-0`}>
                          {(c.sender_name || "U").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-on-surface">{c.sender_name || "Anonymous"}</p>
                          <p className="text-[10px] text-on-surface-variant">#{c.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${ROLE_STYLES[c.sender_role] || 'bg-slate-100 text-slate-600'}`}>{c.sender_role || "User"}</span>
                    </td>
                    <td className="px-5 py-4 text-sm font-medium text-on-surface">{c.subject}</td>
                    <td className="px-5 py-4 text-sm text-on-surface-variant">
                      {new Date(c.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${STATUS_STYLES[c.status] || 'bg-slate-100 text-slate-600'}`}>{c.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-4 bg-surface-container-lowest flex items-center justify-between border-t border-outline-variant/20">
            <p className="text-xs text-on-surface-variant">Showing {filtered.length} of {complaints.length} results</p>
            <div className="flex gap-2">
              <button className="px-3 py-1 text-xs border border-outline-variant/40 rounded-lg hover:bg-white transition-colors">Prev</button>
              <button className="px-3 py-1 text-xs border border-outline-variant/40 rounded-lg hover:bg-white transition-colors">Next</button>
            </div>
          </div>
        </div>
      </div>

      {/* Medium Window Modal */}
      {selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
           <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden max-h-[90vh]">
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white z-20">
                  <div className="flex items-center gap-4">
                    <div className={`size-12 rounded-xl bg-primary flex items-center justify-center text-white font-black text-xl flex-shrink-0 shadow-sm`}>
                      {(selected.sender_name || "U").charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-800 leading-tight">{selected.sender_name || "Anonymous"}</h2>
                        <div className="flex items-center gap-2 mt-1">
                           <span className="text-xs font-bold text-primary">#{selected.id}</span>
                           <span className="text-slate-300">•</span>
                           <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${ROLE_STYLES[selected.sender_role]}`}>{selected.sender_role || "User"}</span>
                        </div>
                    </div>
                  </div>
                 <div className="flex items-center gap-3">
                     <select 
                       value={selected.status}
                       onChange={(e) => handleUpdateStatus(selected.id, e.target.value)}
                       className={`text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border cursor-pointer outline-none transition-all ${STATUS_STYLES[selected.status]}`}
                     >
                       <option value="Pending">Pending</option>
                       <option value="In Progress">In Progress</option>
                       <option value="Resolved">Resolved</option>
                     </select>
                    <button onClick={() => setSelectedId(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors flex items-center justify-center">
                       <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                 </div>
              </div>
              
              <div className="flex-1 overflow-y-auto bg-slate-50/50 p-6 space-y-6">
                  {/* Info Cards */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Subject</p>
                      <p className="text-sm font-bold text-slate-700">{selected.subject}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Submission Date</p>
                      <p className="text-sm font-bold text-slate-700">{new Date(selected.created_at).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Issue Description</p>
                      <p className="text-sm text-slate-600 leading-relaxed font-medium">{selected.description}</p>
                  </div>
                  {/* Admin Response */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-4">
                       <span className="h-px flex-1 bg-slate-200"></span>
                       <span className="text-[10px] font-bold text-slate-400 uppercase">Admin Resolution</span>
                       <span className="h-px flex-1 bg-slate-200"></span>
                    </div>
                    {selected.admin_response ? (
                      <div className="flex flex-col gap-1 items-end">
                        <div className="px-4 py-2.5 rounded-2xl shadow-sm max-w-[85%] text-sm font-medium bg-primary text-white rounded-tr-none">
                          {selected.admin_response}
                        </div>
                      </div>
                    ) : (
                      <p className="text-center text-xs text-slate-400 italic">No response sent yet.</p>
                    )}
                  </div>

              </div>
              
              {/* Reply Section */}
              <div className="p-5 bg-white border-t border-slate-100">
                  <div className="relative group">
                    <textarea
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleReply(); }}}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm focus:ring-2 focus:ring-primary/20 outline-none resize-none transition-all pr-12 font-medium"
                      placeholder="Type your response here..."
                      rows="3"
                    />
                    <button 
                      onClick={handleReply}
                      className="absolute right-3 bottom-3 p-2 bg-primary text-white rounded-lg shadow-md hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">send</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                     <p className="text-[10px] text-slate-400 font-bold">Press Enter to send, Shift+Enter for new line</p>
                     <button 
                        onClick={() => handleUpdateStatus(selected.id, 'Resolved')}
                        disabled={selected.status === 'Resolved'}
                        className="px-6 py-2 bg-green-600 disabled:opacity-50 text-white text-xs font-black rounded-lg uppercase tracking-widest shadow-lg shadow-green-200 hover:bg-green-700 transition-all flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-sm">task_alt</span>
                        Mark as Resolved
                      </button>
                  </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
