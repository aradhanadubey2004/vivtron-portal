import React, { useState, useEffect } from 'react';
import { ShoppingBag, ArrowRight, RefreshCw, Clock, CheckCircle2, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const MyPurchasesView: React.FC<{ isAdmin?: boolean }> = ({ isAdmin = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const res = await api.employee.getPurchaseRequests();
      if (res.success && Array.isArray(res.data)) {
        setPurchases(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch user purchases:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'purchase_requests') {
        fetchPurchases();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const purchasePageUrl = isAdmin ? '/evcs/admin/product-purchase' : '/evcs/employee/product-purchase';

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-10 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A1D37] font-heading">
              My Purchases
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Track your ordered charging stations, products, and live fulfillment status.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchPurchases}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={() => navigate(purchasePageUrl)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] text-white text-xs font-bold transition shadow-sm cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>New Purchase</span>
            </button>
          </div>
        </div>

        {/* Table Matching Screenshot */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EBF3FB] text-[11px] font-bold text-[#0A264D] uppercase tracking-wider font-mono border-b border-slate-200">
                <th className="py-3 px-4">ORDER NO</th>
                <th className="py-3 px-4">PRODUCT</th>
                <th className="py-3 px-4">AMOUNT</th>
                <th className="py-3 px-4">PAYMENT</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4">DATE</th>
              </tr>
            </thead>
            <tbody>
              {loading && purchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-medium">
                    <div className="flex items-center justify-center gap-2 text-xs">
                      <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Loading your purchase history...</span>
                    </div>
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-medium text-sm">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                      <div className="font-bold text-slate-800 text-base">No Purchases Found</div>
                      <p className="text-xs text-slate-500">
                        You have not placed any product orders yet. Submit an order from Product Purchase to view your orders here.
                      </p>
                      <button
                        onClick={() => navigate(purchasePageUrl)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] text-white text-xs font-bold transition shadow-sm cursor-pointer"
                      >
                        <span>Browse Products</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                purchases.map((p) => {
                  const status = p.status || 'Pending';
                  const dateStr = p.order_date
                    ? new Date(p.order_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                    : 'Recent';

                  return (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">
                        {p.order_number || `ORD-${p.id}`}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        <div>{p.product_name}</div>
                        {p.quantity > 1 && (
                          <span className="text-[10px] text-slate-500">Qty: {p.quantity}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        ₹{Number(p.total_price || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        Invoice / Order
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : status === 'Dispatched'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {status === 'Approved' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          {status === 'Dispatched' && <Truck className="w-3 h-3 text-blue-600" />}
                          {status === 'Pending' && <Clock className="w-3 h-3 text-amber-600" />}
                          <span>{status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">{dateStr}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
