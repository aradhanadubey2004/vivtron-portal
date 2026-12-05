import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  CheckCircle2,
  AlertCircle,
  Download,
  Coins,
  Trash2
} from 'lucide-react';

import { api } from '../../services/api';

export interface IncomeRecord {
  id: string;
  userId: string;
  amount: number;
  type: string;
  description: string;
  date: string;
}

export const IncomeHistoryView: React.FC = () => {
  const [records, setRecords] = useState<IncomeRecord[]>([]);
  const [userSuggestions, setUserSuggestions] = useState<string[]>([]);

  // Form states matching Screenshot 4
  const [selectedUser, setSelectedUser] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchLiveIncome = async () => {
    try {
      const res = await api.admin.getIncome();
      if (res.success && Array.isArray(res.data)) {
        const liveItems: IncomeRecord[] = res.data.map((r: any) => ({
          id: r.record_code || `INC-${r.id}`,
          userId: r.user_id,
          amount: Number(r.amount) || 0,
          type: r.type || 'Manual Credit',
          description: r.description || '',
          date: new Date(r.created_at || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        }));
        setRecords(liveItems);
        return;
      }
    } catch (err) {
      console.error('Failed to load income from database:', err);
    }
  };

  React.useEffect(() => {
    fetchLiveIncome();

    api.admin.getEmployees().then(res => {
      if (res.success && Array.isArray(res.data)) {
        setUserSuggestions(res.data.map((u: any) => `${u.name} (${u.phone || u.email})`));
      }
    }).catch(() => {});

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'income') {
        fetchLiveIncome();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedUser.trim()) {
      setFeedback({ type: 'error', message: 'Please select a user.' });
      return;
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid numeric amount.' });
      return;
    }
    if (!description.trim()) {
      setFeedback({ type: 'error', message: 'Please provide a description.' });
      return;
    }

    try {
      await api.admin.createIncome({
        user_id: selectedUser.trim(),
        amount: numAmount,
        type: 'Manual Credit',
        description: description.trim(),
      });

      await fetchLiveIncome();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'income' } }));

      setSelectedUser('');
      setAmount('');
      setDescription('');
      setFeedback({ type: 'success', message: `Income of ₹${numAmount.toLocaleString('en-IN')} added to database successfully!` });
    } catch (apiErr: any) {
      setFeedback({ type: 'error', message: apiErr.message || 'Failed to add income record.' });
    }

    setTimeout(() => setFeedback(null), 3500);
  };

  const handleDeleteIncome = async (id: string) => {
    try {
      await api.admin.deleteIncome(id);
      await fetchLiveIncome();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'income' } }));
    } catch (apiErr: any) {
      console.error('API deleteIncome failed:', apiErr);
    }
  };

  const handleExportExcel = () => {
    const headers = ['ID,USER_ID,AMOUNT,TYPE,DESCRIPTION,DATE'];
    const rows = records.map(
      (r) =>
        `"${r.id}","${r.userId.replace(/"/g, '""')}","${r.amount}","${r.type}","${r.description.replace(
          /"/g,
          '""'
        )}","${r.date}"`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Vivtron_Income_History_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Feedback */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600">
            ×
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* CARD 1: Manual Income Adjustment (matching Screenshot 4) */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7">
        <h2 className="text-lg font-bold text-[#0A1D37] mb-5">
          Manual Income Adjustment
        </h2>

        <form onSubmit={handleAddIncome} className="space-y-4">
          {/* Horizontal 3 Inputs Row matching Screenshot 4 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Field 1: Select User */}
            <div>
              <input
                type="text"
                list="income-users"
                placeholder="Select User"
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
              />
              <datalist id="income-users">
                {userSuggestions.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>

            {/* Field 2: Amount */}
            <div>
              <input
                type="number"
                step="any"
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
              />
            </div>

            {/* Field 3: Description */}
            <div>
              <input
                type="text"
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
              />
            </div>
          </div>

          {/* Blue Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] active:bg-[#1044A5] text-white text-xs font-bold transition shadow-md shadow-[#1D61E7]/20 hover:scale-[1.01] active:scale-98 cursor-pointer"
            >
              Add Income
            </button>
          </div>
        </form>
      </div>

      {/* ======================================================== */}
      {/* CARD 2: Income History (matching Screenshot 4)           */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-[#0A1D37]">
            Income History
          </h2>

          {/* Export Excel Button in Blue #1D61E7 */}
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] active:bg-[#1044A5] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#1D61E7]/20 hover:scale-[1.01] active:scale-98 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">USER ID</th>
                <th className="py-3 px-4">AMOUNT</th>
                <th className="py-3 px-4">TYPE</th>
                <th className="py-3 px-4">DESCRIPTION</th>
                <th className="py-3 px-4 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
                    No income records found.
                  </td>
                </tr>
              ) : (
                records.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      {item.id}
                    </td>

                    {/* USER ID */}
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {item.userId}
                    </td>

                    {/* AMOUNT */}
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-600">
                      ₹{item.amount.toLocaleString()}
                    </td>

                    {/* TYPE */}
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {item.type}
                      </span>
                    </td>

                    {/* DESCRIPTION */}
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={item.description}>
                      {item.description}
                    </td>

                    {/* ACTION */}
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteIncome(item.id)}
                        className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
                        title="Delete Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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

export default IncomeHistoryView;
