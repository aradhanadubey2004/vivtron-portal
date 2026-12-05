import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmployeeLayout } from '../../components/dashboard/EmployeeLayout';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { EmployeeDashboardData, ChargingStation } from '../../types';
import { getUserReferralId, maskPhoneOrReferral } from '../../utils/referral';
import {
  Clock,
  BatteryCharging,
  AlertCircle,
  CheckCircle2,
  Bell,
  ArrowRight,
  Activity,
  MapPin,
  Wrench,
  Sparkles,
  Copy,
  Check,
  Coins,
  Wallet,
  Trophy,
  Zap,
  GitFork,
  ShieldCheck,
  Search,
  ChevronRight,
  Filter,
  AlertTriangle,
  UserPlus,
  Share2,
  Mail,
  Phone,
  ExternalLink
} from 'lucide-react';

export const EmployeeDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<EmployeeDashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'stations' | 'earnings' | 'tree'>('stations');

  // Copy feedback states
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const memberId = user?.employee_id || 'VT000001';
  const referralCode = getUserReferralId(user, memberId);
  const referralOrigin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://vivtronevcs.com';
  const referralLink = `${referralOrigin}/register?ref=${referralCode}`;
  const employeeName = user?.name || 'Associate Member';
  const isActive = user?.status === 'Active';

  const [directReferralsList, setDirectReferralsList] = useState<any[]>([]);
  const [teamSizeCount, setTeamSizeCount] = useState<number>(0);
  const [allNetworkAssociates, setAllNetworkAssociates] = useState<any[]>([]);
  const [treeSearchQuery, setTreeSearchQuery] = useState('');
  const [treeLevelFilter, setTreeLevelFilter] = useState<string>('All');

  // Structure for downline member details
  interface DownlineMemberDetail {
    id: number;
    employee_id: string;
    referral_id?: string;
    name: string;
    email: string;
    phone?: string;
    designation?: string;
    sponsor_code?: string;
    sponsorReferralId?: string;
    sponsorName: string;
    level: number;
    directCount: number;
    teamSize: number;
    initials: string;
    status: string;
    created_at?: string;
  }

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await api.employee.getDashboard();
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      console.error('Employee dashboard error', err);
    } finally {
      setLoading(false);
    }
  };

  const loadNetworkAndReferrals = async () => {
    if (!user?.employee_id) return;
    try {
      const [refRes, netRes] = await Promise.all([
        api.auth.getReferrals(user.employee_id).catch(() => ({ success: false, referrals: [], teamSize: 0 })),
        api.auth.getNetwork().catch(() => ({ success: false, associates: [] })),
      ]);

      if (refRes.success && Array.isArray(refRes.referrals)) {
        setDirectReferralsList(refRes.referrals);
        setTeamSizeCount(typeof refRes.teamSize === 'number' ? refRes.teamSize : refRes.referrals.length);
      }
      if (netRes.success && Array.isArray(netRes.associates)) {
        setAllNetworkAssociates(netRes.associates);
      }
    } catch (err) {
      console.error('Failed to load network or referrals', err);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    loadNetworkAndReferrals();

    // Auto-update referrals and network on window focus & every 10 seconds
    const onFocus = () => loadNetworkAndReferrals();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(loadNetworkAndReferrals, 10000);

    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, [user?.employee_id]);

  // Compute hierarchical downline tree starting from current associate member (Level 0)
  const { downlineMembers, maxTreeDepth, availableLevels, levelCounts } = React.useMemo(() => {
    const myId = (user?.employee_id || '').trim().toUpperCase();
    if (!myId) {
      return {
        downlineMembers: [],
        maxTreeDepth: 1,
        availableLevels: [],
        levelCounts: {}
      };
    }

    // Build member lookup map
    const memberMap = new Map<string, any>();
    (allNetworkAssociates || []).forEach((m) => {
      if (m.employee_id) {
        memberMap.set(m.employee_id.trim().toUpperCase(), m);
      }
    });

    // Compute levels strictly starting from this associate as level 0
    const levelMap = new Map<string, number>();
    levelMap.set(myId, 0);

    let changed = true;
    let iteration = 0;
    while (changed && iteration < 25) {
      changed = false;
      iteration++;
      for (const m of allNetworkAssociates) {
        const mId = (m.employee_id || '').trim().toUpperCase();
        if (levelMap.has(mId)) continue;

        const sId = (m.sponsor_code || '').trim().toUpperCase();
        if (sId && levelMap.has(sId)) {
          levelMap.set(mId, levelMap.get(sId)! + 1);
          changed = true;
        }
      }
    }

    // Direct referrals count map (among all network)
    const directCountMap = new Map<string, number>();
    (allNetworkAssociates || []).forEach((m) => {
      const sId = (m.sponsor_code || '').trim().toUpperCase();
      if (sId) {
        directCountMap.set(sId, (directCountMap.get(sId) || 0) + 1);
      }
    });

    // Compute downline subtree size map recursively
    const computeSubtreeSize = (id: string, visited = new Set<string>()): number => {
      if (visited.has(id)) return 0;
      visited.add(id);
      let count = 0;
      for (const m of allNetworkAssociates) {
        if ((m.sponsor_code || '').trim().toUpperCase() === id) {
          count += 1 + computeSubtreeSize((m.employee_id || '').trim().toUpperCase(), visited);
        }
      }
      return count;
    };

    const teamSizeMap = new Map<string, number>();
    (allNetworkAssociates || []).forEach((m) => {
      const mId = (m.employee_id || '').trim().toUpperCase();
      teamSizeMap.set(mId, computeSubtreeSize(mId));
    });

    // Filter to ONLY members who are downline of this associate (level >= 1)
    const downlineList: DownlineMemberDetail[] = [];
    (allNetworkAssociates || []).forEach((m) => {
      const mId = (m.employee_id || '').trim().toUpperCase();
      if (mId === myId) return; // exclude self from downline roster

      if (levelMap.has(mId)) {
        const level = levelMap.get(mId)!;
        const sId = (m.sponsor_code || '').trim().toUpperCase();

        let sponsorName = 'Upline Sponsor';
        let sponsorReferralId = m.sponsor_code || referralCode;
        if (sId === myId) {
          sponsorName = `You (${employeeName})`;
          sponsorReferralId = referralCode;
        } else if (memberMap.has(sId)) {
          const spMember = memberMap.get(sId);
          sponsorName = spMember.name;
          sponsorReferralId = getUserReferralId(spMember, spMember.phone || '');
        } else if (m.sponsor_code) {
          sponsorName = m.sponsor_code;
        }

        const initials = m.name
          ? m.name.split(' ').filter(Boolean).map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()
          : 'AM';

        downlineList.push({
          id: m.id || 0,
          employee_id: m.employee_id,
          referral_id: getUserReferralId(m, m.phone || ''),
          name: m.name,
          email: m.email,
          phone: m.phone,
          designation: m.designation || 'Associate Member',
          sponsor_code: m.sponsor_code,
          sponsorReferralId,
          sponsorName,
          level,
          directCount: directCountMap.get(mId) || 0,
          teamSize: teamSizeMap.get(mId) || 0,
          initials: initials || 'AM',
          status: m.status || 'Active',
          created_at: m.created_at
        });
      }
    });

    // Fallback: If network API returned empty but directReferralsList has members, treat them as Level 1
    if (downlineList.length === 0 && Array.isArray(directReferralsList) && directReferralsList.length > 0) {
      directReferralsList.forEach((m: any) => {
        const initials = m.name
          ? m.name.split(' ').filter(Boolean).map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()
          : 'AM';
        downlineList.push({
          id: m.id || 0,
          employee_id: m.employee_id || '',
          referral_id: getUserReferralId(m, m.employee_id || ''),
          name: m.name || 'Associate Member',
          email: m.email || '',
          phone: m.phone || '',
          designation: m.designation || 'Associate Member',
          sponsor_code: myId,
          sponsorReferralId: referralCode,
          sponsorName: `You (${employeeName})`,
          level: 1,
          directCount: 0,
          teamSize: 0,
          initials: initials || 'AM',
          status: m.status || 'Active',
          created_at: m.created_at
        });
      });
    }

    // Sort by level ascending (Level 1 first, Level 2 next...), then by joined date descending
    downlineList.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });

    const levelsSet = new Set<number>();
    const levelCountsMap: Record<number, number> = {};
    downlineList.forEach((m) => {
      levelsSet.add(m.level);
      levelCountsMap[m.level] = (levelCountsMap[m.level] || 0) + 1;
    });

    const availableLevels = Array.from(levelsSet).sort((a, b) => a - b);
    const maxTreeDepth = availableLevels.length > 0 ? Math.max(...availableLevels) : 1;

    return {
      downlineMembers: downlineList,
      maxTreeDepth,
      availableLevels,
      levelCounts: levelCountsMap
    };
  }, [allNetworkAssociates, directReferralsList, user?.employee_id, employeeName, referralCode]);

  // Filtered downline list based on level filter & search query
  const filteredDownlineMembers = React.useMemo(() => {
    return downlineMembers.filter((m) => {
      if (treeLevelFilter !== 'All') {
        const lvlNum = parseInt(treeLevelFilter.replace('Level ', ''), 10);
        if (!isNaN(lvlNum) && m.level !== lvlNum) {
          return false;
        }
      }

      if (treeSearchQuery.trim()) {
        const q = treeSearchQuery.trim().toLowerCase();
        const matchName = (m.name || '').toLowerCase().includes(q);
        const matchLevel = `level ${m.level}`.includes(q);
        const matchSponsorName = (m.sponsorName || '').toLowerCase().includes(q);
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
  }, [downlineMembers, treeLevelFilter, treeSearchQuery]);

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

  return (
    <EmployeeLayout>
      <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto font-sans">
        {/* ROW 1: THE TWO HERO CARDS MATCHING REFERENCE SCREENSHOT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* CARD 1 (LEFT): WELCOME HERO BANNER */}
          <div className={`lg:col-span-7 rounded-[26px] bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between border-l-4 ${isActive ? 'border-l-[#2EB85C]' : 'border-l-slate-400'
            }`}>
            {/* Watermark Logo in background */}
            <img
              src="/images/vivtron-ve-logo.png"
              alt="Vivtron Watermark"
              className="absolute -right-4 -bottom-6 w-52 h-auto opacity-[0.06] pointer-events-none select-none"
            />

            <div className="space-y-3 relative z-10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-widest font-sans">
                  DASHBOARD
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 ${isActive
                  ? 'bg-[#EAF3E5] text-[#2EB85C] border border-[#2EB85C]/20'
                  : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-[#2EB85C]' : 'bg-slate-400'}`}></span>
                  {isActive ? 'Active Member' : 'Inactive Member'}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0A1D37] font-sans leading-tight tracking-tight">
                Welcome, <br />
                <span className={`block mt-0.5 ${isActive ? 'text-[#2EB85C]' : 'text-slate-500'}`}>{employeeName}</span>
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 font-semibold font-sans">
                {isActive
                  ? 'Welcome back! Have a productive day.'
                  : 'Your account is currently Inactive. Contact Administrator for assistance.'}
              </p>
            </div>

            {/* Bottom Row inside Welcome Card */}
            <div className="pt-6 sm:pt-8 mt-6 border-t border-slate-100 flex items-center justify-between gap-4 relative z-10">
              <div>
                <span className="text-[11px] font-bold text-slate-500 block mb-0.5">Wallet</span>
                <span className="text-xl sm:text-2xl font-black text-[#0A1D37] font-heading">
                  ₹0.00
                </span>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-bold text-slate-500 block mb-0.5">Rank</span>
                <span className={`text-sm sm:text-base font-extrabold px-3 py-1 rounded-full border ${isActive
                  ? 'text-[#2EB85C] bg-[#EAF3E5] border-[#2EB85C]/20'
                  : 'text-slate-600 bg-slate-100 border-slate-300'
                  }`}>
                  {user?.designation || 'Associate Member'}
                </span>
              </div>
            </div>
          </div>

          {/* CARD 2 (RIGHT): REFERRAL DETAILS CARD */}
          <div className="lg:col-span-5 rounded-[26px] bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 flex flex-col justify-between">
            <div>
              {/* Header with Active / Inactive Pill */}
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg sm:text-xl font-extrabold text-[#0A1D37] font-heading">
                  Referral Details
                </h3>
                <span className={`px-3 py-0.5 rounded-full text-xs font-extrabold font-mono tracking-wide ${isActive
                  ? 'bg-[#EAF3E5] text-[#2EB85C]'
                  : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}>
                  {isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {/* Referral Code Row */}
              <div className="mb-4">
                <span className="text-xs text-slate-600 block mb-1 font-bold">Referral ID (Mobile No.)</span>
                <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                  <span className="text-xl sm:text-2xl font-black text-[#0A1D37] font-mono tracking-wider">
                    {referralCode}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="px-4 py-2 rounded-xl bg-[#081E3E] hover:bg-[#06152B] text-white text-xs font-bold transition-all duration-200 hover:scale-105 hover:-translate-y-0.5 hover:shadow-lg active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {codeCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{codeCopied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>

              {/* Referral Link Row */}
              <div className="mb-4">
                <span className="text-xs text-slate-600 block mb-1 font-bold">Referral Link</span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-700 truncate select-all">
                    {referralLink}
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2 rounded-xl bg-[#2EB85C] hover:bg-[#28A745] text-white text-xs font-bold transition-all duration-200 hover:scale-105 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#2EB85C]/30 active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                  >
                    {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{linkCopied ? 'Done' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Actions: Register Downline Member & Share */}
              <div className="flex items-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => navigate(`/register?ref=${referralCode}`)}
                  className="flex-1 py-2 rounded-xl bg-[#081E3E] hover:bg-[#06152B] text-white text-xs font-bold transition-all duration-200 hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Register Member Under Me</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({
                        title: 'Join Vivtron EVCS Associate Network',
                        text: `Register as an associate member under sponsor code ${referralCode}:`,
                        url: referralLink,
                      }).catch(() => { });
                    } else {
                      handleCopyLink();
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  title="Share Referral Link"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {/* Bottom Stats Row */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-center">
              <div>
                <span className="text-xs text-slate-600 font-bold block">Direct Referrals</span>
                <span className="text-2xl font-extrabold text-[#2EB85C] font-heading mt-0.5 block">
                  {levelCounts[1] !== undefined ? levelCounts[1] : directReferralsList.length}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-600 font-bold block">Team Size</span>
                <span className="text-2xl font-extrabold text-[#0A1D37] font-heading mt-0.5 block">
                  {Math.max(teamSizeCount, downlineMembers.length)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 2: THE 4 METRIC STATS CARDS MATCHING REFERENCE BOTTOM CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Stat 1: Total Income */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Total Income
              </span>
              <div className="text-2xl sm:text-3xl font-black text-[#0A1D37] font-heading">
                ₹0.00
              </div>
              <span className="text-[11px] text-[#2EB85C] font-semibold mt-1 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Field incentive active</span>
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
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Wallet Balance
              </span>
              <div className="text-2xl sm:text-3xl font-black text-[#0A1D37] font-heading">
                ₹0.00
              </div>
              <span className="text-[11px] text-slate-400 font-medium mt-1 block">
                Available for withdrawal
              </span>
            </div>

            {/* 3D Wallet Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400/20 via-emerald-500/10 to-emerald-600/20 border border-emerald-500/20 flex items-center justify-center text-[#2EB85C] shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Wallet className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 3: Current Rank */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Current Rank
              </span>
              <div className="text-lg sm:text-xl font-black text-[#0A1D37] font-heading truncate max-w-[140px]">
                Pre Sales Executive
              </div>
              <span className="text-[11px] text-amber-600 font-semibold mt-1 inline-flex items-center gap-1">
                <span>Tier 1 Elite Network</span>
              </span>
            </div>

            {/* 3D Trophy Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-400/20 via-amber-400/15 to-yellow-600/20 border border-yellow-500/20 flex items-center justify-center text-yellow-600 shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <Trophy className="w-7 h-7 drop-shadow-sm" />
            </div>
          </div>

          {/* Stat 4: Downline Team Network */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 hover:-translate-y-1 transition-all duration-300 flex items-center justify-between group cursor-default">
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Team Network
              </span>
              <div className="text-2xl sm:text-3xl font-black text-[#0A1D37] font-heading">
                {downlineMembers.length} Members
              </div>
              <span className="text-[11px] text-[#2EB85C] font-semibold mt-1 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2EB85C]"></span>
                <span>Level {maxTreeDepth} Active Depth</span>
              </span>
            </div>

            {/* 3D Network Style Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-400/20 via-indigo-500/15 to-indigo-600/20 border border-indigo-500/20 flex items-center justify-center text-indigo-600 shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform duration-300">
              <GitFork className="w-7 h-7 drop-shadow-sm" />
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
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'stations'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <Zap className="w-3.5 h-3.5 text-yellow-400" />
                <span>Assigned Superhubs</span>
              </button>

              <button
                onClick={() => setActiveTab('earnings')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'earnings'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Field Allowances</span>
              </button>

              <button
                onClick={() => setActiveTab('tree')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'tree'
                  ? 'bg-[#081E3E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
              >
                <GitFork className="w-3.5 h-3.5 text-emerald-400" />
                <span>Team Network ({downlineMembers.length} Members)</span>
              </button>
            </div>

            {/* Quick Action */}
            <button
              onClick={() => {
                if (activeTab === 'tree') navigate('/evcs/employee/team-tree');
                else navigate('/evcs/employee/stations');
              }}
              className="text-xs font-bold text-[#1E60D5] hover:text-[#144FBA] flex items-center gap-1 transition mb-2 sm:mb-0 cursor-pointer"
            >
              <span>{activeTab === 'tree' ? 'View Interactive Tree' : 'View All Stations'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>



          {/* TAB 2: STATIONS */}
          {activeTab === 'stations' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                    My Assigned Charging Stations
                  </h4>
                  <p className="text-xs text-slate-500">
                    Real-time hardware status of stations in your regional service jurisdiction.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/evcs/employee/stations')}
                  className="px-3 py-2 bg-[#081E3E] text-white rounded-xl text-xs font-bold hover:bg-[#06152B] transition"
                >
                  View All Telemetry
                </button>
              </div>

              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                <Zap className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <h5 className="font-bold text-slate-700 text-sm">No Stations Assigned</h5>
                <p className="text-xs text-slate-500 mt-1">There are currently no active charging stations assigned to your service zone.</p>
              </div>
            </div>
          )}

          {/* TAB 3: EARNINGS & ALLOWANCES */}
          {activeTab === 'earnings' && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                    Field Allowances & Task Incentives
                  </h4>
                  <p className="text-xs text-slate-500">
                    Daily travel stipend, preventive maintenance bonuses, and wallet settlements.
                  </p>
                </div>
                <button
                  onClick={() => alert('Withdrawal request submitted.')}
                  className="px-4 py-2 bg-[#2EB85C] text-white rounded-xl text-xs font-bold hover:bg-[#28A745] transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Withdraw Allowance</span>
                </button>
              </div>

              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <Coins className="w-10 h-10 text-amber-500 mx-auto" />
                <h5 className="font-bold text-slate-800 text-sm">Account Balance: ₹0.00</h5>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Completed ticket allowances are credited automatically at 11:59 PM daily upon verified dispatch logs.
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: TREE */}
          {activeTab === 'tree' && (
            <div className="p-4 sm:p-6 space-y-5">
              {/* Header Title & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-[#0A1D37] font-heading">
                      My Team Network Hierarchy
                    </h4>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Level {maxTreeDepth} Depth Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live multi-level downline roster and network structure starting from your sponsor ID <span className="font-mono font-bold text-slate-700">{referralCode}</span>.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/evcs/employee/team-tree')}
                    className="px-3.5 py-2 bg-[#081E3E] hover:bg-[#0A264D] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <GitFork className="w-3.5 h-3.5 text-emerald-400" />
                    <span>View Interactive Graph</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/register?ref=${referralCode}`)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Invite Associate</span>
                  </button>
                </div>
              </div>

              {/* Personal Root Box (Origin of Associate Tree) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#081E3E] via-[#0D2B54] to-[#081E3E] text-white shadow-sm border border-slate-700/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#2EB85C] flex items-center justify-center font-black text-white text-base shadow-md shrink-0">
                    VT
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                        Personal Root • Level 0
                      </span>
                      <span className={`text-[10px] font-bold flex items-center gap-1 ${isActive ? 'text-emerald-400' : 'text-slate-400'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-slate-400'}`}></span>
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <h5 className={`font-bold text-sm sm:text-base mt-0.5 ${isActive ? 'text-white' : 'text-slate-300'}`}>{employeeName}</h5>
                    <div className="text-xs text-slate-300 font-mono flex flex-wrap items-center gap-2 mt-0.5">
                      <span>Referral ID: <strong className="text-emerald-400 font-bold">{referralCode}</strong></span>
                      <span>•</span>
                      <span>Rank: {user?.designation || 'Associate Member'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <div className="bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 text-center">
                    <div className="text-[10px] text-slate-300 font-medium">Direct Line (L1)</div>
                    <div className="text-base font-black text-emerald-400 font-mono">
                      {levelCounts[1] !== undefined ? levelCounts[1] : directReferralsList.length}
                    </div>
                  </div>
                  <div className="bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 text-center">
                    <div className="text-[10px] text-slate-300 font-medium">Total Downline</div>
                    <div className="text-base font-black text-white font-mono">{downlineMembers.length}</div>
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
                    All Downline ({downlineMembers.length})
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
              {downlineMembers.length === 0 ? (
                <div className="p-10 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                  <GitFork className="w-10 h-10 text-slate-400 mx-auto" />
                  <h5 className="font-bold text-slate-800 text-sm">No Downline Team Members Yet</h5>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Share your personal referral code <span className="font-mono font-bold text-slate-700">{referralCode}</span> to invite associate members. Anyone who joins through you will appear under Level 1 (Direct), and anyone they invite will appear under Level 2, Level 3, and so on.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{linkCopied ? 'Link Copied!' : 'Copy Referral Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      {codeCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{codeCopied ? 'Code Copied!' : 'Copy Referral Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/evcs/employee/team-tree')}
                      className="px-4 py-2 bg-[#081E3E] hover:bg-[#06152B] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <GitFork className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Open Tree View</span>
                    </button>
                  </div>
                </div>
              ) : filteredDownlineMembers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <Search className="w-8 h-8 text-slate-400 mx-auto mb-1" />
                  <h5 className="font-bold text-slate-800 text-sm">No Members Match Filter</h5>
                  <p className="text-xs text-slate-500">
                    No team members found matching your search or level criteria.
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
                        {filteredDownlineMembers.map((m) => (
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
                              {m.level > 1 && m.referral_id && (
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  Ref: {maskPhoneOrReferral(m.referral_id)}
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
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${m.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                  : 'bg-amber-50 text-amber-800 border border-amber-300'
                                  }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${m.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                                <span>{m.status || 'Active'}</span>
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => navigate('/evcs/employee/team-tree')}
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
                    {filteredDownlineMembers.map((m) => (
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
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${m.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-50 text-amber-800 border border-amber-300'
                                }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${m.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                              <span>{m.status || 'Active'}</span>
                            </span>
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
                            onClick={() => navigate('/evcs/employee/team-tree')}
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


        </div>
      </div>
    </EmployeeLayout>
  );
};
