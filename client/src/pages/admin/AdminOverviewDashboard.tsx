import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import {
  Users,
  FileText,
  CheckSquare,
  Coins,
  Banknote,
  Hourglass,
  TrendingUp,
  Zap,
  Package,
  Trophy,
  Gift,
  RefreshCw,
  ArrowUpRight
} from 'lucide-react';
import { api } from '../../services/api';
import { OverviewData } from '../../types';

export const AdminOverviewDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [overview, setOverview] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);

  const fetchOverviewData = async () => {
    try {
      const res = await api.admin.getOverview();
      if (res && res.success && res.data) {
        setOverview(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch central overview data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    fetchOverviewData();

    const handleDataChange = () => {
      fetchOverviewData();
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, []);

  const handleRefresh = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRefreshing(true);
    fetchOverviewData();
  };

  // Safe fallback values
  const totalMembers = overview?.totalMembers ?? 0;
  const pendingKyc = overview?.pendingKyc ?? 0;
  const approvedKyc = overview?.approvedKyc ?? 0;
  const totalIncome = overview?.totalIncome ?? 0;
  const totalWithdrawals = overview?.totalWithdrawals ?? 0;
  const pendingWithdrawals = overview?.pendingWithdrawals ?? 0;
  const totalSalesAmount = overview?.totalSalesAmount ?? 0;
  const operationalSales = overview?.operationalSales ?? 0;
  const pendingSales = overview?.pendingSales ?? 0;
  const totalRewards = overview?.totalRewards ?? 0;
  const paidRewards = overview?.paidRewards ?? 0;

  const latestSales = overview?.latestSales || [];
  const latestWithdrawals = overview?.latestWithdrawals || [];

  return (
    <AdminLayout hideHeaderTitle={true}>
      <div className="w-full space-y-6 max-w-7xl mx-auto font-sans pb-12">
        {/* ================= HERO BANNER MATCHING SCREENSHOT ================= */}
        <div className="rounded-[22px] bg-gradient-to-r from-[#0B2545] via-[#0D3663] to-[#09223F] p-6 sm:p-7 shadow-sm text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-white flex items-center gap-3">
              Admin Dashboard
              <button
                onClick={handleRefresh}
                title="Refresh Live Data"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-blue-200 hover:text-white transition cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/80 mt-1 font-medium">
              Welcome to Vivtron EVCS Administration Panel
            </p>
          </div>

          <div className="rounded-2xl bg-[#0D8A72]/20 border border-[#10B981]/40 px-5 py-2 text-center flex flex-col items-center justify-center shrink-0 min-w-[95px] shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              Status
            </span>
            <span className="text-sm font-black text-emerald-400">
              Online
            </span>
          </div>
        </div>

        {/* ================= ROW 1: 4 KPI CARDS MATCHING SCREENSHOT ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 1: Total Members */}
          <div
            onClick={() => navigate('/evcs/admin/employees')}
            title="Click to view Associate Member Management"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#0D8A72]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Total Members</span>
                <div className="text-3xl font-black text-[#0A1D37] tracking-tight mt-1">
                  {totalMembers}
                </div>
                <span className="text-xs font-bold text-emerald-600 mt-2 flex items-center gap-1 group-hover:underline">
                  Registered Members <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#EDE9FE] flex items-center justify-center text-[#7C3AED] shrink-0 group-hover:scale-105 transition-transform">
                <Users className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 2: Pending KYC */}
          <div
            onClick={() => navigate('/evcs/admin/kyc-management')}
            title="Click to review Pending KYC Submissions"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#F59E0B]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Pending KYC</span>
                <div className="text-3xl font-black text-[#F59E0B] tracking-tight mt-1">
                  {pendingKyc}
                </div>
                <span className="text-xs font-bold text-[#F59E0B] mt-2 flex items-center gap-1 group-hover:underline">
                  Waiting Approval <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#FEF3C7] flex items-center justify-center text-[#D97706] shrink-0 group-hover:scale-105 transition-transform">
                <FileText className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 3: Approved KYC */}
          <div
            onClick={() => navigate('/evcs/admin/kyc-management')}
            title="Click to view Approved KYC Members"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#10B981]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Approved KYC</span>
                <div className="text-3xl font-black text-[#10B981] tracking-tight mt-1">
                  {approvedKyc}
                </div>
                <span className="text-xs font-bold text-emerald-600 mt-2 flex items-center gap-1 group-hover:underline">
                  Verified Members <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#D1FAE5] flex items-center justify-center text-[#059669] shrink-0 group-hover:scale-105 transition-transform">
                <CheckSquare className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 4: Total Income */}
          <div
            onClick={() => navigate('/evcs/admin/income-history')}
            title="Click to view and manage Income History"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#0284C7]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Total Income</span>
                <div className="text-3xl font-black text-[#0A1D37] tracking-tight mt-1">
                  ₹{Number(totalIncome).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <span className="text-xs font-bold text-emerald-600 mt-2 flex items-center gap-1 group-hover:underline">
                  Total Earnings <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#DCFCE7] flex items-center justify-center text-[#16A34A] shrink-0 group-hover:scale-105 transition-transform">
                <Coins className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>
        </div>

        {/* ================= ROW 2: 4 KPI CARDS MATCHING SCREENSHOT ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 5: Total Withdrawals */}
          <div
            onClick={() => navigate('/evcs/admin/withdrawals-management')}
            title="Click to view Completed Withdrawals"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#E11D48]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Total Withdrawals</span>
                <div className="text-3xl font-black text-[#E11D48] tracking-tight mt-1">
                  ₹{Number(totalWithdrawals).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <span className="text-xs font-bold text-rose-600 mt-2 flex items-center gap-1 group-hover:underline">
                  Completed Withdrawals <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#FFE4E6] flex items-center justify-center text-[#E11D48] shrink-0 group-hover:scale-105 transition-transform">
                <Banknote className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 6: Pending Withdrawals */}
          <div
            onClick={() => navigate('/evcs/admin/withdrawals-management')}
            title="Click to review Pending Withdrawal Requests"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#F97316]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Pending Withdrawals</span>
                <div className="text-3xl font-black text-[#F97316] tracking-tight mt-1">
                  {pendingWithdrawals}
                </div>
                <span className="text-xs font-bold text-[#EA580C] mt-2 flex items-center gap-1 group-hover:underline">
                  Awaiting Payment <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#FFEDD5] flex items-center justify-center text-[#EA580C] shrink-0 group-hover:scale-105 transition-transform">
                <Hourglass className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 7: Total Sales Amount */}
          <div
            onClick={() => navigate('/evcs/admin/purchase-requests')}
            title="Click to view Total Sales & Purchase Requests"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#06B6D4]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Total Sales Amount</span>
                <div className="text-3xl font-black text-[#0284C7] tracking-tight mt-1">
                  ₹{Number(totalSalesAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <span className="text-xs font-bold text-[#0284C7] mt-2 flex items-center gap-1 group-hover:underline">
                  Overall Sales <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#E0F2FE] flex items-center justify-center text-[#0284C7] shrink-0 group-hover:scale-105 transition-transform">
                <TrendingUp className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 8: Operational Sales */}
          <div
            onClick={() => navigate('/evcs/admin/purchase-requests')}
            title="Click to view Approved & Dispatched Orders"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#6366F1]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Operational Sales</span>
                <div className="text-3xl font-black text-[#6366F1] tracking-tight mt-1">
                  {operationalSales}
                </div>
                <span className="text-xs font-bold text-[#6366F1] mt-2 flex items-center gap-1 group-hover:underline">
                  Operational Orders <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#EDE9FE] flex items-center justify-center text-[#6366F1] shrink-0 group-hover:scale-105 transition-transform">
                <Zap className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>
        </div>

        {/* ================= ROW 3: 3 KPI CARDS MATCHING SCREENSHOT ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {/* Card 9: Pending Sales */}
          <div
            onClick={() => navigate('/evcs/admin/purchase-requests')}
            title="Click to review Pending Purchase Requests"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#EC4899]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Pending Sales</span>
                <div className="text-3xl font-black text-[#EC4899] tracking-tight mt-1">
                  {pendingSales}
                </div>
                <span className="text-xs font-bold text-[#EC4899] mt-2 flex items-center gap-1 group-hover:underline">
                  Pending Orders <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#FCE7F3] flex items-center justify-center text-[#EC4899] shrink-0 group-hover:scale-105 transition-transform">
                <Package className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 10: Total Rewards */}
          <div
            onClick={() => navigate('/evcs/admin/reward-settings')}
            title="Click to view Reward Settings"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#14B8A6]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Total Rewards</span>
                <div className="text-3xl font-black text-[#14B8A6] tracking-tight mt-1">
                  {totalRewards}
                </div>
                <span className="text-xs font-bold text-[#14B8A6] mt-2 flex items-center gap-1 group-hover:underline">
                  Earned Rewards <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#CCFBF1] flex items-center justify-center text-[#0D9488] shrink-0 group-hover:scale-105 transition-transform">
                <Trophy className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>

          {/* Card 11: Paid Rewards */}
          <div
            onClick={() => navigate('/evcs/admin/rewards')}
            title="Click to view Rewards Management"
            className="rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_2px_10px_rgba(0,0,0,0.03)] p-5 relative overflow-hidden flex flex-col justify-between hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <div className="absolute top-0 inset-x-5 h-[3px] rounded-t-full bg-[#84CC16]"></div>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs text-slate-500 font-medium block">Paid Rewards</span>
                <div className="text-3xl font-black text-[#65A30D] tracking-tight mt-1">
                  {paidRewards}
                </div>
                <span className="text-xs font-bold text-[#65A30D] mt-2 flex items-center gap-1 group-hover:underline">
                  Successfully Paid <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </div>
              <div className="w-12 h-12 rounded-full bg-[#ECFCCB] flex items-center justify-center text-[#65A30D] shrink-0 group-hover:scale-105 transition-transform">
                <Gift className="w-6 h-6 stroke-[2.2]" />
              </div>
            </div>
          </div>
        </div>

        {/* ================= TABLE 1: LATEST SALES ================= */}
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-[#0C2B54] via-[#0E3D6B] to-[#0D8A72] text-white px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-base tracking-tight font-heading">
                Latest Sales
              </h2>
              <p className="text-xs text-blue-100/70 font-medium mt-0.5">
                Recent orders & product purchase transactions
              </p>
            </div>
            <button
              onClick={() => navigate('/evcs/admin/purchase-requests')}
              className="text-xs font-bold text-emerald-300 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer"
            >
              View in Purchase Requests <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">ID</th>
                  <th className="py-3 px-6">USER ID</th>
                  <th className="py-3 px-6">AMOUNT</th>
                  <th className="py-3 px-6 text-right">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {latestSales.length > 0 ? (
                  latestSales.map((sale: any) => (
                    <tr
                      key={sale.id}
                      onClick={() => navigate('/evcs/admin/purchase-requests')}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 font-mono font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                        {sale.id}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-slate-700">
                        {sale.user}
                      </td>
                      <td className="py-3.5 px-6 font-black text-slate-900 font-sans">
                        ₹{Number(sale.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${
                            sale.status === 'Completed' || sale.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : sale.status === 'Dispatched'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {sale.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-400 font-medium">
                      No sales records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= TABLE 2: LATEST WITHDRAWALS ================= */}
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-[#0C2B54] via-[#0E3D6B] to-[#0D8A72] text-white px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-base tracking-tight font-heading">
                Latest Withdrawals
              </h2>
              <p className="text-xs text-blue-100/70 font-medium mt-0.5">
                Recent payout requests from associate members
              </p>
            </div>
            <button
              onClick={() => navigate('/evcs/admin/withdrawals-management')}
              className="text-xs font-bold text-emerald-300 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer"
            >
              View in Withdrawals <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">ID</th>
                  <th className="py-3 px-6">USER ID</th>
                  <th className="py-3 px-6">AMOUNT</th>
                  <th className="py-3 px-6 text-right">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {latestWithdrawals.length > 0 ? (
                  latestWithdrawals.map((w: any) => (
                    <tr
                      key={w.id}
                      onClick={() => navigate('/evcs/admin/withdrawals-management')}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 font-mono font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                        {w.id}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-slate-700">
                        {w.user}
                      </td>
                      <td className="py-3.5 px-6 font-black text-slate-900 font-sans">
                        ₹{Number(w.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${
                            w.status === 'Approved' || w.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : w.status === 'Rejected'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-400 font-medium">
                      No withdrawal records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
