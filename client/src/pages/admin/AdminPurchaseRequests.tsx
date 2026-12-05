import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { ShoppingCart, CheckCircle2, Clock, Eye, Check, X, Search, Filter } from 'lucide-react';
import { api } from '../../services/api';

export interface PurchaseRequestRecord {
  id: string;
  orderNumber: string;
  user: string;
  product: string;
  quantity: number;
  totalPrice: number;
  status: 'Pending' | 'Approved' | 'Dispatched';
  orderDate: string;
}

export const AdminPurchaseRequests: React.FC = () => {
  const [orders, setOrders] = useState<PurchaseRequestRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Dispatched'>('All');
  const [notification, setNotification] = useState<string | null>(null);

  const fetchLiveOrders = async () => {
    try {
      const res = await api.admin.getPurchaseRequests();
      if (res.success && Array.isArray(res.data)) {
        const liveOrders: PurchaseRequestRecord[] = res.data.map((item: any) => ({
          id: String(item.id),
          orderNumber: item.order_number || `ORD-${item.id}`,
          user: item.user_name || 'Associate Member',
          product: item.product_name,
          quantity: Number(item.quantity) || 1,
          totalPrice: Number(item.total_price) || 0,
          status: item.status || 'Pending',
          orderDate: item.order_date
            ? new Date(item.order_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        }));
        setOrders(liveOrders);
        return;
      }
    } catch (err) {
      console.error('Failed to load purchase requests from database:', err);
    }
  };

  useEffect(() => {
    fetchLiveOrders();

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'purchase_requests') {
        fetchLiveOrders();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const filtered = orders.filter((o) => {
    const matchesSearch =
      o.user.toLowerCase().includes(search.toLowerCase()) ||
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.product.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleUpdateStatus = async (id: string, newStatus: 'Approved' | 'Dispatched') => {
    try {
      await api.admin.updatePurchaseRequestStatus(id, newStatus);
      await fetchLiveOrders();
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'purchase' } }));
      setNotification(`Order ${id} marked as ${newStatus}.`);
    } catch (err) {
      console.error('API update purchase status failed:', err);
    }
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <AdminLayout pageTitle="Purchase Requests">
      <div className="w-full space-y-6">
        {notification && (
          <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{notification}</span>
          </div>
        )}

        {/* Main Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 overflow-hidden">
          {/* Search & Filter Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <h2 className="text-lg font-bold text-[#0A1D37]">
              Hardware Purchase Requests Queue
            </h2>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search order or member..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:bg-white focus:border-[#1363DF] outline-none transition w-56 sm:w-64"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium focus:bg-white focus:border-[#1363DF] outline-none transition cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Dispatched">Dispatched</option>
              </select>
            </div>
          </div>

          {/* Orders Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-3 px-4">ORDER NO</th>
                  <th className="py-3 px-4">MEMBER</th>
                  <th className="py-3 px-4">PRODUCT</th>
                  <th className="py-3 px-4 text-center">QTY</th>
                  <th className="py-3 px-4">TOTAL</th>
                  <th className="py-3 px-4">DATE</th>
                  <th className="py-3 px-4 text-center">STATUS</th>
                  <th className="py-3 px-4 text-center">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                      No purchase requests found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{item.orderNumber}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{item.user}</td>
                      <td className="py-3.5 px-4 text-slate-700">{item.product}</td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800">{item.quantity}</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">₹{item.totalPrice.toLocaleString()}</td>
                      <td className="py-3.5 px-4 text-slate-500">{item.orderDate}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                            : item.status === 'Dispatched'
                            ? 'bg-blue-100 text-blue-700 border border-blue-200'
                            : 'bg-amber-100 text-amber-700 border border-amber-200'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {item.status === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'Approved')}
                            className="px-2.5 py-1 rounded-md bg-[#2EB85C] hover:bg-[#279B4E] text-white text-[11px] font-bold transition shadow-xs cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : item.status === 'Approved' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item.id, 'Dispatched')}
                            className="px-2.5 py-1 rounded-md bg-[#1363DF] hover:bg-blue-700 text-white text-[11px] font-bold transition shadow-xs cursor-pointer"
                          >
                            Dispatch
                          </button>
                        ) : (
                          <span className="text-slate-400 font-medium">Completed</span>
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
    </AdminLayout>
  );
};

export default AdminPurchaseRequests;
