import React, { useState, useEffect } from 'react';
import { Plus, Trash2, CheckCircle2, AlertCircle, RefreshCw, Database } from 'lucide-react';
import { api } from '../../services/api';

export interface RankRecord {
  id: number;
  rank_name: string;
  required_sales: number;
  incentive_pct: number;
  status: string;
}

export const AdminRankSettingsView: React.FC = () => {
  const [ranks, setRanks] = useState<RankRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [sales, setSales] = useState('');
  const [pct, setPct] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchRanks = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.admin.getRanks();
      if (res.success && Array.isArray(res.data)) {
        setRanks(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load ranks from central database:', err);
      setFeedback({ type: 'error', message: err.message || 'Failed to fetch rank settings.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRanks();

    const handleSync = (e: any) => {
      if (!e.detail || e.detail.type === 'ranks') {
        fetchRanks(false);
      }
    };
    window.addEventListener('vivtron_data_change', handleSync);
    return () => window.removeEventListener('vivtron_data_change', handleSync);
  }, []);

  const handleAddRank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sales || !pct) return;

    setSubmitting(true);
    try {
      const res = await api.admin.createRank({
        rank_name: name.trim(),
        required_sales: parseFloat(sales),
        incentive_pct: parseFloat(pct),
      });

      if (res.success) {
        setFeedback({ type: 'success', message: `Rank "${name.trim()}" saved to central database!` });
        setName('');
        setSales('');
        setPct('');
        setShowAddForm(false);
        await fetchRanks(false);
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'ranks' } }));
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: 'error', message: res.message || 'Failed to save rank.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save rank.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRank = async (id: number, rankName: string) => {
    try {
      const res = await api.admin.deleteRank(id);
      if (res.success) {
        setFeedback({ type: 'success', message: `Rank "${rankName}" removed from database.` });
        setRanks(prev => prev.filter(r => r.id !== id));
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'ranks' } }));
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete rank.' });
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0A1D37]">
            Rank Settings
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold mt-1">
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            <span>Central Live Database • Synchronized across all devices</span>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Rank</span>
        </button>
      </div>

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

      {showAddForm && (
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-150">
          <h3 className="text-sm font-bold text-[#0A1D37] mb-4">Create New Rank Level</h3>
          <form onSubmit={handleAddRank} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Rank Name (e.g. Ruby Leader)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <input
              type="number"
              required
              placeholder="Required Sales (₹)"
              value={sales}
              onChange={(e) => setSales(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <input
              type="number"
              required
              step="0.1"
              placeholder="Incentive % (e.g. 8.5)"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#2EB85C] hover:bg-[#279B4E] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{submitting ? 'Saving...' : 'Save Rank'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Card: Rank List matching Screenshot 3 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        <h2 className="text-lg font-bold text-[#0A1D37] mb-5">
          Rank List
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">RANK NAME</th>
                <th className="py-3 px-4">REQUIRED SALES</th>
                <th className="py-3 px-4">INCENTIVE %</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-slate-500" />
                      <span>Loading ranks from central database...</span>
                    </div>
                  </td>
                </tr>
              ) : ranks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                    No ranks configured in database yet. Click "+ Add Rank" above to create rank levels.
                  </td>
                </tr>
              ) : (
                ranks.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">RNK-{r.id}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{r.rank_name}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      ₹{Number(r.required_sales).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-600">
                      {r.incentive_pct}%
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                        {r.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteRank(r.id, r.rank_name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete Rank"
                      >
                        <Trash2 className="w-4 h-4" />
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

export default AdminRankSettingsView;
