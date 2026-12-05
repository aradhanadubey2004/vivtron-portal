import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { KYCVerificationView } from '../../components/dashboard/KYCVerificationView';
import { BankDetailsView } from '../../components/dashboard/BankDetailsView';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { OverviewData, ChargingStation, User } from '../../types';
import { getUserReferralId, maskPhoneOrReferral } from '../../utils/referral';
import {
  Users,
  BatteryCharging,
  Package,
  Activity,
  Zap,
  TrendingUp,
  Plus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Coins,
  Wallet,
  Trophy,
  GitFork,
  Landmark,
  ExternalLink,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Target,
  Gift,
  BarChart2,
  Mail,
  Phone
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<OverviewData | null>(null);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'stations' | 'team' | 'finance' | 'tree' | 'kyc'>('stations');

  // Copy feedback states
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Search filter
  const [searchTerm, setSearchTerm] = useState('');

  const rootSponsorId = user?.employee_id || 'VT000001';
  const referralCode = getUserReferralId(user, rootSponsorId);
  const referralOrigin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://vivtronevcs.com';
  const referralLink = `${referralOrigin}/register?ref=${referralCode}`;
  const companyName = user?.name || 'Navodaya Growth Private limited';

  // Associate Members: all non-admin registered users
  const isAssociateMember = (u: User) => {
    if (u.role === 'Admin' || u.employee_id === 'VT000001') return false;
    return true;
  };

  // Clean list of all Associate Members
  const associateMembers = React.useMemo(() => {
    return employees.filter(isAssociateMember);
  }, [employees]);

  // Direct Referrals to Admin (sponsor_code VT000001)
  const directReferralsCount = React.useMemo(() => {
    return associateMembers.filter(
      (e) => (e.sponsor_code || 'VT000001').trim().toUpperCase() === rootSponsorId.trim().toUpperCase()
    ).length;
  }, [associateMembers, rootSponsorId]);

  // Overall downline network team size under Admin
  const totalAssociateTeamCount = associateMembers.length;

  // Team Tree tab states
  const [treeSearchQuery, setTreeSearchQuery] = useState('');
  const [treeLevelFilter, setTreeLevelFilter] = useState<string>('All');

  // Calculate hierarchical downline levels starting from Root Sponsor (Level 0)
  const { treeMembers, maxTreeDepth, availableLevels, levelCounts } = React.useMemo(() => {
    const rootId = (rootSponsorId || 'VT000001').trim().toUpperCase();
    const cleanMembers = associateMembers || [];

    const memberMap = new Map<string, User>();
    cleanMembers.forEach((m) => {
      if (m.employee_id) {
        memberMap.set(m.employee_id.trim().toUpperCase(), m);
      }
    });

    const levelMap = new Map<string, number>();
    levelMap.set(rootId, 0);

    // Iteratively resolve levels (up to 25 levels deep)
    let changed = true;
    let iteration = 0;
    while (changed && iteration < 25) {
      changed = false;
      iteration++;
      for (const m of cleanMembers) {
        const mId = (m.employee_id || '').trim().toUpperCase();
        if (levelMap.has(mId)) continue;

        const sId = (m.sponsor_code || rootId).trim().toUpperCase();
        if (levelMap.has(sId)) {
          levelMap.set(mId, levelMap.get(sId)! + 1);
          changed = true;
        }
      }
    }

    // Default unmapped members to level 1
    for (const m of cleanMembers) {
      const mId = (m.employee_id || '').trim().toUpperCase();
      if (!levelMap.has(mId)) {
        levelMap.set(mId, 1);
      }
    }

    // Count direct referrals for each member
    const directCountMap = new Map<string, number>();
    cleanMembers.forEach((m) => {
      const sId = (m.sponsor_code || rootId).trim().toUpperCase();
      directCountMap.set(sId, (directCountMap.get(sId) || 0) + 1);
    });

    // Compute downline team size map
    const computeSubtreeSize = (id: string, visited = new Set<string>()): number => {
      if (visited.has(id)) return 0;
      visited.add(id);
      let count = 0;
      for (const m of cleanMembers) {
        if ((m.sponsor_code || '').trim().toUpperCase() === id) {
          count += 1 + computeSubtreeSize((m.employee_id || '').trim().toUpperCase(), visited);
        }
      }
      return count;
    };

    const teamSizeMap = new Map<string, number>();
    cleanMembers.forEach((m) => {
      const mId = (m.employee_id || '').trim().toUpperCase();
      teamSizeMap.set(mId, computeSubtreeSize(mId));
    });

    const enrichedList = cleanMembers.map((m) => {
      const mId = (m.employee_id || '').trim().toUpperCase();
      const sId = (m.sponsor_code || rootId).trim().toUpperCase();
      const level = levelMap.get(mId) || 1;

      let sponsorName = 'Navodaya Growth Private limited';
      let sponsorReferralId = m.sponsor_code || referralCode;
      if (sId === rootId) {
        sponsorName = companyName || 'Company Root Admin';
        sponsorReferralId = referralCode;
      } else if (memberMap.has(sId)) {
        const spMember = memberMap.get(sId)!;
        sponsorName = spMember.name;
        sponsorReferralId = getUserReferralId(spMember, spMember.phone || '');
      } else if (m.sponsor_code) {
        sponsorName = m.sponsor_code;
      }

      const initials = m.name
        ? m.name.split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
        : 'VT';

      return {
        ...m,
        level,
        sponsorName,
        sponsorReferralId,
        directCount: directCountMap.get(mId) || 0,
        teamSize: teamSizeMap.get(mId) || 0,
        initials: initials || 'VT'
      };
    });

    // Sort by level ascending, then by joined date descending
    enrichedList.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });

    const levelsSet = new Set<number>();
    const levelCountsMap: Record<number, number> = {};
    enrichedList.forEach((m) => {
      levelsSet.add(m.level);
      levelCountsMap[m.level] = (levelCountsMap[m.level] || 0) + 1;
    });
    const availableLevels = Array.from(levelsSet).sort((a, b) => a - b);
    const maxTreeDepth = availableLevels.length > 0 ? Math.max(...availableLevels) : 1;

    return {
      treeMembers: enrichedList,
      maxTreeDepth,
      availableLevels,
      levelCounts: levelCountsMap
    };
  }, [associateMembers, rootSponsorId, referralCode, companyName]);

  // Filtered downline list based on level filter & search query
  const filteredTreeMembers = React.useMemo(() => {
    return treeMembers.filter((m) => {
      if (treeLevelFilter !== 'All') {
        const lvlNum = parseInt(treeLevelFilter.replace('Level ', ''), 10);
        if (!isNaN(lvlNum) && m.level !== lvlNum) {
          return false;
        }
      }

      if (treeSearchQuery.trim()) {
        const q = treeSearchQuery.trim().toLowerCase();
        const matchName = (m.name || '').toLowerCase().includes(q);
        const matchSponsorName = (m.sponsorName || '').toLowerCase().includes(q);
        const matchLevel = `level ${m.level}`.includes(q);
        if (m.level === 1) {
          const matchEmail = (m.email || '').toLowerCase().includes(q);
          const matchPhone = (m.phone || '').toLowerCase().includes(q);
          const matchSponsor = (m.sponsorReferralId || '').toLowerCase().includes(q);
          return matchName || matchEmail || matchPhone || matchSponsor || matchSponsorName || matchLevel;
        }
        const matchMaskedPhone = maskPhoneOrReferral(m.phone).toLowerCase().includes(q);
        const matchMaskedSponsor = maskPhoneOrReferral(m.sponsorReferralId).toLowerCase().includes(q);
        return matchName || matchSponsorName || matchMaskedPhone || matchMaskedSponsor || matchLevel;
      }

      return true;
    });
  }, [treeMembers, treeLevelFilter, treeSearchQuery]);

  const fetchData = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const [overviewRes, stationsRes, employeesRes] = await Promise.all([
        api.admin.getOverview().catch(() => ({ success: false, data: null })),
        api.admin.getStations().catch(() => ({ success: false, data: [] })),
        api.admin.getEmployees().catch(() => ({ success: false, data: [] })),
      ]);

      if (overviewRes.success && overviewRes.data) {
        setData(overviewRes.data);
      }
      if (stationsRes.success && stationsRes.data) {
        setStations(stationsRes.data);
      }
      if (employeesRes.success && employeesRes.data) {
        setEmployees(employeesRes.data);
      }
    } catch (err) {
      console.error('Failed to load admin overview', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchData();

    // Auto-refresh every 8 seconds and on window focus so new registrations appear live on dashboard
    const onFocus = () => { if (active) fetchData(false); };
    window.addEventListener('focus', onFocus);
    const interval = setInterval(() => { if (active) fetchData(false); }, 8000);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, []);

  const handleToggleMemberStatus = async (id: number) => {
    try {
      const res = await api.admin.toggleEmployeeStatus(id);
      if (res.success) {
        await fetchData(false);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to toggle account status.');
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(referralCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const filteredStations = stations.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.station_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.city.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto font-sans">
        {/* ROW 1: THE TWO HERO CARDS MATCHING REFERENCE SCREENSHOT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CARD 1 (LEFT): WELCOME HERO BANNER */}
          <div className="lg:col-span-7 rounded-[26px] bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between border-l-4 border-l-[#2EB85C]">
            {/* Watermark Logo in background */}
            <img
              src="/images/vivtron-ve-logo.png"
              alt="Vivtron Watermark"
              className="absolute -right-4 -bottom-6 w-52 h-auto opacity-[0.06] pointer-events-none select-none"
            />

            <div className="space-y-3 relative z-10">
              <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest font-sans">
                DASHBOARD
              </span>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#0A1D37] font-sans leading-tight tracking-tight">
                Welcome, <br />
                <span className="text-[#2EB85C] block mt-0.5">{companyName}</span>
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 font-bold font-sans">
                Welcome back! Have a productive day.
              </p>
            </div>

            {/* Bottom Row inside Welcome Card */}
            <div className="pt-6 sm:pt-8 mt-6 border-t border-slate-100 flex items-center justify-between gap-4 relative z-10">
              <div>
                <span className="text-[11px] font-bold text-slate-500 block mb-0.5 font-sans">Wallet</span>
                <span className="text-xl sm:text-2xl font-black text-[#0A1D37] font-sans">
                  ₹0.00
                </span>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-bold text-slate-500 block mb-0.5 font-sans">Rank</span>
                <span className="text-sm sm:text-base font-extrabold text-[#2EB85C] bg-[#EAF3E5] px-3.5 py-1 rounded-full border border-[#2EB85C]/30 font-sans shadow-2xs">
                  Pre Sales Executive
                </span>
              </div>
            </div>
          </div>

          {/* CARD 2 (RIGHT): REFERRAL DETAILS CARD */}
          <div className="lg:col-span-5 rounded-[26px] bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 flex flex-col justify-between font-sans">
            <div>
              {/* Header with Active Pill */}
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg sm:text-xl font-black text-[#0A1D37] font-sans">
                  Referral Details
                </h3>
                <span className="px-3 py-0.5 rounded-full bg-[#EAF3E5] text-[#2EB85C] text-xs font-black font-sans tracking-wide">
                  Active
                </span>
              </div>

              {/* Referral Code Row */}
              <div className="mb-4">
                <span className="text-xs text-slate-500 block mb-1 font-bold font-sans">Referral ID (Mobile No.)</span>
                <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                  <span className="text-xl sm:text-2xl font-black text-[#0A1D37] font-sans tracking-wide">
                    {referralCode}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="px-4 py-2 rounded-xl bg-[#081E3E] hover:bg-[#06152B] hover:shadow-lg hover:shadow-[#081E3E]/30 text-white text-xs font-black transition-all duration-200 hover:scale-105 hover:-translate-y-0.5 active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs font-sans"
                  >
                    {codeCopied ? <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{codeCopied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>

              {/* Referral Link Row */}
              <div className="mb-5">
                <span className="text-xs text-slate-500 block mb-1 font-bold font-sans">Referral Link</span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans font-bold text-slate-700 truncate select-all focus-within:border-[#2EB85C]">
                    {referralLink}
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2 rounded-xl bg-[#2EB85C] hover:bg-[#28A745] hover:shadow-lg hover:shadow-[#2EB85C]/40 text-white text-xs font-black transition-all duration-200 hover:scale-105 hover:-translate-y-0.5 active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 font-sans"
                  >
                    {linkCopied ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{linkCopied ? 'Done' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Stats Row */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-center font-sans">
              <div>
                <span className="text-xs text-slate-600 font-bold block font-sans">Direct Referrals</span>
                <span className="text-2xl sm:text-3xl font-black text-[#2EB85C] font-sans mt-0.5 block">
                  {directReferralsCount}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-600 font-bold block font-sans">Team Size</span>
                <span className="text-2xl sm:text-3xl font-black text-[#0A1D37] font-sans mt-0.5 block">
                  {totalAssociateTeamCount}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 2: THE 6 METRIC STATS CARDS MATCHING REFERENCE SCREENSHOT 3 & 4 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 font-sans">
          {/* Stat 1: Total Income */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1 font-sans">
                Total Income
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#0A1D37] font-sans tracking-tight">
                ₹0
              </div>
              <span className="text-xs font-bold text-slate-600 mt-1 block font-sans">
                Total Earnings
              </span>
            </div>

            {/* 3D Money Bag Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 via-amber-500/10 to-amber-600/20 border border-amber-500/20 flex items-center justify-center text-amber-500 shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Coins className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 2: Wallet Balance */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1 font-sans">
                Wallet Balance
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#0A1D37] font-sans tracking-tight">
                ₹0
              </div>
              <span className="text-xs font-extrabold text-[#2EB85C] mt-1 block font-sans">
                Available Balance
              </span>
            </div>

            {/* 3D Wallet / Purse Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400/20 via-emerald-500/10 to-emerald-600/20 border border-emerald-500/20 flex items-center justify-center text-[#2EB85C] shadow-inner group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300">
              <Wallet className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 3: Current Rank */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1 font-sans">
                Current Rank
              </span>
              <div className="text-xl sm:text-2xl font-black text-[#0A1D37] font-sans truncate max-w-[170px] tracking-tight">
                Pre Sales Executive
              </div>
              <span className="text-xs font-extrabold text-[#2EB85C] mt-1 block font-sans">
                Active Rank
              </span>
            </div>

            {/* 3D Trophy Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-400/20 via-amber-400/15 to-yellow-600/20 border border-yellow-500/20 flex items-center justify-center text-yellow-600 shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Trophy className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 4: Operational Sales */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1 font-sans">
                Operational Sales
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#0A1D37] font-sans tracking-tight">
                0
              </div>
              <span className="text-xs font-bold text-slate-600 mt-1 block font-sans">
                Monthly Sales
              </span>
            </div>

            {/* 3D Chart Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400/20 via-blue-500/10 to-indigo-600/20 border border-blue-500/20 flex items-center justify-center text-[#1E60D5] shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <BarChart2 className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 5: Referral Points */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1 font-sans">
                Referral Points
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#0A1D37] font-sans tracking-tight">
                0
              </div>
              <span className="text-xs font-bold text-slate-600 mt-1 block font-sans">
                Total Points
              </span>
            </div>

            {/* 3D Target Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-400/20 via-rose-500/10 to-purple-600/20 border border-rose-500/20 flex items-center justify-center text-rose-500 shadow-inner group-hover:scale-110 group-hover:rotate-12 transition-transform duration-300">
              <Target className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 6: Reward Card */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default font-sans">
            <div>
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-0.5 font-sans">
                Reward
              </span>
              <div className="text-lg sm:text-xl font-black text-amber-600 font-sans tracking-tight">
                No Reward
              </div>
              <div className="text-[11px] text-slate-600 font-bold space-y-0.5 mt-1 font-sans">
                <div>Self Sales: <strong className="text-slate-900 font-black">0</strong></div>
                <div>Team Business: <strong className="text-slate-900 font-black">0</strong></div>
                <div>Total Business: <strong className="text-slate-900 font-black">0</strong></div>
              </div>
              <span className="text-xs font-black text-amber-600 mt-1.5 block font-sans">
                Rank Achievement
              </span>
            </div>

            {/* 3D Gift Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 via-orange-500/10 to-amber-600/20 border border-amber-500/20 flex items-center justify-center text-amber-500 shadow-inner group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300 self-start">
              <Gift className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>
        </div>

        {/* ROW 3: RECENT JOINING MEMBERS TABLE MATCHING REFERENCE SCREENSHOT 1 & 2 */}
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden font-sans">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-white border-b border-slate-200/80 text-slate-500 font-extrabold uppercase tracking-wider text-xs font-sans">
                <tr>
                  <th className="py-4 px-6 sm:px-8">NAME</th>
                  <th className="py-4 px-6 sm:px-8">REFERRAL CODE</th>
                  <th className="py-4 px-6 sm:px-8">JOINING DATE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-bold font-sans">
                {treeMembers.length > 0 ? (
                  [...treeMembers]
                    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
                    .slice(0, 4)
                    .map((member) => {
                      const rawRef = getUserReferralId(member, member.phone || '-');
                      return (
                        <tr key={member.id || member.employee_id} className="hover:bg-slate-50/70 transition">
                          <td className="py-4 px-6 sm:px-8 font-extrabold text-[#0A1D37] text-sm font-sans">
                            {member.name}
                          </td>
                          <td className="py-4 px-6 sm:px-8 font-black text-[#2EB85C] text-sm font-sans tracking-wide">
                            {member.level === 1 ? rawRef : maskPhoneOrReferral(rawRef)}
                          </td>
                          <td className="py-4 px-6 sm:px-8 text-slate-700 text-xs font-bold font-sans tracking-normal">
                            {member.created_at ? new Date(member.created_at).toLocaleDateString('en-GB') : '-'}
                          </td>
                        </tr>
                      );
                    })
                ) : (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-xs text-slate-400 font-medium">
                      No recent joining members found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ROW 4: RECENT INCOME CARD MATCHING REFERENCE SCREENSHOT 1 & 2 */}
        <div className="rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden bg-white font-sans">
          {/* Blue to Green Gradient Banner Header */}
          <div className="bg-gradient-to-r from-[#082B59] via-[#0E4C7A] to-[#2EB85C] px-6 sm:px-8 py-4.5 flex items-center justify-between text-white">
            <h3 className="text-base sm:text-lg font-black font-sans text-white tracking-wide">
              Recent Income
            </h3>
          </div>

          {/* Inner Table Card */}
          <div className="p-4 sm:p-6 bg-slate-50/30 font-sans">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
              <div className="grid grid-cols-3 px-6 py-3 bg-slate-50 border-b border-slate-200 text-xs font-black text-slate-500 uppercase tracking-wider font-sans">
                <div>AMOUNT</div>
                <div className="text-center">TYPE</div>
                <div className="text-right">DATE</div>
              </div>
              <div className="py-10 text-center text-sm font-black text-[#0A1D37] font-sans">
                No Income Found
              </div>
            </div>
          </div>
        </div>

        {/* ROW 5: RECENT WITHDRAWALS CARD MATCHING REFERENCE SCREENSHOT 1 & 2 */}
        <div className="rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden bg-white font-sans">
          {/* Blue to Green Gradient Banner Header */}
          <div className="bg-gradient-to-r from-[#082B59] via-[#0E4C7A] to-[#2EB85C] px-6 sm:px-8 py-4.5 flex items-center justify-between text-white">
            <h3 className="text-base sm:text-lg font-black font-sans text-white tracking-wide">
              Recent Withdrawals
            </h3>
          </div>

          {/* Inner Table Card */}
          <div className="p-4 sm:p-6 bg-slate-50/30 font-sans">
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
              <div className="grid grid-cols-3 px-6 py-3 bg-slate-50 border-b border-slate-200 text-xs font-black text-slate-500 uppercase tracking-wider font-sans">
                <div>AMOUNT</div>
                <div className="text-center">STATUS</div>
                <div className="text-right">DATE</div>
              </div>
              <div className="py-10 text-center text-sm font-black text-[#0A1D37] font-sans">
                No Withdrawals Found
              </div>
            </div>
          </div>
        </div>

        {/* ROW 3: DETAILED OPERATIONAL WORKSPACE TABS */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          {/* Tab Navigation Bar */}
          <div className="border-b border-slate-200 px-6 pt-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
              <button
                onClick={() => setActiveTab('stations')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 cursor-pointer ${activeTab === 'stations'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#2EB85C]" />
                <span>Charging Stations ({stations.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('team')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 cursor-pointer ${activeTab === 'team'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>My Team & Associates ({associateMembers.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('finance')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 cursor-pointer ${activeTab === 'finance'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Income & Payouts</span>
              </button>

              <button
                onClick={() => setActiveTab('tree')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 cursor-pointer ${activeTab === 'tree'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <GitFork className="w-3.5 h-3.5 text-emerald-400" />
                <span>Team Tree ({associateMembers.length} Members)</span>
              </button>

              <button
                onClick={() => setActiveTab('kyc')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 cursor-pointer ${activeTab === 'kyc'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                <span>KYC Verification Desk</span>
              </button>
            </div>

            {/* Right Action */}
            <button
              onClick={() => {
                if (activeTab === 'tree') navigate('/evcs/admin/team-tree');
                else if (activeTab === 'team') navigate('/evcs/admin/employees');
                else if (activeTab === 'kyc') navigate('/evcs/admin/kyc');
                else navigate('/evcs/admin/stations');
              }}
              className="text-xs font-black text-[#1E60D5] hover:text-[#144FBA] flex items-center gap-1 transition mb-2 sm:mb-0 cursor-pointer"
            >
              <span>Manage All In Fullscreen</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* TAB 1: CHARGING STATIONS TELEMETRY */}
          {activeTab === 'stations' && (
            <div className="p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                    Live Operational Superhubs
                  </h4>
                  <p className="text-xs text-slate-500">
                    Real-time telemetry and kilowatt dispensing across active nodes.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search hub or city..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2EB85C]"
                    />
                  </div>
                  <button
                    onClick={() => navigate('/evcs/admin/stations')}
                    className="px-3 py-2 bg-[#081E3E] text-white rounded-xl text-xs font-bold hover:bg-[#06152B] transition flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Station</span>
                  </button>
                </div>
              </div>

              {/* Station Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Station ID & Name</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Power Rating</th>
                      <th className="py-3 px-4">Connectors</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <Zap className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="font-semibold text-slate-600">No operational hubs found</p>
                          <p className="text-[11px] text-slate-400 mt-1">There are currently no active charging stations configured.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredStations.map((station: any) => (
                        <tr key={station.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#0A1D37]">{station.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{station.station_code}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 font-medium">
                            {station.location}, {station.city}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-[#2EB85C] font-mono bg-[#EAF3E5] px-2 py-0.5 rounded">
                              {station.power_output}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 font-mono text-[11px]">
                            {station.connectors}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${station.status === 'Online'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : station.status === 'In Use'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                              {station.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => navigate('/evcs/admin/stations')}
                              className="text-[#1E60D5] hover:text-[#144FBA] font-bold cursor-pointer"
                            >
                              View Telemetry
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: FIELD TEAM & WORKFORCE */}
          {activeTab === 'team' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                    Registered Associate Members ({associateMembers.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Live roster of registered associate members with instant active & inactive access control.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchData(true)}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    title="Refresh list"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    onClick={() => navigate('/evcs/admin/employees')}
                    className="px-3 py-2 bg-[#081E3E] text-white rounded-xl text-xs font-bold hover:bg-[#06152B] transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Onboard Associate</span>
                  </button>
                </div>
              </div>

              {associateMembers.length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                  <Users className="w-10 h-10 text-slate-400 mx-auto" />
                  <h5 className="font-bold text-slate-800 text-sm">No Associate Members Registered Yet</h5>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Share your referral link <span className="font-mono font-bold text-slate-700">{referralCode}</span> or click Onboard Associate to add new network members. Newly registered members will appear here live.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {treeMembers.map((emp) => {
                    const isDirect = emp.level === 1;
                    const rawRef = getUserReferralId(emp, emp.phone || '-');
                    return (
                      <div key={emp.id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-lg">
                              Ref: {isDirect ? rawRef : maskPhoneOrReferral(rawRef)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleMemberStatus(emp.id)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer hover:scale-105 active:scale-95 ${emp.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                                }`}
                              title={emp.status === 'Active' ? 'Click to Deactivate' : 'Click to Activate'}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${emp.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                              <span>{emp.status}</span>
                            </button>
                          </div>
                          <h5 className="font-bold text-sm text-[#0A1D37] line-clamp-1">{emp.name}</h5>
                          {isDirect && (
                            <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{emp.email}</span>
                            </p>
                          )}
                          {emp.phone && (
                            <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5 font-mono">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{isDirect ? emp.phone : maskPhoneOrReferral(emp.phone)}</span>
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500 mt-2 font-mono">
                            Sponsor: <span className="font-bold text-slate-700">{isDirect ? (emp.sponsorReferralId || referralCode) : maskPhoneOrReferral(emp.sponsorReferralId)}</span>
                          </p>
                        </div>

                        <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-slate-400 text-[10px] font-mono">
                            {emp.created_at ? new Date(emp.created_at).toLocaleDateString('en-GB') : 'Active'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleMemberStatus(emp.id)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${emp.status === 'Active'
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                }`}
                            >
                              {emp.status === 'Active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              onClick={() => navigate('/evcs/admin/employees')}
                              className="text-[#1E60D5] font-bold hover:underline text-[11px]"
                            >
                              Details →
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FINANCE & PAYOUTS */}
          {activeTab === 'finance' && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                    Income History & Settlement Ledger
                  </h4>
                  <p className="text-xs text-slate-500">
                    Direct commission rewards, member overrides, and withdrawal disbursements.
                  </p>
                </div>
                <button
                  onClick={() => alert('Withdrawal request initialized.')}
                  className="px-4 py-2 bg-[#2EB85C] text-white rounded-xl text-xs font-bold hover:bg-[#28A745] transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Request Settlement</span>
                </button>
              </div>

              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <Coins className="w-10 h-10 text-amber-500 mx-auto" />
                <h5 className="font-bold text-slate-800 text-sm">Account Balance: ₹0.00</h5>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  No pending withdrawals currently awaiting clearance. Payouts are reconciled every Monday and Friday at 6:00 PM IST.
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: TEAM TREE */}
          {activeTab === 'tree' && (
            <div className="p-4 sm:p-6 space-y-5">
              {/* Header Title & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                      Organization Network Tree Hierarchy
                    </h4>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Level {maxTreeDepth} Depth Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live multi-level downline roster and network structure starting from root sponsor <span className="font-mono font-bold text-slate-700">{referralCode}</span>.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/evcs/admin/team-tree')}
                    className="px-3.5 py-2 bg-[#081E3E] hover:bg-[#0A264D] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <GitFork className="w-3.5 h-3.5 text-emerald-400" />
                    <span>View Interactive Graph</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/evcs/admin/employees')}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Onboard Associate</span>
                  </button>
                </div>
              </div>

              {/* Root Sponsor Box (Hierarchy Origin) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#081E3E] via-[#0D2B54] to-[#081E3E] text-white shadow-sm border border-slate-700/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#2EB85C] flex items-center justify-center font-black text-white text-base shadow-md shrink-0">
                    VT
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                        Root Sponsor • Level 0
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Active
                      </span>
                    </div>
                    <h5 className="font-bold text-sm sm:text-base text-white mt-0.5">{companyName}</h5>
                    <div className="text-xs text-slate-300 font-mono flex items-center gap-2 mt-0.5">
                      <span>Code: <strong className="text-emerald-400 font-bold">{referralCode}</strong></span>
                      <span>•</span>
                      <span>Rank: Company Root Administrator</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <div className="bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 text-center">
                    <div className="text-[10px] text-slate-300 font-medium">Direct Line (L1)</div>
                    <div className="text-base font-black text-emerald-400 font-mono">{directReferralsCount}</div>
                  </div>
                  <div className="bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 text-center">
                    <div className="text-[10px] text-slate-300 font-medium">Total Downline</div>
                    <div className="text-base font-black text-white font-mono">{totalAssociateTeamCount}</div>
                  </div>
                  <div className="bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 text-center">
                    <div className="text-[10px] text-slate-300 font-medium">Max Depth</div>
                    <div className="text-base font-black text-amber-300 font-mono">L{maxTreeDepth}</div>
                  </div>
                </div>
              </div>

              {/* Filters & Search Bar */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
                {/* Level Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                  <button
                    type="button"
                    onClick={() => setTreeLevelFilter('All')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${treeLevelFilter === 'All'
                      ? 'bg-[#081E3E] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                    All Downline ({treeMembers.length})
                  </button>
                  {availableLevels.map((lvl) => {
                    const count = levelCounts[lvl] || 0;
                    const isL1 = lvl === 1;
                    const isActive = treeLevelFilter === `Level ${lvl}`;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setTreeLevelFilter(`Level ${lvl}`)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${isActive
                          ? isL1
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-indigo-600 text-white shadow-xs'
                          : isL1
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                      >
                        <span>Level {lvl} {isL1 ? '(Direct)' : ''}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                          }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search Box */}
                <div className="relative min-w-[240px] sm:min-w-[280px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search name, level, sponsor..."
                    value={treeSearchQuery}
                    onChange={(e) => setTreeSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                  {treeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setTreeSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* Members Content: Empty State or List */}
              {treeMembers.length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                  <GitFork className="w-10 h-10 text-slate-400 mx-auto" />
                  <h5 className="font-bold text-slate-800 text-sm">No Downline Members Registered Yet</h5>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    When associates register using your referral code <span className="font-mono font-bold text-slate-700">{referralCode}</span> or through any downline associate, they will appear here live with their exact level (Level 1, Level 2, Level 3...) and complete profile details.
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/evcs/admin/employees')}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Onboard Associate</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      {linkCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{linkCopied ? 'Link Copied!' : 'Copy Referral Link'}</span>
                    </button>
                  </div>
                </div>
              ) : filteredTreeMembers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <Search className="w-8 h-8 text-slate-400 mx-auto mb-1" />
                  <h5 className="font-bold text-slate-800 text-sm">No Members Match Filter</h5>
                  <p className="text-xs text-slate-500">
                    No downline members found matching your search or level criteria.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTreeLevelFilter('All');
                      setTreeSearchQuery('');
                    }}
                    className="mt-2 text-xs font-bold text-[#1E60D5] hover:underline cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Desktop Table View */}
                  <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200/90 shadow-2xs bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4">Member Info</th>
                          <th className="py-3 px-4">Hierarchy Level</th>
                          <th className="py-3 px-4">Sponsor (Upline)</th>
                          <th className="py-3 px-4">Contact Info</th>
                          <th className="py-3 px-4 text-center">Referrals & Downline</th>
                          <th className="py-3 px-4">Joined Date</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTreeMembers.map((m) => (
                          <tr key={m.id || m.employee_id} className="hover:bg-slate-50/70 transition">
                            {/* Member Info */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs ${m.level === 1
                                  ? 'bg-gradient-to-br from-emerald-500 to-teal-700'
                                  : m.level === 2
                                    ? 'bg-gradient-to-br from-blue-500 to-indigo-700'
                                    : m.level === 3
                                      ? 'bg-gradient-to-br from-purple-500 to-violet-700'
                                      : 'bg-gradient-to-br from-slate-600 to-slate-800'
                                  }`}>
                                  {m.initials}
                                </div>
                                <div>
                                  <div className="font-bold text-[#0A1D37] text-sm">{m.name}</div>
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {m.designation || 'Associate Member'}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Level Badge */}
                            <td className="py-3.5 px-4">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${m.level === 1
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : m.level === 2
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : m.level === 3
                                    ? 'bg-purple-50 text-purple-800 border-purple-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}>
                                <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                                <span>Level {m.level}</span>
                                <span className="text-[10px] opacity-75 font-normal">
                                  {m.level === 1 ? '(Direct Line)' : '(Downline)'}
                                </span>
                              </span>
                            </td>

                            {/* Sponsor Info */}
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-800 text-xs truncate max-w-[160px]" title={m.sponsorName}>
                                {m.sponsorName}
                              </div>
                              <div className="font-mono text-[10px] text-emerald-700 bg-emerald-50 inline-block px-1.5 py-0.2 rounded border border-emerald-200 mt-0.5">
                                Ref ID: {m.level === 1 ? (m.sponsorReferralId || referralCode) : maskPhoneOrReferral(m.sponsorReferralId)}
                              </div>
                            </td>

                            {/* Contact Info */}
                            <td className="py-3.5 px-4">
                              {m.level === 1 && m.email && (
                                <div className="flex items-center gap-1 text-slate-600 text-xs truncate max-w-[180px]">
                                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate">{m.email}</span>
                                </div>
                              )}
                              {m.phone && (
                                <div className="flex items-center gap-1 text-slate-600 font-mono text-[11px] mt-0.5">
                                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span>{m.level === 1 ? m.phone : maskPhoneOrReferral(m.phone)}</span>
                                </div>
                              )}
                              {m.level > 1 && getUserReferralId(m, '') && (
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  Ref: {maskPhoneOrReferral(getUserReferralId(m, m.phone || ''))}
                                </div>
                              )}
                            </td>

                            {/* Referrals & Downline */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-xs" title="Direct referrals sponsored by this member">
                                  {m.directCount} Direct
                                </span>
                                {m.teamSize > 0 && (
                                  <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-xs" title="Total downline team size under this member">
                                    {m.teamSize} Team
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Joined Date */}
                            <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                              {m.created_at ? new Date(m.created_at).toLocaleDateString('en-GB') : 'Active'}
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => handleToggleMemberStatus(m.id)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer hover:scale-105 active:scale-95 ${m.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                                  }`}
                                title={m.status === 'Active' ? 'Click to Deactivate' : 'Click to Activate'}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${m.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                <span>{m.status || 'Active'}</span>
                              </button>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => navigate('/evcs/admin/team-tree')}
                                className="text-xs font-bold text-[#1E60D5] hover:text-[#144FBA] inline-flex items-center gap-1 hover:underline cursor-pointer"
                              >
                                <span>View Tree</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile & Tablet Card Grid View */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3.5">
                    {filteredTreeMembers.map((m) => (
                      <div
                        key={m.id || m.employee_id}
                        className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                        style={{
                          borderLeftWidth: '4px',
                          borderLeftColor: m.level === 1 ? '#10B981' : m.level === 2 ? '#3B82F6' : m.level === 3 ? '#8B5CF6' : '#F59E0B'
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${m.level === 1
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : m.level === 2
                                ? 'bg-blue-50 text-blue-800 border-blue-300'
                                : m.level === 3
                                  ? 'bg-purple-50 text-purple-800 border-purple-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}>
                              Level {m.level} {m.level === 1 ? '• Direct Line' : '• Downline'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleMemberStatus(m.id)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${m.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-50 text-amber-800 border border-amber-300'
                                }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${m.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                              <span>{m.status || 'Active'}</span>
                            </button>
                          </div>

                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs ${m.level === 1
                              ? 'bg-gradient-to-br from-emerald-500 to-teal-700'
                              : m.level === 2
                                ? 'bg-gradient-to-br from-blue-500 to-indigo-700'
                                : 'bg-gradient-to-br from-purple-500 to-violet-700'
                              }`}>
                              {m.initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h5 className="font-bold text-sm text-[#0A1D37] truncate">{m.name}</h5>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {m.designation || 'Associate Member'}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-150 text-xs space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-500">Sponsor:</span>
                              <span className="font-bold text-slate-800 truncate max-w-[160px] text-right font-mono" title={m.sponsorName}>
                                {m.sponsorName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-500">Sponsor ID:</span>
                              <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                {m.level === 1 ? (m.sponsorReferralId || referralCode) : maskPhoneOrReferral(m.sponsorReferralId)}
                              </span>
                            </div>
                          </div>

                          <div className="mt-2.5 space-y-1 text-xs">
                            {m.level === 1 && m.email && (
                              <div className="flex items-center gap-1.5 text-slate-600 truncate text-[11px]">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{m.email}</span>
                              </div>
                            )}
                            {m.phone && (
                              <div className="flex items-center gap-1.5 text-slate-600 font-mono text-[11px]">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{m.level === 1 ? m.phone : maskPhoneOrReferral(m.phone)}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {m.directCount} Direct
                            </span>
                            {m.teamSize > 0 && (
                              <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                {m.teamSize} Team
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/evcs/admin/team-tree')}
                            className="text-[11px] font-bold text-[#1E60D5] hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>Tree</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: KYC DESK */}
          {activeTab === 'kyc' && (
            <div className="p-4 sm:p-6">
              <KYCVerificationView />
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
