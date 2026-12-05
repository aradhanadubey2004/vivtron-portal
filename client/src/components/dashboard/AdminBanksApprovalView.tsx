import React, { useState, useEffect } from 'react';
import { Search, CheckCircle2, XCircle, Check, X, Building2, Filter } from 'lucide-react';
import { api } from '../../services/api';

export interface BankRecord {
  id: string;
  user: string;
  employee_id?: string;
  accountHolder: string;
  bank: string;
  accountNo: string;
  ifsc: string;
  status: 'approved' | 'pending' | 'rejected';
  submittedAt?: string;
}

export const AdminBanksApprovalView: React.FC = () => {
  const [records, setRecords] = useState<BankRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'approved' | 'pending' | 'rejected'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const fetchLiveBanks = async () => {
    try {
      const res = await api.admin.getBanks();
      if (res.success && Array.isArray(res.data)) {
        const liveRecords: BankRecord[] = res.data.map((item: any) => ({
          id: String(item.id),
          user: item.user_name || item.registered_name || item.account_holder || 'Associate Member',
          employee_id: item.employee_id,
          accountHolder: item.account_holder,
          bank: item.bank_name,
          accountNo: item.account_number,
          ifsc: item.ifsc_code,
          status: item.status,
          submittedAt: item.created_at,
        }));
        setRecords(liveRecords);
        return;
      }
    } catch (err) {
      console.error('Failed to fetch bank accounts from database:', err);
    }
  };

  useEffect(() => {
    fetchLiveBanks();

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'banks') {
        fetchLiveBanks();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const filtered = records.filter((r) => {
    const matchesSearch =
      r.user.toLowerCase().includes(search.toLowerCase()) ||
      r.bank.toLowerCase().includes(search.toLowerCase()) ||
      r.ifsc.toLowerCase().includes(search.toLowerCase()) ||
      r.accountNo.includes(search);
    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleUpdateStatus = async (id: string, newStatus: 'approved' | 'rejected') => {
    try {
      await api.admin.updateBankStatus(id, newStatus);
      setRecords((prev) => prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item)));
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'banks' } }));
    } catch (err) {
      console.error('Failed to update bank status in database:', err);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Header matching Screenshot 2 */}
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A] block mb-1">
          FINANCE WORKSPACE
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A1D37] tracking-tight">
          Bank Approval Requests
        </h1>
      </div>

      {/* Main Table Card matching Screenshot 2 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        {/* Search & Filter Header matching Screenshot 2 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 mb-5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search user, bank or IFS"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:bg-white focus:border-[#1363DF] outline-none transition w-56 sm:w-64"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium focus:bg-white focus:border-[#1363DF] outline-none transition cursor-pointer"
          >
            <option value="All">All statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {/* Table matching Screenshot 2 */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">USER</th>
                <th className="py-3 px-4">ACCOUNT HOLDER</th>
                <th className="py-3 px-4">BANK</th>
                <th className="py-3 px-4">ACCOUNT NO</th>
                <th className="py-3 px-4">IFSC</th>
                <th className="py-3 px-4">STATUS</th>
                <th className="py-3 px-4 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                    No bank requests found.
                  </td>
                </tr>
              ) : (
                paginated.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* USER */}
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {item.user}
                    </td>

                    {/* ACCOUNT HOLDER */}
                    <td className="py-3.5 px-4 text-slate-700">
                      {item.accountHolder}
                    </td>

                    {/* BANK */}
                    <td className="py-3.5 px-4 text-slate-800 font-medium">
                      {item.bank}
                    </td>

                    {/* ACCOUNT NO */}
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                      {item.accountNo}
                    </td>

                    {/* IFSC */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      {item.ifsc}
                    </td>

                    {/* STATUS */}
                    <td className="py-3.5 px-4">
                      {item.status === 'approved' ? (
                        <span className="text-emerald-600 font-medium lowercase">
                          approved
                        </span>
                      ) : item.status === 'pending' ? (
                        <span className="text-amber-600 font-medium lowercase">
                          pending
                        </span>
                      ) : (
                        <span className="text-red-600 font-medium lowercase">
                          rejected
                        </span>
                      )}
                    </td>

                    {/* ACTION */}
                    <td className="py-3.5 px-4 text-center">
                      {item.status === 'approved' ? (
                        <span className="text-slate-600 font-medium">Approved</span>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'approved')}
                            className="px-2.5 py-1 rounded-md bg-[#2EB85C] hover:bg-[#279B4E] text-white text-[11px] font-bold transition shadow-xs cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'rejected')}
                            className="px-2.5 py-1 rounded-md bg-white hover:bg-red-50 text-red-600 border border-red-300 text-[11px] font-bold transition cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer matching Screenshot 2 */}
        <div className="pt-5 flex items-center justify-between text-xs text-slate-500">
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
    </div>
  );
};

export default AdminBanksApprovalView;
