import React, { useState } from 'react';
import { Gift, Trash2, Eye, Plus, CheckCircle2, AlertCircle } from 'lucide-react';

interface UserReward {
  id: string;
  user: string;
  rank: string;
  rewardAmount: number;
  status: 'Claimed' | 'Pending' | 'Approved';
  date: string;
}

const initialUserRewards: UserReward[] = [
  // Keeping initial empty state or sample rewards with toggle to see 'No Rewards Found' exactly as Screenshot 1
];

export const AdminRewardsView: React.FC = () => {
  const [rewards, setRewards] = useState<UserReward[]>(initialUserRewards);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState('');
  const [newRank, setNewRank] = useState('Gold Director');
  const [newAmount, setNewAmount] = useState('');

  const handleAddReward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser || !newAmount) return;
    const item: UserReward = {
      id: `RWD-${Math.floor(100 + Math.random() * 900)}`,
      user: newUser,
      rank: newRank,
      rewardAmount: parseFloat(newAmount),
      status: 'Pending',
      date: new Date().toLocaleDateString('en-GB'),
    };
    setRewards([item, ...rewards]);
    setNewUser('');
    setNewAmount('');
    setShowAddModal(false);
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl sm:text-2xl font-bold text-[#0A1D37]">
          Reward Management
        </h1>
        <button
          onClick={() => setShowAddModal(!showAddModal)}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Assign Reward</span>
        </button>
      </div>

      {showAddModal && (
        <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-150">
          <h3 className="text-sm font-bold text-[#0A1D37] mb-4">Manual Reward Allocation</h3>
          <form onSubmit={handleAddReward} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="User Name / Email"
              value={newUser}
              onChange={(e) => setNewUser(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <select
              value={newRank}
              onChange={(e) => setNewRank(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            >
              <option value="Silver Associate">Silver Associate</option>
              <option value="Gold Director">Gold Director</option>
              <option value="Platinum Leader">Platinum Leader</option>
              <option value="Diamond Ambassador">Diamond Ambassador</option>
            </select>
            <input
              type="number"
              placeholder="Reward Amount (₹)"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#2EB85C] hover:bg-[#279B4E] text-white text-xs font-bold"
              >
                Submit Reward
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Card: User Rewards matching Screenshot 1 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        <h2 className="text-lg font-bold text-[#0A1D37] mb-5">
          User Rewards
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">USER</th>
                <th className="py-3 px-4">RANK</th>
                <th className="py-3 px-4">REWARD AMOUNT</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rewards.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-medium">
                    No Rewards Found
                  </td>
                </tr>
              ) : (
                rewards.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{r.id}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{r.user}</td>
                    <td className="py-3.5 px-4">{r.rank}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-600">
                      ₹{r.rewardAmount.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => setRewards(rewards.filter((i) => i.id !== r.id))}
                        className="text-red-500 hover:text-red-700 p-1"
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

export default AdminRewardsView;
