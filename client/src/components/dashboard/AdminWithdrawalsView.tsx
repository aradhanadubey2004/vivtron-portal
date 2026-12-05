import React, { useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Check,
  X,
  AlertCircle,
  Eye,
  Filter
} from 'lucide-react';

import { api } from '../../services/api';

export interface WithdrawalItem {
  id: string;
  user: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
  bankDetails?: string;
}

export const AdminWithdrawalsView: React.FC = () => {
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');

  const fetchLiveWithdrawals = async () => {
    try {
      const res = await api.admin.getWithdrawals();
      if (res.success && Array.isArray(res.data)) {
        const liveItems: WithdrawalItem[] = res.data.map((w: any) => ({
          id: w.withdrawal_code || `WTH-${w.id}`,
          user: w.user_name || 'Associate Member',
          amount: Number(w.amount) || 0,
          status: (w.status === 'approved' || w.status === 'Approved') ? 'Approved' : (w.status === 'rejected' || w.status === 'Rejected') ? 'Rejected' : 'Pending',
          date: w.requested_at || new Date(w.created_at || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          bankDetails: w.bank_details || 'Bank Transfer on File',
        }));
        setWithdrawals(liveItems);
        return;
      }
    } catch (err) {
      console.error('Failed to load withdrawals from database:', err);
    }
  };

  React.useEffect(() => {
    fetchLiveWithdrawals();

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'withdrawals') {
        fetchLiveWithdrawals();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const handleUpdateStatus = async (id: string, newStatus: 'Approved' | 'Rejected') => {
    try {
      await api.admin.updateWithdrawalStatus(id, newStatus);
      fetchLiveWithdrawals();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'withdrawals' } }));
    } catch (err) {
      console.error('API withdrawal update failed:', err);
    }
    const target = withdrawals.find((w) => w.id === id);
    setNotification({
      type: newStatus === 'Approved' ? 'success' : 'error',
      message: `Withdrawal request ${id} (${target?.user.split(' ')[0] || 'Member'}) has been ${newStatus.toLowerCase()}.`,
    });
    setTimeout(() => setNotification(null), 3000);
  };

  const filtered = withdrawals.filter((w) => statusFilter === 'All' || w.status === statusFilter);

  return (
    <div className="w-full space-y-6">
      {/* Top Banner Alert */}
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

      {/* ======================================================== */}
      {/* MAIN CARD: Withdrawal Requests (matching Screenshot 5)   */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-[#0A1D37]">
            Withdrawal Requests
          </h2>

          {/* Quick Filter */}
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium outline-none cursor-pointer"
            >
              <option value="All">All Requests ({withdrawals.length})</option>
              <option value="Pending">Pending ({withdrawals.filter((w) => w.status === 'Pending').length})</option>
              <option value="Approved">Approved ({withdrawals.filter((w) => w.status === 'Approved').length})</option>
              <option value="Rejected">Rejected ({withdrawals.filter((w) => w.status === 'Rejected').length})</option>
            </select>
          </div>
        </div>

        {/* Table matching Screenshot 5 */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">USER</th>
                <th className="py-3 px-4">AMOUNT</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                    No withdrawal requests found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      {item.id}
                    </td>

                    {/* USER */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">
                        {item.user}
                      </div>
                      {item.bankDetails && (
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {item.bankDetails}
                        </div>
                      )}
                    </td>

                    {/* AMOUNT */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 text-[13px]">
                      ₹{item.amount.toLocaleString()}
                    </td>

                    {/* STATUS */}
                    <td className="py-3.5 px-4 text-center">
                      {item.status === 'Approved' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                          <span>Approved</span>
                        </span>
                      ) : item.status === 'Pending' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                          <span>Pending</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                          <span>Rejected</span>
                        </span>
                      )}
                    </td>

                    {/* ACTION */}
                    <td className="py-3.5 px-4 text-center">
                      {item.status === 'Pending' ? (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'Approved')}
                            className="px-3 py-1 rounded-lg bg-[#2EB85C] hover:bg-[#279B4E] text-white text-[11px] font-bold transition shadow-xs cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'Rejected')}
                            className="px-3 py-1 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-300 text-[11px] font-bold transition cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Completed ({item.status})
                        </span>
                      )}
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

export default AdminWithdrawalsView;
