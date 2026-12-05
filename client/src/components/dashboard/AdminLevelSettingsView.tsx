import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, RefreshCw, Database } from 'lucide-react';
import { api } from '../../services/api';

export interface LevelSetting {
  id: number;
  level_number: number;
  percentage: number;
}

export const AdminLevelSettingsView: React.FC = () => {
  const [levels, setLevels] = useState<LevelSetting[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [levelNumber, setLevelNumber] = useState('');
  const [percentage, setPercentage] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchLevels = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.admin.getLevelSettings();
      if (res.success && Array.isArray(res.data)) {
        setLevels(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load level settings from central database:', err);
      setFeedback({ type: 'error', message: err.message || 'Failed to load level settings from central database.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLevels();

    // Listen to live updates if multiple tabs or windows change data
    const handleSync = (e: any) => {
      if (!e.detail || e.detail.type === 'levels') {
        fetchLevels(false);
      }
    };
    window.addEventListener('vivtron_data_change', handleSync);
    return () => window.removeEventListener('vivtron_data_change', handleSync);
  }, []);

  const handleAddLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const numLevel = parseInt(levelNumber, 10);
    const numPct = parseFloat(percentage);

    if (isNaN(numLevel) || numLevel <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid positive Level Number.' });
      return;
    }

    if (isNaN(numPct) || numPct < 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid Percentage.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.admin.createLevelSetting({
        level_number: numLevel,
        percentage: numPct,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: `Level ${numLevel} configured with ${numPct}% and saved to central database successfully!`,
        });
        setLevelNumber('');
        setPercentage('');
        await fetchLevels(false);
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'levels' } }));
        setTimeout(() => setFeedback(null), 3500);
      } else {
        setFeedback({ type: 'error', message: res.message || 'Failed to save level setting to central database.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save level setting to central database.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number, levelNum: number) => {
    setDeletingId(id);
    try {
      const res = await api.admin.deleteLevelSetting(id);
      if (res.success) {
        setFeedback({ type: 'success', message: `Level ${levelNum} deleted from central database.` });
        setLevels((prev) => prev.filter((item) => item.id !== id));
        window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'levels' } }));
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: 'error', message: res.message || 'Failed to delete level setting.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete level setting from central database.' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Central Database Live Indicator */}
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

      {/* ======================================================== */}
      {/* CARD 1: Add Level Form (matching Screenshot)             */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7">
        <form onSubmit={handleAddLevel} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <input
                type="number"
                placeholder="Level Number"
                value={levelNumber}
                onChange={(e) => setLevelNumber(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
              />
            </div>
            <div>
              <input
                type="number"
                step="0.01"
                placeholder="Percentage"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-[#1363DF] hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Saving to Database...' : 'Add Level'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* ======================================================== */}
      {/* CARD 2: Levels Table (matching Screenshot)               */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3.5 px-6">LEVEL</th>
                <th className="py-3.5 px-6">PERCENTAGE</th>
                <th className="py-3.5 px-6 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400 font-medium">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-slate-500" />
                      <span>Loading level settings from central database...</span>
                    </div>
                  </td>
                </tr>
              ) : levels.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400 font-medium">
                    No levels configured in database yet. Add Level 1 to get started.
                  </td>
                </tr>
              ) : (
                levels.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* LEVEL */}
                    <td className="py-3.5 px-6 font-bold text-slate-800 text-sm">
                      {item.level_number}
                    </td>

                    {/* PERCENTAGE */}
                    <td className="py-3.5 px-6 font-semibold text-slate-800 text-sm">
                      {item.percentage} %
                    </td>

                    {/* ACTION: Solid Red Delete Button */}
                    <td className="py-3.5 px-6 text-center">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id, item.level_number)}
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

export default AdminLevelSettingsView;
