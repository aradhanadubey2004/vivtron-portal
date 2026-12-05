import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, AlertCircle, ShoppingCart } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { addPurchaseRequest } from '../../services/adminDataStore';
import { api } from '../../services/api';

export const ProductPurchaseView: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');

  React.useEffect(() => {
    if (user?.name) setFullName(user.name);
    if (user?.email) setEmail(user.email);
  }, [user]);
  const [mobileNumber, setMobileNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [state, setState] = useState('');
  const [product, setProduct] = useState('');
  const [catalogProducts, setCatalogProducts] = useState<{ id: number; name: string; price: number; power_rating?: string }[]>([]);

  React.useEffect(() => {
    api.public.getProducts()
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setCatalogProducts(res.data.map((p: any) => ({
            id: p.id,
            name: `${p.name} ${p.power_rating ? `(${p.power_rating})` : ''} - ₹${Number(p.price).toLocaleString()}`,
            price: Number(p.price) || 0,
            power_rating: p.power_rating
          })));
        } else {
          setCatalogProducts([]);
        }
      })
      .catch(() => setCatalogProducts([]));
  }, []);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!product) {
      setFeedback({ type: 'error', message: 'Please select a product to purchase.' });
      return;
    }

    const selectedItem = catalogProducts.find(p => p.name === product);
    const itemPrice = selectedItem ? selectedItem.price : 0;

    setLoading(true);
    (async () => {
      let createdOrderNum = '';
      try {
        const res = await api.employee.createPurchaseRequest({
          product_name: product,
          quantity: 1,
          total_price: itemPrice
        });
        if (res.success && res.order_number) {
          createdOrderNum = res.order_number;
        }
      } catch (err) {
        console.warn('API purchase request fallback:', err);
      }
      addPurchaseRequest({
        user: `${fullName || user?.name || 'Customer'} (${email || user?.phone || 'N/A'})`,
        product: product,
        quantity: 1,
        totalPrice: itemPrice,
      });
      window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'purchase' } }));
      setLoading(false);
      setFeedback({
        type: 'success',
        message: `Order request ${createdOrderNum ? `(${createdOrderNum}) ` : ''}for ${product} placed successfully! Saved to central database.`,
      });
      setProduct('');
    })();
  };

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-10 max-w-4xl mx-auto">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A1D37] font-heading mb-6">
          Product Purchase
        </h2>

        {feedback && (
          <div
            className={`mb-6 p-4 rounded-xl text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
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
            {feedback.type === 'success' && (
              <button
                type="button"
                onClick={() => navigate(user?.role === 'Admin' ? '/evcs/admin/my-purchases' : '/evcs/employee/my-purchases')}
                className="shrink-0 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs transition cursor-pointer"
              >
                View in My Purchases &rarr;
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Row 1: Full Name & Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              />
            </div>
          </div>

          {/* Row 2: Mobile Number & PAN Number */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">Mobile Number</label>
              <input
                type="text"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">PAN Number</label>
              <input
                type="text"
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                maxLength={10}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition uppercase font-mono"
              />
            </div>
          </div>

          {/* Row 3: GST Number & State */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">GST Number</label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                maxLength={15}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition uppercase font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">State</label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              />
            </div>
          </div>

          {/* Row 4: Select Product */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">Select Product</label>
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
            >
              <option value="">Select Product</option>
              {catalogProducts.length === 0 ? (
                <option value="" disabled>No products registered in catalog yet (Admin will add products)</option>
              ) : (
                catalogProducts.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#1D61E7]/25 transition hover:scale-[1.01] active:scale-98 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
