import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Clock, CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { addBankRecord } from '../../services/adminDataStore';
import { api } from '../../services/api';

export const BankDetailsView: React.FC = () => {
  const { user } = useAuth();
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [currentStatus, setCurrentStatus] = useState<'pending' | 'approved' | 'rejected' | null>(null);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchExistingBankDetails = async () => {
      try {
        const res = await api.employee.getBankDetails();
        if (isMounted && res.success && res.data) {
          setAccountHolder(res.data.account_holder || '');
          setBankName(res.data.bank_name || '');
          setAccountNumber(res.data.account_number || '');
          setIfscCode(res.data.ifsc_code || '');
          setCurrentStatus(res.data.status || 'pending');
        }
      } catch (err) {
        console.warn('Could not fetch existing bank details from server:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchExistingBankDetails();
    return () => { isMounted = false; };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!accountHolder.trim() || !bankName.trim() || !accountNumber.trim() || !ifscCode.trim()) {
      setFeedback({ type: 'error', message: 'All fields are required.' });
      return;
    }

    if (accountNumber.trim().length < 8) {
      setFeedback({ type: 'error', message: 'Please enter a valid Account Number (min 8 digits).' });
      return;
    }

    if (ifscCode.trim().length !== 11) {
      setFeedback({ type: 'error', message: 'IFSC Code must be exactly 11 characters (e.g. HDFC0001234).' });
      return;
    }

    setSaving(true);
    try {
      // 1. Save directly into live backend database
      await api.employee.saveBankDetails({
        account_holder: accountHolder.trim(),
        bank_name: bankName.trim(),
        account_number: accountNumber.trim(),
        ifsc_code: ifscCode.trim().toUpperCase(),
      });

      // 2. Sync local adminDataStore for multi-tab responsive updates
      addBankRecord({
        accountHolder: accountHolder.trim(),
        bank: bankName.trim(),
        accountNo: accountNumber.trim(),
        ifsc: ifscCode.trim(),
        user: user?.name ? `${user.name} (${user.email || user.phone || 'N/A'})` : 'Associate Member',
      });

      setCurrentStatus('pending');
      setFeedback({
        type: 'success',
        message: 'Bank details saved and submitted to Bank Approval Requests in Admin Panel successfully!',
      });
    } catch (err: any) {
      console.error('Failed to save bank details:', err);
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to submit bank details to server.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full pt-4">
      {/* Centered Main Card Matching User Screenshot */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-10 max-w-2xl mx-auto">
        {/* Status Badge banner if already submitted */}
        {currentStatus && (
          <div className="mb-6 p-4 rounded-xl flex items-center justify-between border bg-slate-50 border-slate-200">
            <div className="flex items-center gap-2.5">
              {currentStatus === 'approved' && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Bank Account Approved</span>
                </div>
              )}
              {currentStatus === 'pending' && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pending Admin Verification</span>
                </div>
              )}
              {currentStatus === 'rejected' && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold">
                  <XCircle className="w-3.5 h-3.5 text-red-600" />
                  <span>Account Rejected (Please re-verify details)</span>
                </div>
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-500">Live Central DB</span>
          </div>
        )}

        {feedback && (
          <div
            className={`mb-6 p-4 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* Account Holder Name */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Account Holder Name
            </label>
            <input
              type="text"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
            />
          </div>

          {/* Bank Name */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Bank Name
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
            />
          </div>

          {/* Account Number */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              Account Number
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition font-mono"
            />
          </div>

          {/* IFSC Code */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              IFSC Code
            </label>
            <input
              type="text"
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
              maxLength={11}
              className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition uppercase font-mono"
            />
          </div>

          {/* Save Bank Details Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] active:bg-[#1044A5] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#1D61E7]/25 transition hover:scale-[1.01] active:scale-98 cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Bank Details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BankDetailsView;
