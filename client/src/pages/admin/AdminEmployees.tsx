import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { api } from '../../services/api';
import { User, Role } from '../../types';
import { getUserReferralId } from '../../utils/referral';
import {
  Users,
  UserPlus,
  Edit,
  Power,
  Shield,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Lock,
  Mail,
  Phone,
  Briefcase,
  Copy,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Sparkles,
  ArrowLeft,
  Clock,
  UserCheck,
  UserX,
  Trash2
} from 'lucide-react';

const LEFT_PERMISSIONS = [
  'Users',
  'Sales',
  'Withdrawals',
  'Bank Approval',
  'Reward Settings',
  'Level Settings',
];

const RIGHT_PERMISSIONS = [
  'KYC',
  'Income',
  'Rewards',
  'Rank Settings',
  'Royalty Settings',
  'Export Access',
];

export const AdminEmployees: React.FC = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // View state: 'list' | 'create'
  const [viewMode, setViewMode] = useState<'list' | 'create'>('list');
  const [editEmployee, setEditEmployee] = useState<User | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    employee_id: '',
    password: '',
    role: 'Associate' as Role,
    designation: 'Associate Member',
    department: 'Associate Network',
    phone: '',
    sponsor_code: '',
  });

  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [formError, setFormError] = useState<string>('');
  const [formSuccess, setFormSuccess] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // Delete modal state
  const [deleteModalEmployee, setDeleteModalEmployee] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);

  // Post-registration credentials handover state
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    phone?: string;
    referral_id?: string;
    password: string;
    role: string;
    permissions?: string[];
  } | null>(null);
  const [showCreatedPassword, setShowCreatedPassword] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState<boolean>(false);

  // Reset password modal state
  const [resetModalEmployee, setResetModalEmployee] = useState<User | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState<string>('');
  const [resetSuccess, setResetSuccess] = useState<string>('');
  const [resetError, setResetError] = useState<string>('');
  const [resetLoading, setResetLoading] = useState<boolean>(false);
  const [resetCopied, setResetCopied] = useState<boolean>(false);

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pwd = 'Viv@';
    for (let i = 0; i < 6; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const fetchEmployees = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const res = await api.admin.getEmployees();
      if (res.success && res.data) {
        setEmployees(res.data);
      }
    } catch (err: any) {
      console.error('Fetch employees error', err);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees(true);
  }, []);

  const handleOpenAddEmployee = () => {
    navigate('/register?ref=9511450719');
  };

  const handleOpenEditModal = (emp: User) => {
    setEditEmployee(emp);
    setFormData({
      name: emp.name,
      email: emp.email,
      employee_id: emp.employee_id,
      password: '',
      role: emp.role,
      designation: emp.designation || '',
      department: emp.department || '',
      phone: emp.phone || '',
      sponsor_code: emp.sponsor_code || '',
    });
    setSelectedPermissions(emp.permissions || []);
    setFormError('');
    setFormSuccess('');
  };

  const togglePermission = (perm: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSelectAllPermissions = () => {
    setSelectedPermissions([...LEFT_PERMISSIONS, ...RIGHT_PERMISSIONS]);
  };

  const handleClearPermissions = () => {
    setSelectedPermissions([]);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setFormError('');
    setFormSuccess('');

    try {
      const res = await api.admin.createEmployee({
        name: formData.name,
        email: formData.email,
        employee_id: formData.employee_id.trim() || undefined,
        password: formData.password,
        role: formData.role,
        designation: formData.designation || 'Staff',
        department: formData.department || 'Operations',
        phone: formData.phone || '',
        permissions: selectedPermissions,
      });

      if (res.success) {
        setCreatedCredentials({
          name: formData.name,
          email: formData.email,
          phone: formData.phone || '',
          referral_id: res.user?.referral_id || formData.phone || '',
          password: formData.password,
          role: formData.role,
          permissions: selectedPermissions,
        });
        setFormSuccess('Employee created successfully!');
        fetchEmployees();
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to register employee account.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmployee) return;

    setActionLoading(true);
    setFormError('');
    setFormSuccess('');

    try {
      const res = await api.admin.updateEmployee(editEmployee.id, {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        designation: formData.designation,
        department: formData.department,
        phone: formData.phone,
        password: formData.password || undefined,
        sponsor_code: formData.sponsor_code || undefined,
      });

      if (res.success) {
        setFormSuccess(res.message);
        setTimeout(() => {
          setEditEmployee(null);
          fetchEmployees(false);
        }, 1200);
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to update employee details.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deleteModalEmployee) return;
    try {
      setDeleteLoading(true);
      const res = await api.admin.deleteEmployee(deleteModalEmployee.id);
      if (res.success) {
        setActionNotice({
          type: 'success',
          text: res.message || 'Member has been removed successfully.'
        });
        setTimeout(() => setActionNotice(null), 3500);
        setDeleteModalEmployee(null);
        await fetchEmployees(false);
      }
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err.message || 'Failed to delete member.'
      });
      setTimeout(() => setActionNotice(null), 4000);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalEmployee || !resetPasswordValue) return;

    setResetLoading(true);
    setResetError('');
    setResetSuccess('');

    try {
      const res = await api.admin.resetEmployeePassword(resetModalEmployee.id, resetPasswordValue);
      if (res.success) {
        setResetSuccess(res.message);
      }
    } catch (err: any) {
      setResetError(err.message || 'Failed to reset employee password.');
    } finally {
      setResetLoading(false);
    }
  };

  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleApprove = async (id: number, name: string) => {
    try {
      setActionLoading(true);
      const res = await api.admin.approveEmployee(id);
      if (res.success) {
        setActionNotice({ type: 'success', text: `Approved registration for ${name}! Account is now Active and can log in.` });
        fetchEmployees(false);
        setTimeout(() => setActionNotice(null), 4500);
      }
    } catch (err: any) {
      setActionNotice({ type: 'error', text: err.message || 'Failed to approve registration.' });
      setTimeout(() => setActionNotice(null), 4500);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to reject registration for ${name}?`)) return;
    try {
      setActionLoading(true);
      const res = await api.admin.rejectEmployee(id);
      if (res.success) {
        setActionNotice({ type: 'success', text: `Registration for ${name} was rejected.` });
        fetchEmployees(false);
        setTimeout(() => setActionNotice(null), 4500);
      }
    } catch (err: any) {
      setActionNotice({ type: 'error', text: err.message || 'Failed to reject registration.' });
      setTimeout(() => setActionNotice(null), 4500);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (id: number) => {
    try {
      setActionLoading(true);
      const res = await api.admin.toggleEmployeeStatus(id);
      if (res.success) {
        setActionNotice({
          type: 'success',
          text: `Account status updated to ${res.status || 'Active'}.`
        });
        setTimeout(() => setActionNotice(null), 3500);
        await fetchEmployees(false);
      }
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err.message || 'Failed to toggle account status.'
      });
      setTimeout(() => setActionNotice(null), 4000);
    } finally {
      setActionLoading(false);
    }
  };

  const copyToClipboard = (text: string, isCredentialsAll = false) => {
    navigator.clipboard.writeText(text);
    if (isCredentialsAll) {
      setCopiedCredentials(true);
      setTimeout(() => setCopiedCredentials(false), 2500);
    }
  };

  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      emp.name.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase()) ||
      emp.employee_id.toLowerCase().includes(search.toLowerCase()) ||
      (emp.referral_id && emp.referral_id.toLowerCase().includes(search.toLowerCase())) ||
      (emp.phone && emp.phone.toLowerCase().includes(search.toLowerCase())) ||
      (emp.designation && emp.designation.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      statusFilter === 'All' ? true : emp.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getRoleBadgeLabel = (emp: User) => {
    if (emp.role === 'Admin') return 'Admin';
    if (
      emp.role === 'Associate' ||
      emp.department === 'Associate Network' ||
      emp.designation?.toLowerCase().includes('associate') ||
      emp.employee_id?.startsWith('VT1') ||
      emp.role === 'Employee'
    ) {
      if (emp.role === 'Employee' && emp.department && emp.department !== 'Associate Network' && emp.permissions && emp.permissions.length > 0) {
        return 'Employee';
      }
      return 'Associates';
    }
    return emp.role || 'Associates';
  };

  return (
    <AdminLayout>
      {viewMode === 'create' ? (
        /* ================= CREATE EMPLOYEE SCREEN (Matches Reference Screenshot) ================= */
        <div className="max-w-4xl mx-auto md:mx-0 pb-12">
          {createdCredentials ? (
            /* Registration Success & Credential Handover Screen */
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10 shadow-xs space-y-6 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 font-heading">
                    Associate Member Account Created!
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Credentials have been generated. The associate member can now log in at <span className="font-bold text-[#1E60D5]">/evcs/login</span>.
                  </p>
                </div>
              </div>

              {/* Credential Card */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-200/80">
                  <span className="text-slate-500 font-sans font-medium">Member Name:</span>
                  <span className="font-bold text-slate-900 font-sans text-sm">{createdCredentials.name}</span>
                </div>

                {(createdCredentials.phone || createdCredentials.referral_id) && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-200/80">
                    <span className="text-slate-500 font-sans font-medium">Mobile / Referral ID:</span>
                    <span className="font-bold text-[#1E60D5] text-sm">{createdCredentials.phone || createdCredentials.referral_id}</span>
                  </div>
                )}

                <div className="flex items-center justify-between py-1 border-b border-slate-200/80">
                  <span className="text-slate-500 font-sans font-medium">Login Email:</span>
                  <span className="font-bold text-slate-900">{createdCredentials.email}</span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-200/80">
                  <span className="text-slate-500 font-sans font-medium">Assigned Password:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {showCreatedPassword ? createdCredentials.password : '•••••••••••••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreatedPassword(!showCreatedPassword)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCreatedPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-500 font-sans font-medium">Permissions Granted:</span>
                  <span className="font-bold text-slate-900 font-sans">
                    {createdCredentials.permissions && createdCredentials.permissions.length > 0
                      ? createdCredentials.permissions.join(', ')
                      : 'Associate Network Member'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = `Vivtron Associate Member Login Credentials:\nName: ${createdCredentials.name}\nMobile / Referral ID: ${createdCredentials.phone || createdCredentials.referral_id || '-'}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nPortal: ${window.location.origin}/evcs/login`;
                    copyToClipboard(text, true);
                  }}
                  className="flex-1 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wider transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  {copiedCredentials ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Credentials Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Credentials for Associate</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddEmployee}
                  className="py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Create Another Associate
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreatedCredentials(null);
                    setViewMode('list');
                  }}
                  className="py-3 px-6 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white text-xs font-bold transition shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  View in Associate List
                </button>
              </div>
            </div>
          ) : (
            /* The Exact "Create Associate Member" Form */
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-10 shadow-xs">
              {/* Back to list navigation */}
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-100">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-heading">
                  Create Associate Member
                </h1>

                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Associate List</span>
                </button>
              </div>

              {formError && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleCreateSubmit} className="space-y-6 font-sans">
                {/* 1. Name */}
                <div>
                  <label className="block text-sm font-bold text-slate-900 mb-2 font-heading">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder=""
                    className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1E60D5] focus:ring-2 focus:ring-[#1E60D5]/20 transition"
                  />
                </div>

                {/* 2. Email */}
                <div>
                  <label className="block text-sm font-bold text-slate-900 mb-2 font-heading">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="navodayahrs@gmail.com"
                    className="w-full px-4 py-3 rounded-xl bg-[#EDF3FC] border border-[#D5E4F8] text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1E60D5] focus:bg-white transition"
                  />
                </div>

                {/* 3. Password */}
                <div>
                  <label className="block text-sm font-bold text-slate-900 mb-2 font-heading">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="•••••••••••••"
                    className="w-full px-4 py-3 rounded-xl bg-[#EDF3FC] border border-[#D5E4F8] text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1E60D5] focus:bg-white transition"
                  />
                </div>

                {/* Horizontal Divider Line matching screenshot */}
                <div className="border-t border-slate-200 my-8"></div>

                {/* 4. Employee Permissions */}
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-lg font-bold text-slate-900 font-heading">
                      Employee Permissions
                    </h2>

                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={handleSelectAllPermissions}
                        className="text-[#1E60D5] hover:underline font-bold cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={handleClearPermissions}
                        className="text-slate-500 hover:underline font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* 2 Column Permissions Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-4">
                    {/* Left Column (Users, Sales, Withdrawals, Bank Approval, Reward Settings, Level Settings) */}
                    <div className="space-y-4">
                      {LEFT_PERMISSIONS.map((perm) => {
                        const isChecked = selectedPermissions.includes(perm);
                        return (
                          <div
                            key={perm}
                            onClick={() => togglePermission(perm)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group"
                          >
                            <div
                              className={`w-5 h-5 rounded-full border transition-all flex items-center justify-center shrink-0 ${isChecked
                                ? 'border-[#1E60D5] bg-[#1E60D5]'
                                : 'border-slate-300 bg-white group-hover:border-slate-400'
                                }`}
                            >
                              {isChecked && (
                                <div className="w-2 h-2 rounded-full bg-white"></div>
                              )}
                            </div>
                            <span className="text-sm font-semibold text-slate-800 group-hover:text-slate-900">
                              {perm}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Column (KYC, Income, Rewards, Rank Settings, Royalty Settings, Export Access) */}
                    <div className="space-y-4">
                      {RIGHT_PERMISSIONS.map((perm) => {
                        const isChecked = selectedPermissions.includes(perm);
                        return (
                          <div
                            key={perm}
                            onClick={() => togglePermission(perm)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group"
                          >
                            <div
                              className={`w-5 h-5 rounded-full border transition-all flex items-center justify-center shrink-0 ${isChecked
                                ? 'border-[#1E60D5] bg-[#1E60D5]'
                                : 'border-slate-300 bg-white group-hover:border-slate-400'
                                }`}
                            >
                              {isChecked && (
                                <div className="w-2 h-2 rounded-full bg-white"></div>
                              )}
                            </div>
                            <span className="text-sm font-semibold text-slate-800 group-hover:text-slate-900">
                              {perm}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 5. Create Employee Button matching screenshot */}
                <div className="pt-6 flex items-center gap-4">
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-8 py-3 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white font-bold text-sm tracking-wide shadow-md shadow-blue-500/20 transition cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? 'Creating Associate...' : 'Create Associate Member'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* ================= EMPLOYEE & USER LIST SCREEN ================= */
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-heading">
                Associate Member Management
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Manage registered associate members, downline network, credentials, and oversee accounts.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => fetchEmployees(true)}
                disabled={loading}
                className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center gap-1.5 border border-slate-200 shadow-2xs cursor-pointer hover:border-slate-300 disabled:opacity-50"
                title="Refresh list"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#1E60D5]' : 'text-slate-500'}`} />
                <span>Refresh</span>
              </button>

              <button
                onClick={handleOpenAddEmployee}
                className="px-5 py-2.5 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white font-bold text-xs tracking-wider transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Add Associate</span>
              </button>
            </div>
          </div>

          {/* Action Notification Banner */}
          {actionNotice && (
            <div
              className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold animate-fadeIn ${actionNotice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
                }`}
            >
              <div className="flex items-center gap-2">
                {actionNotice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{actionNotice.text}</span>
              </div>
              <button
                onClick={() => setActionNotice(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Pending Approval Attention Banner */}
          {employees.some((e) => e.status === 'Pending') && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200/90 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-amber-950 font-heading">
                    {employees.filter((e) => e.status === 'Pending').length} Member Registration(s) Awaiting Approval
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Newly registered associate members cannot log in until approved by an administrator. Review and approve below.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setStatusFilter('Pending')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer shrink-0 ${statusFilter === 'Pending'
                  ? 'bg-amber-700 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
                  }`}
              >
                {statusFilter === 'Pending' ? 'Filtering Pending' : 'View Pending Queue'}
              </button>
            </div>
          )}

          {/* Status Tabs & Filters */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            {/* Quick Status Pill Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {[
                { id: 'All', label: 'All Users', count: employees.length },
                {
                  id: 'Pending',
                  label: 'Pending Approval',
                  count: employees.filter((e) => e.status === 'Pending').length,
                  highlight: true
                },
                { id: 'Active', label: 'Active', count: employees.filter((e) => e.status === 'Active').length },
                { id: 'Inactive', label: 'Inactive', count: employees.filter((e) => e.status === 'Inactive').length },
                { id: 'Rejected', label: 'Rejected', count: employees.filter((e) => e.status === 'Rejected').length },
              ].map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${isActive
                      ? tab.highlight && tab.count > 0
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-[#081E3E] text-white shadow-xs'
                      : tab.highlight && tab.count > 0
                        ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${isActive
                        ? 'bg-white/20 text-white'
                        : tab.highlight && tab.count > 0
                          ? 'bg-amber-200 text-amber-900 font-extrabold'
                          : 'bg-slate-200 text-slate-700'
                        }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72 shrink-0">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, mobile, referral ID..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-300 focus:border-[#1E60D5] text-xs text-slate-900 placeholder-slate-400 outline-none transition"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {/* Associates Table */}
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono text-[11px] uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-3.5 px-4">Referral ID</th>
                    <th className="py-3.5 px-4">Name & Contact</th>
                    <th className="py-3.5 px-4">Role & Access</th>
                    <th className="py-3.5 px-4">Department / Sponsor</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500">
                        Loading associate member records...
                      </td>
                    </tr>
                  ) : filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500">
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <tr
                        key={emp.id}
                        className={`transition ${emp.status === 'Pending'
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50'
                          }`}
                      >
                        <td className="py-3.5 px-4">
                          {(() => {
                            const refCode = getUserReferralId(emp, emp.phone || '-');
                            return (
                              <>
                                <div className="flex items-center gap-1.5 font-mono font-bold text-emerald-700">
                                  <span>{refCode}</span>
                                  {refCode !== '-' && (
                                    <button
                                      onClick={() => {
                                        navigator.clipboard.writeText(refCode);
                                        setCopiedId(refCode);
                                        setTimeout(() => setCopiedId(null), 1800);
                                      }}
                                      title="Copy Referral ID"
                                      className="p-1 text-slate-400 hover:text-emerald-700 rounded transition cursor-pointer"
                                    >
                                      {copiedId === refCode ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>
                                {emp.created_at && (
                                  <div className="text-[10px] text-slate-400 font-sans mt-0.5">
                                    Registered: {new Date(emp.created_at).toLocaleDateString()}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{emp.name}</div>
                          <div className="text-[11px] text-slate-500">{emp.email}</div>
                          {emp.phone && (
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{emp.phone}</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${emp.role === 'Admin'
                                ? 'bg-blue-50 text-[#1E60D5] border-blue-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                            >
                              {getRoleBadgeLabel(emp)}
                            </span>
                            {emp.permissions && emp.permissions.length > 0 && (
                              <span
                                className="text-[10px] text-slate-500 line-clamp-1 max-w-[180px]"
                                title={emp.permissions.join(', ')}
                              >
                                {emp.permissions.slice(0, 3).join(', ')}
                                {emp.permissions.length > 3 ? ` +${emp.permissions.length - 3}` : ''}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-slate-800 font-semibold">{emp.designation || 'Associate Member'}</div>
                          <div className="text-[10px] text-slate-500">{emp.department || 'Associate Network'}</div>
                          {emp.sponsor_code && (() => {
                            const spCode = emp.sponsor_code.trim().toUpperCase();
                            const sp = employees.find((u) => (u.employee_id || '').trim().toUpperCase() === spCode);
                            const spDisplay = sp ? getUserReferralId(sp, sp.phone || sp.name) : (spCode === 'VT000001' ? '9511450719' : emp.sponsor_code);
                            return (
                              <div className="mt-0.5 text-[10px] text-indigo-700 font-mono font-bold">
                                Sponsor: {spDisplay}
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-3.5 px-4">
                          {emp.status === 'Pending' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 inline-flex items-center gap-1 shadow-2xs animate-pulse">
                              <Clock className="w-3 h-3 text-amber-600" />
                              Pending Approval
                            </span>
                          ) : emp.status === 'Active' ? (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(emp.id)}
                              disabled={actionLoading}
                              className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1 shadow-2xs transition cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
                              title="Click to Deactivate account"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Active</span>
                            </button>
                          ) : emp.status === 'Inactive' ? (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(emp.id)}
                              disabled={actionLoading}
                              className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 inline-flex items-center gap-1 shadow-2xs transition cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
                              title="Click to Activate account"
                            >
                              <AlertCircle className="w-3 h-3 text-amber-600" />
                              <span>Inactive</span>
                            </button>
                          ) : emp.status === 'Rejected' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 text-red-800 border border-red-200 inline-flex items-center gap-1">
                              <X className="w-3 h-3 text-red-600" />
                              Rejected
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {emp.status}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* PENDING ACTIONS: Direct 1-Click Approve or Reject */}
                            {emp.status === 'Pending' ? (
                              <>
                                <button
                                  onClick={() => handleApprove(emp.id, emp.name)}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 rounded-lg bg-[#2EB85C] hover:bg-[#28A745] text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50"
                                  title="Approve registration (activates account)"
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={() => handleReject(emp.id, emp.name)}
                                  disabled={actionLoading}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs flex items-center gap-1 transition hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50"
                                  title="Reject registration"
                                >
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Reject</span>
                                </button>
                              </>
                            ) : emp.status === 'Rejected' ? (
                              <button
                                onClick={() => handleApprove(emp.id, emp.name)}
                                disabled={actionLoading}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1 transition hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50"
                                title="Approve & Reinstate Account"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                <span>Re-Approve</span>
                              </button>
                            ) : (
                              <>
                                {/* Quick Password Reset */}
                                <button
                                  onClick={() => {
                                    setResetModalEmployee(emp);
                                    setResetPasswordValue(generateRandomPassword());
                                    setResetSuccess('');
                                    setResetError('');
                                    setResetCopied(false);
                                  }}
                                  className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 transition border border-indigo-200 cursor-pointer"
                                  title="Reset Password"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>

                                {/* Edit Details */}
                                <button
                                  onClick={() => handleOpenEditModal(emp)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition border border-slate-200 cursor-pointer"
                                  title="Edit Member & Roles"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>

                                {/* Status Toggle */}
                                <button
                                  onClick={() => handleToggleStatus(emp.id)}
                                  className={`p-1.5 rounded-lg transition border cursor-pointer ${emp.status === 'Active'
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                                    }`}
                                  title={emp.status === 'Active' ? 'Deactivate Account' : 'Activate Account'}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>

                                {/* Delete Member (Safe for non-root accounts) */}
                                {emp.employee_id !== 'VT000001' && emp.role !== 'Admin' && (
                                  <button
                                    onClick={() => setDeleteModalEmployee(emp)}
                                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-800 transition border border-red-200 cursor-pointer"
                                    title="Delete Member"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetModalEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => {
                setResetModalEmployee(null);
                setResetSuccess('');
                setResetError('');
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-800 flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6 text-indigo-700" />
            </div>

            <h3 className="text-xl font-bold text-slate-900 font-heading">
              Reset Member Password
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Set a new login password for <span className="font-bold text-slate-800">{resetModalEmployee.name}</span> ({resetModalEmployee.phone || resetModalEmployee.email}).
            </p>

            {resetError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess ? (
              <div className="space-y-4 animate-fadeIn">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span>{resetSuccess}</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Mobile Number:</span>
                    <span className="font-bold text-[#1E60D5]">{resetModalEmployee.phone || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Email:</span>
                    <span className="font-bold text-slate-900">{resetModalEmployee.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">New Password:</span>
                    <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {resetPasswordValue}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const text = `Vivtron Password Reset:\nName: ${resetModalEmployee.name}\nMobile Number: ${resetModalEmployee.phone || '-'}\nEmail: ${resetModalEmployee.email}\nNew Password: ${resetPasswordValue}\nPortal: ${window.location.origin}/evcs/login`;
                    navigator.clipboard.writeText(text);
                    setResetCopied(true);
                    setTimeout(() => setResetCopied(false), 2000);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wider transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {resetCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{resetCopied ? 'Credentials Copied!' : 'Copy New Credentials'}</span>
                </button>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setResetModalEmployee(null);
                      setResetSuccess('');
                    }}
                    className="px-5 py-2 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase">New Password *</label>
                    <button
                      type="button"
                      onClick={() => setResetPasswordValue(generateRandomPassword())}
                      className="text-[11px] text-[#1E60D5] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#35C759]" />
                      <span>Generate</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={resetPasswordValue}
                    onChange={(e) => setResetPasswordValue(e.target.value)}
                    placeholder="Enter or generate new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 font-mono focus:border-[#1E60D5] outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setResetModalEmployee(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading ? 'Updating...' : 'Set New Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setEditEmployee(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-slate-900 font-heading mb-1">
              Edit Associate Details
            </h3>
            <p className="text-xs text-slate-500 mb-6">
              Update information for <span className="font-bold text-slate-800">{editEmployee.name}</span> ({editEmployee.employee_id}).
            </p>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-[#1E60D5] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-[#1E60D5] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Job Designation</label>
                  <input
                    type="text"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-[#1E60D5] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-[#1E60D5] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">Sponsor Referral ID / Mobile Number (Network Placement)</label>
                <input
                  type="text"
                  value={formData.sponsor_code || ''}
                  onChange={(e) => setFormData({ ...formData, sponsor_code: e.target.value.trim() })}
                  placeholder="e.g. 9511450719"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono font-bold text-indigo-700 focus:border-[#1E60D5] outline-none"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Enter sponsor mobile number (Referral ID) to re-position member in Team Tree.</span>
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditEmployee(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-[#1E60D5] hover:bg-[#1554c0] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shadow-md shadow-blue-500/20"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Member Confirmation Modal */}
      {deleteModalEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-2xl relative text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-100 border border-red-200 text-red-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 font-heading mb-1.5">
              Delete Associate Member?
            </h3>

            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              Are you sure you want to permanently remove <strong className="text-slate-900">{deleteModalEmployee.name}</strong> ({deleteModalEmployee.phone || deleteModalEmployee.email})? This will delete their registration record and allow them to re-register.
            </p>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 mb-6 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Mobile Number:</span>
                <span className="font-bold text-[#1E60D5] font-mono">{deleteModalEmployee.phone || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Email:</span>
                <span className="font-bold text-slate-900">{deleteModalEmployee.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Current Sponsor:</span>
                <span className="font-bold text-indigo-700 font-mono">
                  {(() => {
                    const spCode = (deleteModalEmployee.sponsor_code || '').trim().toUpperCase();
                    if (!spCode || spCode === 'VT000001') return '9511450719';
                    const sp = employees.find((u) => (u.employee_id || '').trim().toUpperCase() === spCode);
                    return sp ? getUserReferralId(sp, sp.phone || sp.name) : deleteModalEmployee.sponsor_code;
                  })()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteModalEmployee(null)}
                disabled={deleteLoading}
                className="w-1/2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteEmployee}
                disabled={deleteLoading}
                className="w-1/2 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition disabled:opacity-50 cursor-pointer shadow-md shadow-red-500/20"
              >
                {deleteLoading ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
