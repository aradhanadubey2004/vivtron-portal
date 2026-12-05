import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Users,
  Search,
  Command,
  Check,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Phone,
  Mail,
  Calendar,
  Layers,
  Filter,
  Copy,
  UserPlus,
  ExternalLink,
  Share2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  UserCheck,
  UserX,
  ZoomIn,
  ZoomOut,
  Maximize,
  RotateCcw,
  Move
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { useTreeNavigation } from '../../hooks/useTreeNavigation';
import { getUserReferralId, maskPhoneOrReferral } from '../../utils/referral';

export interface TeamMemberNode {
  id: string;
  referralId?: string;
  name: string;
  role: string;
  level: number;
  earnings: string;
  directReferralsCount?: number;
  teamSize?: number;
  initials?: string;
  isRootLogo?: boolean;
  active: boolean;
  status?: string;
  email?: string;
  phone?: string;
  joinDate?: string;
  children?: TeamMemberNode[];
}

export interface TeamTreeViewProps {
  isAdmin?: boolean;
}

export const TeamTreeView: React.FC<TeamTreeViewProps> = ({ isAdmin: propsIsAdmin }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = propsIsAdmin !== undefined ? propsIsAdmin : (user?.role === 'Admin');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [selectedMember, setSelectedMember] = useState<TeamMemberNode | null>(null);

  // Clean root node for Company/Admin tree (all children are populated dynamically from real registered members)
  const baseTeamHierarchy: TeamMemberNode = useMemo(() => ({
    id: 'VT000001',
    referralId: '9511450719',
    name: 'Navodaya Growth Private limited',
    role: 'Chief Executive Administrator',
    level: 0,
    earnings: '₹0',
    directReferralsCount: 0,
    teamSize: 0,
    isRootLogo: true,
    active: true,
    email: 'navodayahrs@gmail.com',
    phone: '9511450719',
    joinDate: '01-08-2026',
    children: [],
  }), []);

  const [dynamicMembers, setDynamicMembers] = useState<any[]>([]);

  const {
    viewportRef,
    contentRef,
    viewport,
    zoomPercent,
    canZoomIn,
    canZoomOut,
    isDragging,
    zoomIn,
    zoomOut,
    fitToScreen,
    resetView,
    canvasHandlers,
  } = useTreeNavigation();

  // Fetch registered members from backend API (skip state update if unchanged to keep pan/zoom smooth)
  const loadNetwork = async () => {
    try {
      const res = await api.auth.getNetwork();
      if (res.success && Array.isArray(res.associates)) {
        setDynamicMembers((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(res.associates)) {
            return prev;
          }
          return res.associates;
        });
      }
    } catch (err) {
      console.error('Failed to load dynamic tree network', err);
    }
  };

  useEffect(() => {
    let active = true;
    loadNetwork();

    // Live update: re-fetch on window focus and every 10 seconds so new registrations reflect immediately
    const handleFocus = () => { if (active) loadNetwork(); };
    window.addEventListener('focus', handleFocus);
    const interval = setInterval(() => { if (active) loadNetwork(); }, 10000);

    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, []);

  // Recursively attach dynamic registered members to their sponsor node (with cycle guard)
  const attachDynamicMembers = (
    root: TeamMemberNode,
    list: any[],
    visitedIds = new Set<string>()
  ): TeamMemberNode => {
    const cleanList = Array.isArray(list) ? list : [];
    const rootKey = root.id.trim().toUpperCase();
    const nextVisited = new Set(visitedIds);
    nextVisited.add(rootKey);

    const cloned: TeamMemberNode = {
      ...root,
      children: root.children
        ? root.children
          .filter(child => !nextVisited.has(child.id.trim().toUpperCase()))
          .map(child => attachDynamicMembers(child, cleanList, nextVisited))
        : []
    };

    // Find all dynamic members whose sponsor_code === cloned.id
    const directReferrals = cleanList.filter(
      m => (m.sponsor_code || 'VT000001').trim().toUpperCase() === rootKey
    );

    if (directReferrals.length > 0) {
      if (!cloned.children) cloned.children = [];
      for (const mem of directReferrals) {
        const memKey = mem.employee_id.trim().toUpperCase();
        if (nextVisited.has(memKey)) continue;
        if (!cloned.children.some(c => c.id.trim().toUpperCase() === memKey)) {
          const initials = mem.name
            ? mem.name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()
            : 'AM';
          const isMemberActive = mem.status === 'Active';
          const newChild: TeamMemberNode = {
            id: mem.employee_id,
            referralId: getUserReferralId(mem, mem.phone || ''),
            name: mem.name,
            role: mem.designation || 'Associate Member',
            level: cloned.level + 1,
            earnings: '₹0',
            directReferralsCount: 0,
            teamSize: 0,
            initials,
            active: isMemberActive,
            status: mem.status || (isMemberActive ? 'Active' : 'Inactive'),
            email: mem.email,
            phone: mem.phone,
            joinDate: mem.created_at ? new Date(mem.created_at).toLocaleDateString('en-GB') : 'Just now',
            children: []
          };
          cloned.children.push(attachDynamicMembers(newChild, cleanList, nextVisited));
        }
      }
    }

    return cloned;
  };

  // Helper to recursively compute teamSize and directReferralsCount for each node
  const computeStats = (node: TeamMemberNode): TeamMemberNode => {
    const children = (node.children || []).map(computeStats);
    const directCount = children.length;
    const downlineSize = children.reduce((sum, child) => sum + 1 + (child.teamSize || 0), 0);
    return {
      ...node,
      children,
      directReferralsCount: directCount,
      teamSize: downlineSize,
    };
  };

  // Full Team Hierarchy computed with dynamic members and recursive stats
  const fullTeamHierarchy = useMemo(() => {
    const attached = attachDynamicMembers(baseTeamHierarchy, dynamicMembers);
    return computeStats(attached);
  }, [baseTeamHierarchy, dynamicMembers]);

  // If viewed from associate dashboard, resolve down to associate's personal branch
  const effectiveTree = useMemo(() => {
    if (isAdmin) {
      return fullTeamHierarchy;
    }
    const targetId = (user?.employee_id || '').trim().toUpperCase();
    const targetName = (user?.name || '').trim().toLowerCase();

    const findSubtree = (node: TeamMemberNode): TeamMemberNode | null => {
      if (!node) return null;
      if (
        (targetId && node.id.trim().toUpperCase() === targetId) ||
        (targetName && node.name.trim().toLowerCase() === targetName)
      ) {
        return node;
      }
      if (node.children) {
        for (const child of node.children) {
          const found = findSubtree(child);
          if (found) return found;
        }
      }
      return null;
    };

    const foundBranch = findSubtree(fullTeamHierarchy);
    if (foundBranch) {
      // Rebase levels starting at 0 for the associate's view
      const rebaseLevels = (node: TeamMemberNode, lvl: number): TeamMemberNode => ({
        ...node,
        level: lvl,
        children: node.children ? node.children.map(c => rebaseLevels(c, lvl + 1)) : []
      });
      return rebaseLevels(foundBranch, 0);
    }

    // Default employee personal root fallback
    return {
      id: user?.employee_id || 'VT100002',
      referralId: getUserReferralId(user, user?.phone || ''),
      name: user?.name || 'Associate Member',
      role: user?.designation || 'Associate Member',
      level: 0,
      earnings: '₹0',
      directReferralsCount: 0,
      teamSize: 0,
      initials: (user?.name || 'AM').slice(0, 2).toUpperCase(),
      active: user?.status === 'Active',
      status: user?.status || (user?.status === 'Active' ? 'Active' : 'Inactive'),
      email: user?.email || '',
      phone: user?.phone || '',
      joinDate: 'Just now',
      children: []
    };
  }, [isAdmin, fullTeamHierarchy, user]);

  // Quick Registration Modal States
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regSponsorTarget, setRegSponsorTarget] = useState<{ id: string; referralId?: string; name: string } | null>(null);
  const [modalName, setModalName] = useState('');
  const [modalEmail, setModalEmail] = useState('');
  const [modalPhone, setModalPhone] = useState('');
  const [modalPassword, setModalPassword] = useState('');
  const [modalConfirmPassword, setModalConfirmPassword] = useState('');
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalSuccess, setModalSuccess] = useState<{
    message: string;
    referral_id: string;
    referral_link: string;
  } | null>(null);

  // Copy feedback states
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const handleModalRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    setModalSuccess(null);

    if (modalPassword !== modalConfirmPassword) {
      setModalError('Passwords do not match. Please re-enter.');
      return;
    }
    if (modalPassword.length < 6) {
      setModalError('Password must be at least 6 characters long.');
      return;
    }

    setModalLoading(true);
    try {
      const sponsorCode = regSponsorTarget?.id || 'VT000001';
      const res = await api.auth.register({
        name: modalName.trim(),
        email: modalEmail.trim(),
        phone: modalPhone.trim(),
        sponsor_code: sponsorCode,
        password: modalPassword,
      });

      if (res.user) {
        const newMember = {
          employee_id: res.user.employee_id,
          name: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          designation: res.user.designation || 'Associate Member',
          sponsor_code: sponsorCode,
          created_at: new Date().toISOString()
        };

        const updated = [...dynamicMembers, newMember];
        setDynamicMembers(updated);
        loadNetwork();

        // Auto-expand the sponsor node so the new child is immediately visible
        setExpandedNodes((prev) => ({
          ...prev,
          [sponsorCode]: true
        }));

        const newReferralId = res.user.referral_id || getUserReferralId(res.user, res.user.phone || '');
        const generatedLink = `${window.location.origin}/register?ref=${newReferralId || res.user.employee_id}`;
        setModalSuccess({
          message: `Associate Member registered successfully under ${regSponsorTarget?.name || regSponsorTarget?.referralId || 'Sponsor'}!`,
          referral_id: newReferralId || res.user.phone || '-',
          referral_link: generatedLink
        });

        // Clear form fields
        setModalName('');
        setModalEmail('');
        setModalPhone('');
        setModalPassword('');
        setModalConfirmPassword('');
      } else {
        setModalError(res.message || 'Registration failed.');
      }
    } catch (err: any) {
      setModalError(err.message || 'Registration failed. Please try again.');
    } finally {
      setModalLoading(false);
    }
  };

  // State to manage node expansion (all major parent branches expanded by default)
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    VT000001: true,
    VT000002: true,
    VT000008: true,
    VT000011: true,
    VT000012: true,
    VT000013: true,
    VT000014: true,
    VT000015: true,
    VT000020: true,
    VT000021: true,
    VT000022: true,
    VT000024: true,
    VT000026: true,
    VT000027: true,
    VT000028: true,
    VT000033: true,
    VT000035: true,
    VT000041: true,
  });

  const toggleNode = useCallback((nodeId: string) => {
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  }, []);

  const expandAll = () => {
    const allIds: Record<string, boolean> = {};
    const traverse = (node: TeamMemberNode) => {
      allIds[node.id] = true;
      node.children?.forEach(traverse);
    };
    traverse(effectiveTree);
    setExpandedNodes(allIds);
  };

  const collapseAll = () => {
    setExpandedNodes({ [effectiveTree.id]: true });
  };

  // Count total, active, and inactive members recursively
  const { totalCount, activeCount, inactiveCount } = useMemo(() => {
    let total = 0;
    let active = 0;
    let inactive = 0;
    const traverse = (node: TeamMemberNode) => {
      total++;
      if (node.active) {
        active++;
      } else {
        inactive++;
      }
      node.children?.forEach(traverse);
    };
    traverse(effectiveTree);
    return { totalCount: total, activeCount: active, inactiveCount: inactive };
  }, [effectiveTree]);

  // Memoize recursive tree JSX so high-frequency pan/zoom updates only animate CSS transforms
  const renderedTree = useMemo(() => {
    const renderCard = (node: TeamMemberNode): React.ReactNode => {
      const isExpanded = !!expandedNodes[node.id];
      const hasChildren = node.children && node.children.length > 0;
      const isMatched = searchQuery
        ? node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (node.level <= 1 && (
          (node.referralId || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (node.phone || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (node.email || '').toLowerCase().includes(searchQuery.toLowerCase())
        )) ||
        (node.level > 1 && maskPhoneOrReferral(node.referralId || node.phone).toLowerCase().includes(searchQuery.toLowerCase())) ||
        node.role.toLowerCase().includes(searchQuery.toLowerCase())
        : false;

      const isLevelMatch = levelFilter === 'All' || node.level.toString() === levelFilter;

      return (
        <div key={node.id} className="flex flex-col items-center select-none">
          {/* Direct referrals & Team Size badges above node if children exist */}
          {(node.directReferralsCount !== undefined && node.directReferralsCount > 0) && (
            <div className="mb-2 flex items-center justify-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/90 shadow-2xs text-[10px] font-bold text-emerald-700 tracking-tight">
                {node.directReferralsCount} Direct
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4FD] border border-blue-200/90 shadow-2xs text-[10px] font-bold text-[#0284C7] tracking-tight">
                {node.teamSize || node.directReferralsCount} Team
              </span>
            </div>
          )}

          {/* Tree Card Box */}
          <div
            onClick={() => setSelectedMember(node)}
            className={`relative pt-7 pb-4 px-4 w-[215px] sm:w-[230px] rounded-[18px] bg-white border border-[#E2E8F0] shadow-[0_6px_20px_rgba(0,0,0,0.06)] hover:shadow-lg transition-all duration-200 cursor-pointer ${isMatched
              ? 'ring-2 ring-emerald-500 shadow-emerald-100 scale-105'
              : !isLevelMatch && searchQuery === ''
                ? 'opacity-40 hover:opacity-100'
                : ''
              }`}
          >
            {/* Top Accent Border: Green if active, Slate if inactive */}
            <div className={`absolute top-0 inset-x-5 h-[3px] rounded-t-full ${node.active ? 'bg-[#0D8A72]' : 'bg-slate-300'
              }`}></div>

            {/* Overlapping Circular Avatar */}
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex items-center justify-center">
              {node.isRootLogo ? (
                <div className="w-11 h-11 rounded-full bg-white border-2 border-[#5B9BD5] shadow-sm flex items-center justify-center overflow-hidden p-0.5">
                  {/* Vivtron EVCS Logo as in Screenshot 1 */}
                  <div className="w-full h-full rounded-full bg-slate-50 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-black leading-tight text-[#0A1D37]">
                      <span className="text-[#0D8A72]">V</span>E
                    </span>
                    <span className="text-[6px] font-bold text-slate-500 uppercase tracking-tighter">
                      VIVTRON
                    </span>
                  </div>
                </div>
              ) : (
                <div className={`w-10 h-10 rounded-full bg-white border-2 shadow-sm flex items-center justify-center text-xs font-black font-heading ${node.active ? 'border-[#6EA8DC] text-[#1E4E8C]' : 'border-slate-300 text-slate-400'
                  }`}>
                  {node.initials || node.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            {/* Status Dot on Top Right: Emerald Green if active, Slate if inactive */}
            <div
              className={`absolute top-3.5 right-4 w-2 h-2 rounded-full ${node.active ? 'bg-[#10B981]' : 'bg-slate-400'
                }`}
              title={node.active ? 'Active Member' : 'Inactive Member'}
            ></div>

            {/* Card Body */}
            <div className="flex flex-col items-center text-center space-y-1">
              {/* Member Name */}
              <h3
                className={`text-xs sm:text-[13px] font-black tracking-tight leading-snug line-clamp-2 max-w-[200px] ${node.active ? 'text-[#0A2540]' : 'text-slate-500'
                  }`}
                title={node.name}
              >
                {node.name}
              </h3>

              {/* Role */}
              <div className="text-[10.5px] font-medium text-slate-500 tracking-tight">
                {node.role}
              </div>

              {/* Earnings */}
              <div className="text-sm font-bold text-[#C27803] pt-0.5 font-sans">
                {node.earnings}
              </div>

              {/* Level Badge */}
              <div className="pt-1">
                <span className={`px-3.5 py-0.5 rounded-full font-extrabold text-[11px] tracking-wide inline-block shadow-2xs ${node.active ? 'bg-[#EAF4FD] text-[#0284C7]' : 'bg-slate-100 text-slate-500'
                  }`}>
                  Level {node.level}
                </span>
              </div>

              {/* Toggle Collapse/Expand Button if node has children */}
              {hasChildren && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleNode(node.id);
                  }}
                  className="mt-2 text-[10px] font-bold text-slate-400 hover:text-blue-600 flex items-center gap-1 transition"
                >
                  <span>{isExpanded ? 'Collapse' : `Expand (${node.children?.length})`}</span>
                  {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>

          {/* Connectors & Sub-children */}
          {hasChildren && isExpanded && (
            <div className="flex flex-col items-center w-full">
              {/* Vertical connector down from parent card */}
              <div className="w-[1.5px] h-8 bg-[#8CB6D9]"></div>

              {/* Children Row with per-column horizontal half-bars so asymmetric subtrees stay connected */}
              <div className="flex items-start justify-center">
                {node.children!.map((child, idx) => (
                  <div key={child.id} className="relative pt-8 px-3 sm:px-5 flex flex-col items-center">
                    {/* Horizontal branch segments connecting adjacent siblings */}
                    {node.children!.length > 1 && idx > 0 && (
                      <div className="absolute top-0 left-0 right-1/2 h-[1.5px] bg-[#8CB6D9]"></div>
                    )}
                    {node.children!.length > 1 && idx < node.children!.length - 1 && (
                      <div className="absolute top-0 left-1/2 right-0 h-[1.5px] bg-[#8CB6D9]"></div>
                    )}
                    {/* Top vertical connector down to child card */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-8 bg-[#8CB6D9]"></div>
                    {renderCard(child)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    };

    return renderCard(effectiveTree);
  }, [effectiveTree, expandedNodes, searchQuery, levelFilter, toggleNode]);

  return (
    <div className="w-full space-y-6">
      {/* ================= PAGE HEADER MATCHING SCREENSHOT 1 ================= */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-[#0D8A72] uppercase tracking-wider font-mono mb-1">
            VIVTRON EVCS - WORKSPACE
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A1D37] font-heading tracking-tight">
            Team Tree
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track your referral network, team levels, and multilevel partner hierarchy across all 7 levels.
          </p>
        </div>

        {/* Top-Right Badge: Register Member & Network live */}
        <div className="self-start flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const sponsorCode = effectiveTree?.referralId || getUserReferralId(user, user?.employee_id || 'VT000001');
              navigate(`/register?ref=${sponsorCode}`);
            }}
            className="px-4 py-2 rounded-xl bg-[#1D61E7] hover:bg-[#1554CB] active:bg-[#1044A5] text-white text-xs font-bold transition shadow-md shadow-[#1D61E7]/25 hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Register New Member</span>
          </button>

          <span className="px-3.5 py-2 rounded-full bg-[#EBF7F2] text-[#0D8A72] border border-[#A7E3CD] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#0D8A72] animate-pulse"></span>
            <span>Network live</span>
          </span>
        </div>
      </div>

      {/* ================= 4 METRIC CARDS MATCHING SCREENSHOT 1 ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total members */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center font-bold shrink-0">
            <Command className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Total members</div>
            <div className="text-2xl font-black text-[#0A1D37] font-mono leading-tight mt-0.5">
              {totalCount}
            </div>
          </div>
        </div>

        {/* Card 2: Active members */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center font-bold shrink-0">
            <Check className="w-5 h-5 stroke-[3]" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Active members</div>
            <div className="text-2xl font-black text-[#0A1D37] font-mono leading-tight mt-0.5">
              {activeCount}
            </div>
          </div>
        </div>

        {/* Card 3: Inactive members (Replaced Team incentive per user requirement) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
            <UserX className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Inactive members</div>
            <div className="text-2xl font-black text-[#0A1D37] font-mono leading-tight mt-0.5">
              {inactiveCount}
            </div>
          </div>
        </div>

        {/* Card 4: Direct referrals */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold shrink-0">
            <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Direct referrals</div>
            <div className="text-2xl font-black text-[#0A1D37] font-mono leading-tight mt-0.5">
              {effectiveTree.children ? effectiveTree.children.length : 0}
            </div>
          </div>
        </div>
      </div>

      {/* ================= REFERRAL NETWORK TREE CONTAINER ================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Network Header with Controls, Filter & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0A1D37] font-heading">
              Referral network
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each connector shows a direct sponsor relationship.
            </p>
          </div>

          {/* Action Tools & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Level Filter Dropdown */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="bg-transparent outline-none cursor-pointer font-bold text-slate-700 text-xs"
              >
                <option value="All">All Levels (0 - 7)</option>
                <option value="0">Level 0</option>
                <option value="1">Level 1</option>
                <option value="2">Level 2</option>
                <option value="3">Level 3</option>
                <option value="4">Level 4</option>
                <option value="5">Level 5</option>
                <option value="6">Level 6</option>
                <option value="7">Level 7</option>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search member or VT ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 bg-white placeholder:text-slate-400 outline-none w-44 sm:w-52 focus:border-[#0D8A72]"
              />
            </div>

            {/* Expand / Collapse All */}
            <button
              type="button"
              onClick={expandAll}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Expand All</span>
            </button>

            <button
              type="button"
              onClick={collapseAll}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Collapse</span>
            </button>
          </div>
        </div>

        {/* Legend Row matching Screenshot 1 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 pt-1">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-[#8CB6D9]"></span>
              <span className="text-slate-600 font-medium">Sponsor relationship</span>
            </span>

            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="text-slate-600 font-medium">Active member</span>
            </span>

            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-400"></span>
              <span className="text-slate-600 font-medium">Inactive member</span>
            </span>

            <span className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#EAF4FD] text-[#0284C7] font-bold text-[10px]">
                7 Depth Levels
              </span>
            </span>
          </div>

          <div className="font-semibold text-slate-600">
            Showing {totalCount} members
          </div>
        </div>

        {/* Navigation Toolbar UI above MLM Team Tree */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-50/90 border border-slate-200/80">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="inline-flex items-center rounded-lg bg-white border border-slate-200 shadow-2xs p-0.5">
              <button
                type="button"
                onClick={zoomOut}
                disabled={!canZoomOut}
                aria-label="Zoom Out"
                title="Zoom Out (Min 30%)"
                className="p-1.5 sm:px-2 sm:py-1.5 rounded-md text-[#0A1D37] hover:bg-slate-100 active:bg-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer flex items-center justify-center"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <span
                aria-label="Current Zoom Percentage"
                className="px-2.5 py-1 text-xs font-extrabold font-mono text-[#0A1D37] min-w-[54px] text-center select-none border-x border-slate-200/80"
              >
                {zoomPercent}%
              </span>

              <button
                type="button"
                onClick={zoomIn}
                disabled={!canZoomIn}
                aria-label="Zoom In"
                title="Zoom In (Max 200%)"
                className="p-1.5 sm:px-2 sm:py-1.5 rounded-md text-[#0A1D37] hover:bg-slate-100 active:bg-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer flex items-center justify-center"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => fitToScreen(true)}
              aria-label="Fit to Screen"
              title="Fit complete visible tree inside viewport"
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EBF7F2] text-[#0A1D37] hover:text-[#0D8A72] border border-slate-200 hover:border-[#A7E3CD] text-xs font-bold transition shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <Maximize className="w-3.5 h-3.5 text-[#0D8A72]" />
              <span>Fit to Screen</span>
            </button>

            <button
              type="button"
              onClick={() => resetView(true)}
              aria-label="Reset View"
              title="Restore 100% zoom and center tree"
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset View</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Move className="w-3.5 h-3.5 text-[#0D8A72] shrink-0" />
            <span>Drag canvas to pan • Scroll or pinch to zoom</span>
          </div>
        </div>

        {/* Interactive Zoom & Pan Tree Canvas */}
        <div
          ref={viewportRef}
          {...canvasHandlers}
          style={{ touchAction: 'none' }}
          className={`relative w-full h-[460px] sm:h-[560px] lg:h-[620px] rounded-2xl bg-[#F6F9FD]/80 border border-slate-200/90 overflow-hidden select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
        >
          {/* Subtle dot-grid background for spatial orientation */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />

          <div
            ref={contentRef}
            style={{
              transformOrigin: '0 0',
              transform: `translate3d(${viewport.panX}px, ${viewport.panY}px, 0) scale(${viewport.zoom})`,
              willChange: 'transform',
            }}
            className={`inline-flex w-max p-6 sm:p-10 ${viewport.isAnimating ? 'transition-transform duration-300 ease-out' : ''
              }`}
          >
            {renderedTree}
          </div>
        </div>
      </div>

      {/* Member Details Popover Modal */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full border border-slate-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4FD] text-[#0284C7] font-bold text-xs">
                  Level {selectedMember.level}
                </span>
                <h3 className="text-lg font-black text-[#0A2540] mt-1.5">
                  {selectedMember.name}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  {selectedMember.role}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                {selectedMember.active ? (
                  <span className="font-bold text-emerald-600 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active Member
                  </span>
                ) : (
                  <span className="font-bold text-slate-500 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-slate-400"></span> Inactive Member
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Incentive / Earnings</span>
                <span className="font-extrabold text-[#C27803] font-sans">
                  {selectedMember.earnings}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Direct Referrals</span>
                <span className="font-bold text-emerald-600 font-sans">
                  {selectedMember.directReferralsCount ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Total Team Size</span>
                <span className="font-bold text-[#0A1D37] font-sans">
                  {selectedMember.teamSize ?? (selectedMember.children ? selectedMember.children.length : 0)}
                </span>
              </div>
              {selectedMember.level <= 1 && selectedMember.email && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Email</span>
                  <span className="font-medium text-slate-700 truncate max-w-[180px]">
                    {selectedMember.email}
                  </span>
                </div>
              )}
              {(selectedMember.phone || selectedMember.referralId) && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Mobile Number</span>
                  <span className="font-mono font-bold text-slate-700">
                    {selectedMember.level <= 1
                      ? (selectedMember.phone || selectedMember.referralId)
                      : maskPhoneOrReferral(selectedMember.phone || selectedMember.referralId)}
                  </span>
                </div>
              )}
              {selectedMember.joinDate && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Join Date</span>
                  <span className="font-mono text-slate-700">{selectedMember.joinDate}</span>
                </div>
              )}
            </div>

            {/* Referral Code Box */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Sponsor / Referral ID (Mobile No.)
              </span>
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <span className="font-mono text-xs font-black text-[#0A1D37] tracking-wider">
                  {selectedMember.level <= 1
                    ? (selectedMember.referralId || selectedMember.phone || '-')
                    : maskPhoneOrReferral(selectedMember.referralId || selectedMember.phone)}
                </span>
                {selectedMember.level <= 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const refCodeToCopy = selectedMember.referralId || selectedMember.phone || '';
                      if (refCodeToCopy) navigator.clipboard.writeText(refCodeToCopy);
                      setCopiedCodeId(selectedMember.id);
                      setTimeout(() => setCopiedCodeId(null), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#082B59] hover:bg-[#062042] text-white text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCodeId === selectedMember.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCodeId === selectedMember.id ? 'Copied' : 'Copy Code'}</span>
                  </button>
                )}
              </div>
            </div>

            {selectedMember.level <= 1 && (
              <>
                {/* Referral Link Box */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Member Referral Link
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-slate-600 truncate select-all">
                      {`${window.location.origin}/register?ref=${selectedMember.referralId || selectedMember.phone || ''}`}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const link = `${window.location.origin}/register?ref=${selectedMember.referralId || selectedMember.phone || ''}`;
                        navigator.clipboard.writeText(link);
                        setCopiedLinkId(selectedMember.id);
                        setTimeout(() => setCopiedLinkId(null), 2000);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-[#2EB85C] hover:bg-[#28A745] text-white text-[10px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copiedLinkId === selectedMember.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedLinkId === selectedMember.id ? 'Done' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                {/* Action 1: Register Member Under This Sponsor */}
                <button
                  type="button"
                  onClick={() => {
                    navigate(`/register?ref=${selectedMember.referralId || selectedMember.phone || ''}`);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0D8A72] hover:bg-[#0A735E] text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register Member Under {selectedMember.name.split(' ')[0]}</span>
                </button>

                {/* Action 2: Open Direct Registration Page */}
                <a
                  href={`/register?ref=${selectedMember.referralId || selectedMember.phone || ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                  <span>Open Public Registration Page</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={() => setSelectedMember(null)}
              className="w-full py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ================= REGISTER NEW MEMBER MODAL ================= */}
      {showRegisterModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => {
            if (!modalLoading) setShowRegisterModal(false);
          }}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-slate-200 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EBF7F2] text-[#0D8A72] font-bold text-[11px] font-mono">
                  DIRECT TREE REGISTRATION
                </span>
                <h3 className="text-xl font-extrabold text-[#0A1D37] font-heading mt-1">
                  Register Associate Member
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sponsor: <span className="font-bold text-[#0A1D37]">{regSponsorTarget?.name}</span>{' '}
                  {regSponsorTarget?.referralId && (
                    <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold">
                      {regSponsorTarget.referralId}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={modalLoading}
                onClick={() => setShowRegisterModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Error Banner */}
            {modalError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Success View */}
            {modalSuccess ? (
              <div className="space-y-4 py-2 animate-in zoom-in-95">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div>
                      <h4 className="font-bold text-sm">Registration Successful!</h4>
                      <p className="text-xs text-emerald-800">{modalSuccess.message}</p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-emerald-200 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 uppercase block mb-1">
                        Generated Referral ID (Mobile No.)
                      </span>
                      <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-200">
                        <span className="font-mono font-black text-sm text-[#0A1D37]">
                          {modalSuccess.referral_id}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(modalSuccess.referral_id);
                            setCopiedCodeId('modal-' + modalSuccess.referral_id);
                            setTimeout(() => setCopiedCodeId(null), 2000);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#082B59] text-white text-[10px] font-bold cursor-pointer"
                        >
                          {copiedCodeId === 'modal-' + modalSuccess.referral_id ? 'Copied' : 'Copy ID'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 uppercase block mb-1">
                        New Member's Referral Link
                      </span>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-white px-2.5 py-2 rounded-xl border border-emerald-200 font-mono text-[11px] text-slate-700 truncate select-all">
                          {modalSuccess.referral_link}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(modalSuccess.referral_link);
                            setCopiedLinkId('modal-' + modalSuccess.referral_id);
                            setTimeout(() => setCopiedLinkId(null), 2000);
                          }}
                          className="px-3 py-2 rounded-xl bg-[#2EB85C] text-white text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          {copiedLinkId === 'modal-' + modalSuccess.referral_id ? 'Done' : 'Copy Link'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalSuccess(null);
                      setModalError('');
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                  >
                    + Register Another
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-[#0D8A72] hover:bg-[#0A735E] text-white text-xs font-bold transition cursor-pointer"
                  >
                    View in Tree
                  </button>
                </div>
              </div>
            ) : (
              /* Registration Form */
              <form onSubmit={handleModalRegister} className="space-y-3.5">
                {/* Sponsor Code Display */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Sponsor Code
                  </label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>{regSponsorTarget?.referralId || '9511450719'}</span>
                    <span className="text-[11px] font-sans font-normal text-slate-500">
                      ({regSponsorTarget?.name || 'Navodaya Growth Pvt. Ltd.'})
                    </span>
                  </div>
                </div>

                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={modalName}
                    onChange={(e) => setModalName(e.target.value)}
                    placeholder="e.g. Rakesh Verma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0D8A72] focus:ring-1 focus:ring-[#0D8A72] text-xs text-slate-900 outline-none transition"
                  />
                </div>

                {/* Email Address */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={modalEmail}
                    onChange={(e) => setModalEmail(e.target.value)}
                    placeholder="rakesh@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0D8A72] focus:ring-1 focus:ring-[#0D8A72] text-xs text-slate-900 outline-none transition"
                  />
                </div>

                {/* Mobile Number */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={modalPhone}
                    onChange={(e) => setModalPhone(e.target.value)}
                    placeholder="Enter 10 digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0D8A72] focus:ring-1 focus:ring-[#0D8A72] text-xs text-slate-900 outline-none transition"
                  />
                </div>

                {/* Password & Confirm */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={modalPassword}
                      onChange={(e) => setModalPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#0D8A72] text-xs text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={modalConfirmPassword}
                      onChange={(e) => setModalConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-[#0D8A72] text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={modalLoading}
                    onClick={() => setShowRegisterModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="px-5 py-2 rounded-xl bg-[#0D8A72] hover:bg-[#0A735E] text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {modalLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Registering...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Register & Generate Link</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
