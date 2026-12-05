import React, { useState } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  FileText,
  Shield,
  CreditCard,
  User,
  ChevronLeft,
  ChevronRight,
  Filter,
  Check,
  AlertTriangle,
  Maximize2,
  X,
  ExternalLink,
  RefreshCw
} from 'lucide-react';

import { api } from '../../services/api';

export interface KYCRecord {
  id: string;
  name: string;
  email: string;
  employee_id?: string;
  aadhaar: string;
  pan: string;
  aadhaar_front?: string;
  aadhaar_back?: string;
  pan_image?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedDate: string;
}

type KYCRequest = KYCRecord;

export const AdminKYCView: React.FC = () => {
  const [requests, setRequests] = useState<KYCRequest[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const pageSize = 8;

  // Selected document for Document Inspector preview
  const [selectedDoc, setSelectedDoc] = useState<{
    request: KYCRequest;
    docType: 'Aadhaar Front' | 'Aadhaar Back' | 'PAN Card';
    imageUrl?: string;
  } | null>(null);

  // Full-screen lightbox modal state
  const [fullScreenDoc, setFullScreenDoc] = useState<{
    title: string;
    imageUrl: string;
  } | null>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchLiveKYC = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await api.admin.getKYC();
      if (res.success && Array.isArray(res.data)) {
        const live: KYCRequest[] = res.data.map((item: any) => ({
          id: String(item.id),
          name: item.name || 'Associate Member',
          email: item.email || 'member@vivtron.in',
          employee_id: item.employee_id,
          aadhaar: item.aadhaar,
          pan: item.pan,
          aadhaar_front: item.aadhaar_front || '',
          aadhaar_back: item.aadhaar_back || '',
          pan_image: item.pan_image || '',
          status: item.status as ('Pending' | 'Approved' | 'Rejected'),
          submittedDate: item.created_at
            ? new Date(item.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        }));
        setRequests(live);

        // Update selectedDoc if its request was updated
        setSelectedDoc((prev) => {
          if (!prev) return null;
          const updatedReq = live.find((r) => r.id === prev.request.id);
          if (!updatedReq) return null;
          let img = prev.imageUrl;
          if (prev.docType === 'Aadhaar Front') img = updatedReq.aadhaar_front;
          if (prev.docType === 'Aadhaar Back') img = updatedReq.aadhaar_back;
          if (prev.docType === 'PAN Card') img = updatedReq.pan_image;
          return { ...prev, request: updatedReq, imageUrl: img };
        });
        return;
      }
    } catch (err) {
      console.error('Failed to load KYC from central database:', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    fetchLiveKYC(true);

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'kyc') {
        if (active) fetchLiveKYC(false);
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);

    // Auto-refresh every 6 seconds and on window focus so newly submitted documents appear live
    const onFocus = () => { if (active) fetchLiveKYC(false); };
    window.addEventListener('focus', onFocus);
    const interval = setInterval(() => { if (active) fetchLiveKYC(false); }, 6000);

    return () => {
      active = false;
      window.removeEventListener('vivtron_data_change', handleDataChange);
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, []);

  // Filter requests
  const filtered = requests.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()) ||
      r.pan.toLowerCase().includes(search.toLowerCase()) ||
      r.aadhaar.includes(search);

    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginatedRequests = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;

  const handleUpdateStatus = async (id: string, newStatus: 'Approved' | 'Rejected') => {
    try {
      await api.admin.updateKYCStatus(id, newStatus);
      setRequests((prev) => prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item)));
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'kyc' } }));
    } catch (err) {
      console.error('Server KYC status update error:', err);
    }
    if (selectedDoc && selectedDoc.request.id === id) {
      setSelectedDoc({
        ...selectedDoc,
        request: { ...selectedDoc.request, status: newStatus }
      });
    }
    const target = requests.find((r) => r.id === id);
    setNotification({
      type: newStatus === 'Approved' ? 'success' : 'error',
      message: `KYC for ${target?.name || 'Member'} marked as ${newStatus}.`
    });
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Header section matching Screenshot 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A] block mb-1">
            VERIFICATION WORKSPACE
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A1D37] tracking-tight">
            KYC Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review documents, verify identity and keep member records accurate.
          </p>
        </div>

        {/* Pending count badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FEF3C7] text-[#D97706] border border-amber-300/60 font-bold text-xs self-start sm:self-auto shadow-xs">
          <span className="w-2 h-2 rounded-full bg-[#D97706] animate-pulse"></span>
          <span>{pendingCount} pending reviews</span>
        </div>
      </div>

      {notification && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <XCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            ×
          </button>
        </div>
      )}

      {/* Main 2-column Grid matching Screenshot 1 & 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ======================================================== */}
        {/* LEFT COLUMN: REVIEW QUEUE (lg:col-span-8)               */}
        {/* ======================================================== */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                REVIEW QUEUE
              </span>
              <h2 className="text-lg font-bold text-[#0A1D37]">
                Submitted documents
              </h2>
            </div>

            {/* Filter and Search Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Refresh Button */}
              <button
                type="button"
                onClick={() => fetchLiveKYC(true)}
                disabled={loading}
                title="Refresh KYC records"
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition shadow-2xs cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#1363DF]' : ''}`} />
              </button>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search user, email or PAN"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:bg-white focus:border-[#1363DF] outline-none transition w-40 sm:w-52 shadow-2xs"
                />
              </div>

              {/* Status Filter Dropdown */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium focus:bg-white focus:border-[#1363DF] outline-none transition cursor-pointer shadow-2xs"
              >
                <option value="All">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F0F6F9] border-b border-slate-200/80 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-3 px-4 sm:px-5">USER</th>
                  <th className="py-3 px-4">AADHAAR</th>
                  <th className="py-3 px-4 text-center">DOCUMENTS</th>
                  <th className="py-3 px-4">PAN</th>
                  <th className="py-3 px-4 sm:px-5">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 font-medium">
                      No verification requests found matching your search.
                    </td>
                  </tr>
                ) : (
                  paginatedRequests.map((req) => {
                    const isSelected = selectedDoc?.request.id === req.id;
                    return (
                      <tr
                        key={req.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isSelected ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        {/* USER */}
                        <td className="py-3.5 px-4 sm:px-5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-[13px]">
                              {req.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                            {req.email}
                          </div>
                        </td>

                        {/* AADHAAR */}
                        <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                          {req.aadhaar}
                        </td>

                        {/* DOCUMENTS (Front / Back pills) */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedDoc({
                                  request: req,
                                  docType: 'Aadhaar Front',
                                  imageUrl: req.aadhaar_front || '',
                                })
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition border cursor-pointer inline-flex items-center gap-1 ${
                                isSelected && selectedDoc?.docType === 'Aadhaar Front'
                                  ? 'bg-[#1363DF] text-white border-[#1363DF]'
                                  : 'bg-white text-[#1363DF] border-[#1363DF]/40 hover:bg-[#1363DF]/10'
                              }`}
                            >
                              {req.aadhaar_front ? (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Image attached"></span>
                              ) : null}
                              <span>Front</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setSelectedDoc({
                                  request: req,
                                  docType: 'Aadhaar Back',
                                  imageUrl: req.aadhaar_back || '',
                                })
                              }
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition border cursor-pointer inline-flex items-center gap-1 ${
                                isSelected && selectedDoc?.docType === 'Aadhaar Back'
                                  ? 'bg-[#1363DF] text-white border-[#1363DF]'
                                  : 'bg-white text-[#1363DF] border-[#1363DF]/40 hover:bg-[#1363DF]/10'
                              }`}
                            >
                              {req.aadhaar_back ? (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Image attached"></span>
                              ) : null}
                              <span>Back</span>
                            </button>
                          </div>
                        </td>

                        {/* PAN + View PAN button */}
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-800 text-xs">
                            {req.pan}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDoc({
                                request: req,
                                docType: 'PAN Card',
                                imageUrl: req.pan_image || '',
                              })
                            }
                            className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold transition border cursor-pointer ${
                              isSelected && selectedDoc?.docType === 'PAN Card'
                                ? 'bg-[#1363DF] text-white border-[#1363DF]'
                                : 'bg-white text-[#1363DF] border-[#1363DF]/40 hover:bg-[#1363DF]/10'
                            }`}
                          >
                            {req.pan_image ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Image attached"></span>
                            ) : null}
                            <span>View PAN</span>
                          </button>
                        </td>

                        {/* STATUS */}
                        <td className="py-3.5 px-4 sm:px-5">
                          {req.status === 'Approved' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#16A34A] border border-emerald-300/70">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]"></span>
                              <span>Approved</span>
                            </span>
                          ) : req.status === 'Pending' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#D97706] border border-amber-300/70">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]"></span>
                              <span>Pending</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                              <span>Rejected</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer with Pagination matching Screenshot 2 */}
          <div className="p-4 sm:px-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Showing {(currentPage - 1) * pageSize + 1}-
              {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} requests
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: DOCUMENT INSPECTOR (lg:col-span-4)         */}
        {/* ======================================================== */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sticky top-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#16A34A]">
              DOCUMENT INSPECTOR
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              Admin view
            </span>
          </div>

          <h3 className="text-lg font-bold text-[#0A1D37]">
            {selectedDoc ? selectedDoc.docType : 'Select a document'}
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            {selectedDoc
              ? `Inspecting ${selectedDoc.docType} for ${selectedDoc.request.name}`
              : 'Choose Front, Back or PAN to preview it here.'}
          </p>

          {/* Document Preview Box */}
          {!selectedDoc ? (
            <div className="h-80 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center p-6 text-center text-slate-400">
              <FileText className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-xs font-medium max-w-xs leading-relaxed">
                Document preview will appear in this panel.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Actual Document Image or Missing Image Notice */}
              {selectedDoc.imageUrl ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl border border-slate-200/90 overflow-hidden bg-slate-900/5 shadow-sm group">
                    <img
                      src={selectedDoc.imageUrl}
                      alt={`${selectedDoc.docType} of ${selectedDoc.request.name}`}
                      className="w-full max-h-[360px] object-contain rounded-xl bg-white mx-auto cursor-zoom-in transition-transform duration-200 group-hover:scale-[1.01]"
                      onClick={() =>
                        setFullScreenDoc({
                          title: `${selectedDoc.docType} - ${selectedDoc.request.name}`,
                          imageUrl: selectedDoc.imageUrl!,
                        })
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFullScreenDoc({
                          title: `${selectedDoc.docType} - ${selectedDoc.request.name}`,
                          imageUrl: selectedDoc.imageUrl!,
                        })
                      }
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-bold shadow-md transition flex items-center gap-1 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Full View</span>
                    </button>
                  </div>

                  {/* Verification Info Bar */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                        Document Details
                      </span>
                      <span className="font-mono font-bold text-[#0A1D37]">
                        {selectedDoc.docType.includes('Aadhaar')
                          ? `Aadhaar: ${selectedDoc.request.aadhaar}`
                          : `PAN: ${selectedDoc.request.pan}`}
                      </span>
                    </div>
                    <a
                      href={selectedDoc.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#1363DF] hover:underline font-bold text-xs inline-flex items-center gap-1"
                    >
                      <span>Original</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 p-6 flex flex-col items-center justify-center text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-amber-600" />
                  </div>
                  <h4 className="text-sm font-bold text-amber-950 font-heading">
                    No Document Photo Uploaded
                  </h4>
                  <p className="text-xs text-amber-800 leading-relaxed max-w-xs">
                    The member submitted document number <strong className="font-mono">{selectedDoc.docType.includes('Aadhaar') ? selectedDoc.request.aadhaar : selectedDoc.request.pan}</strong> without an image attachment.
                  </p>
                </div>
              )}

              {/* Status Indicator */}
              <div className="flex items-center justify-between px-1 text-xs">
                <span className="text-slate-500 font-medium">Verification Status:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                    selectedDoc.request.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800'
                      : selectedDoc.request.status === 'Rejected'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {selectedDoc.request.status}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(selectedDoc.request.id, 'Approved')}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#2EB85C] hover:bg-[#279B4E] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(selectedDoc.request.id, 'Rejected')}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-red-300 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="w-full py-1.5 text-center text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                Clear Preview
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen Lightbox Modal */}
      {fullScreenDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-4xl bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <h4 className="text-base font-bold text-[#0A1D37] truncate">{fullScreenDoc.title}</h4>
              <button
                type="button"
                onClick={() => setFullScreenDoc(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto flex items-center justify-center p-2 bg-slate-900/5 rounded-2xl">
              <img
                src={fullScreenDoc.imageUrl}
                alt={fullScreenDoc.title}
                className="max-w-full max-h-[72vh] object-contain rounded-xl shadow-lg bg-white"
              />
            </div>
            <div className="mt-4 flex items-center justify-between pt-2 border-t border-slate-100">
              <a
                href={fullScreenDoc.imageUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition inline-flex items-center gap-1.5"
              >
                <span>Open in New Tab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setFullScreenDoc(null)}
                className="px-5 py-2 rounded-xl bg-[#081E3E] hover:bg-[#051429] text-white text-xs font-bold transition cursor-pointer"
              >
                Close Full View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminKYCView;
