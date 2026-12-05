import React, { useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  DollarSign
} from 'lucide-react';



import { api } from '../../services/api';

export interface SaleItem {
  id: string;
  user: string;
  product: string;
  saleValue: number;
  status: string;
  date: string;
}

export const SalesManagementView: React.FC = () => {
  const [sales, setSales] = useState<SaleItem[]>([]);
  const [userSuggestions, setUserSuggestions] = useState<string[]>([]);

  // Form states matching Screenshot 3
  const [selectedUser, setSelectedUser] = useState('');
  const [productName, setProductName] = useState('');
  const [saleValue, setSaleValue] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchLiveSales = async () => {
    try {
      const res = await api.admin.getSales();
      if (res.success && Array.isArray(res.data)) {
        const liveItems: SaleItem[] = res.data.map((s: any) => ({
          id: s.sale_code || `SL-${s.id}`,
          user: s.user_name,
          product: s.product_name,
          saleValue: Number(s.sale_value) || 0,
          status: s.status || 'Completed',
          date: new Date(s.created_at || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        }));
        setSales(liveItems);
        return;
      }
    } catch (err) {
      console.error('Failed to load sales from database:', err);
    }
  };

  React.useEffect(() => {
    fetchLiveSales();

    api.admin.getEmployees().then(res => {
      if (res.success && Array.isArray(res.data)) {
        setUserSuggestions(res.data.map((u: any) => `${u.name} (${u.phone || u.email})`));
      }
    }).catch(() => {});

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'sales') {
        fetchLiveSales();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedUser.trim()) {
      setFeedback({ type: 'error', message: 'Please select or enter a user.' });
      return;
    }
    if (!productName.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a product name.' });
      return;
    }
    const numVal = parseFloat(saleValue);
    if (isNaN(numVal) || numVal <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid numeric sale value.' });
      return;
    }

    try {
      const res = await api.admin.createSale({
        user_name: selectedUser.trim(),
        product_name: productName.trim(),
        sale_value: numVal,
      });

      await fetchLiveSales();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'sales' } }));

      setSelectedUser('');
      setProductName('');
      setSaleValue('');
      setFeedback({ type: 'success', message: `Sale created and saved to central database successfully!` });
    } catch (apiErr: any) {
      setFeedback({ type: 'error', message: apiErr.message || 'Failed to create sale.' });
    }

    setTimeout(() => setFeedback(null), 3000);
  };

  const handleDeleteSale = async (id: string) => {
    try {
      await api.admin.deleteSale(id);
      await fetchLiveSales();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'sales' } }));
    } catch (apiErr: any) {
      console.error('API deleteSale failed:', apiErr);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Banner Message */}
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
      {/* CARD 1: Add New Sale (matching Screenshot 3)              */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7">
        <h2 className="text-lg font-bold text-[#0A1D37] mb-5">
          Add New Sale
        </h2>

        <form onSubmit={handleAddSale} className="space-y-4">
          {/* User Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              User
            </label>
            <input
              type="text"
              list="users-list"
              placeholder="Select User"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
            />
            <datalist id="users-list">
              {userSuggestions.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>

          {/* Product Name Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Product Name
            </label>
            <input
              type="text"
              placeholder=""
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
            />
          </div>

          {/* Sale Value Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Sale Value
            </label>
            <input
              type="number"
              step="any"
              placeholder=""
              value={saleValue}
              onChange={(e) => setSaleValue(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:border-[#2EB85C] focus:ring-1 focus:ring-[#2EB85C] outline-none transition"
            />
          </div>

          {/* Green Submit Button matching Screenshot 3 */}
          <div className="pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#2EB85C] hover:bg-[#279B4E] text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Add Sale
            </button>
          </div>
        </form>
      </div>

      {/* ======================================================== */}
      {/* CARD 2: Sales List (matching Screenshot 3)                */}
      {/* ======================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
        <h2 className="text-lg font-bold text-[#0A1D37] mb-5">
          Sales List
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4 text-center">ACTION</th>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">USER</th>
                <th className="py-3 px-4">PRODUCT</th>
                <th className="py-3 px-4">SALE VALUE</th>
                <th className="py-3 px-4 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 font-medium">
                    No sales recorded yet. Use the form above to add a new sale.
                  </td>
                </tr>
              ) : (
                sales.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* ACTION */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteSale(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                          title="Delete sale"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    {/* ID */}
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {item.id}
                    </td>

                    {/* USER */}
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {item.user}
                    </td>

                    {/* PRODUCT */}
                    <td className="py-3 px-4 text-slate-700">
                      {item.product}
                    </td>

                    {/* SALE VALUE */}
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      ₹{item.saleValue.toLocaleString()}
                    </td>

                    {/* STATUS */}
                    <td className="py-3 px-4 text-center">
                      {item.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                          Completed
                        </span>
                      ) : item.status === 'Processing' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                          Processing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                          Pending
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

export default SalesManagementView;
