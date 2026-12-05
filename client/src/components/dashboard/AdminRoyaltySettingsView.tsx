import React, { useState, useEffect } from 'react';
import { Crown, Trash2, CheckCircle2, AlertCircle, RefreshCw, Database } from 'lucide-react';
import { api } from '../../services/api';

export interface RoyaltyRecord {
  id: number;
  title: string;
  required_sales: number;
  percentage: number;
  status: string;
}

export const AdminRoyaltySettingsView: React.FC = () => {
  const [rules, setRules] = useState<RoyaltyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [requiredSales, setRequiredSales] = useState('');
  const [percentage, setPercentage] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchRoyalty = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.admin.getRoyalty();
      if (res.success && Array.isArray(res.data)) {
        setRules(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load royalty from central database:', err);
      setFeedback({ type: 'error', message: err.message || 'Failed to fetch royalty settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoyalty();

    const handleSync = (e: any) => {
      if (!e.detail || e.detail.type === 'royalty') {
        fetchRoyalty(false);
      }
    };
    window.addEventListener('vivtron_data_change', handleSync);
    return () => window.removeEventListener('vivtron_data_change', handleSync);
  }, []);

  const handleAddRoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a royalty title.' });
      return;
    }
    const numSales = parseFloat(requiredSales);
    const numPct = parseFloat(percentage);
    if (isNaN(numSales) || isNaN(numPct) || numSales <= 0 || numPct <= 0) {
      setFeedback({ type: 'error', message: 'Please enter valid numbers for required sales and percentage.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.admin.createRoyalty({
        title: title.trim(),
        required_sales: numSales,
        percentage: numPct,
      });

      if (res.success) {
        setFeedback({ type: 'success', message: `Royalty tier "${title.trim()}" saved to central database!` });
        setTitle('');
        setRequiredSales('');
        setPercentage('');
        await fetchRoyalty(false);
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'royalty' } }));
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: 'error', message: res.message || 'Failed to save royalty tier.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save royalty tier.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await api.admin.deleteRoyalty(id);
      if (res.success) {
        setRules(prev => prev.filter(r => r.id !== id));
        setFeedback({ type: 'success', message: 'Royalty tier deleted from central database.' });
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'royalty' } }));
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: 'error', message: res.message || 'Failed to delete royalty tier.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete royalty tier.' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
          <Database className="w-4 h-4 text-emerald-600" />
          <span>Central Live Database • Changes apply across entire platform</span>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 font-bold">
            ×
          </button>
        </div>
      )}

      {/* Form: Add Royalty */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7">
        <form onSubmit={handleAddRoyalty} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <input
                type="text"
                placeholder="Royalty Title (e.g. Regional Share)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
              />
            </div>
            <div>
              <input
                type="number"
                placeholder="Required Sales (₹)"
                value={requiredSales}
                onChange={(e) => setRequiredSales(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
              />
            </div>
            <div>
              <input
                type="number"
                step="0.01"
                placeholder="Percentage % (e.g. 2.5)"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-[#1363DF] hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Saving...' : 'Add Royalty'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Table: Royalty */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3.5 px-6">TITLE</th>
                <th className="py-3.5 px-6">REQUIRED SALES</th>
                <th className="py-3.5 px-6">PERCENTAGE</th>
                <th className="py-3.5 px-6 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400 font-medium">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-slate-500" />
                      <span>Loading royalty settings from central database...</span>
                    </div>
                  </td>
                </tr>
              ) : rules.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400 font-medium">
                    No royalty tiers configured in database yet.
                  </td>
                </tr>
              ) : (
                rules.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-bold text-slate-800 text-sm">
                      {item.title}
                    </td>
                    <td className="py-3.5 px-6 font-semibold text-slate-800 text-sm">
                      ₹{Number(item.required_sales).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-6 font-bold text-emerald-600 text-sm">
                      {item.percentage} %
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        disabled={deletingId === item.id}
                        className="px-4 py-1.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-xs transition cursor-pointer shadow-2xs disabled:opacity-50"
                      >
                        {deletingId === item.id ? 'Deleting...' : 'Delete'}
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

export default AdminRoyaltySettingsView;
