import { User, ChargingStation, StationApplication, Product, Task, OverviewData, EmployeeDashboardData } from '../types';

// When deployed unified or via reverse proxy, defaults to '/api'.
// In split hosting (e.g. static Hostinger public_html + separate API subdomain),
// configure VITE_API_BASE_URL in client/.env.production (e.g., https://api.yourdomain.com/api)
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '/api';

export const PUBLIC_SITE_URL =
  (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'https://vivtronevcs.com';

export function getStoredToken(): string | null {
  return localStorage.getItem('vivtron_token');
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem('vivtron_token', token);
  } else {
    localStorage.removeItem('vivtron_token');
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}

export const api = {
  // Auth
  auth: {
    login: (identifier: string, password: string, portal?: string) =>
      request<{ success: boolean; token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, portal }),
      }),
    me: () => request<{ success: boolean; user: User }>('/auth/me'),
    changePassword: (currentPassword: string, newPassword: string) =>
      request<{ success: boolean; message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
    updateProfilePhoto: (photo: string | null) =>
      request<{ success: boolean; message: string }>('/auth/profile-photo', {
        method: 'POST',
        body: JSON.stringify({ photo }),
      }),
    register: (payload: { name: string; email: string; phone: string; sponsor_code?: string; password: string }) =>
      request<{ success: boolean; message: string; token?: string; user?: any }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    forgotPassword: (identifier: string) =>
      request<{ success: boolean; message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      }),
    getSponsor: (code: string) =>
      request<{ success: boolean; sponsor?: { code: string; employee_id?: string; name: string; role: string }; message?: string }>(`/auth/sponsor/${encodeURIComponent(code)}`),
    getReferrals: (code: string) =>
      request<{ success: boolean; referrals: any[]; directCount?: number; teamSize?: number }>(`/auth/referrals/${encodeURIComponent(code)}`),
    getNetwork: () =>
      request<{ success: boolean; associates: any[] }>('/auth/network'),
  },

  // Admin
  admin: {
    getOverview: () => request<{ success: boolean; data: OverviewData }>('/admin/overview'),
    getEmployees: () => request<{ success: boolean; data: User[] }>('/admin/employees'),
    createEmployee: (employeeData: Partial<User> & { password: string }) =>
      request<{ success: boolean; message: string; user?: User }>('/admin/employees', {
        method: 'POST',
        body: JSON.stringify(employeeData),
      }),
    updateEmployee: (id: number, employeeData: Partial<User> & { password?: string }) =>
      request<{ success: boolean; message: string }>(`/admin/employees/${id}`, {
        method: 'PUT',
        body: JSON.stringify(employeeData),
      }),
    resetEmployeePassword: (id: number, newPassword: string) =>
      request<{ success: boolean; message: string }>(`/admin/employees/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),
    toggleEmployeeStatus: (id: number, status?: string) =>
      request<{ success: boolean; message: string; status: 'Active' | 'Inactive' | 'Pending' | 'Rejected' }>(`/admin/employees/${id}/status`, {
        method: 'PATCH',
        body: status ? JSON.stringify({ status }) : undefined,
      }),
    approveEmployee: (id: number) =>
      request<{ success: boolean; message: string; status: 'Active' }>(`/admin/employees/${id}/approve`, {
        method: 'POST',
      }),
    rejectEmployee: (id: number) =>
      request<{ success: boolean; message: string; status: 'Rejected' }>(`/admin/employees/${id}/reject`, {
        method: 'POST',
      }),
    deleteEmployee: (id: number) =>
      request<{ success: boolean; message: string }>(`/admin/employees/${id}`, {
        method: 'DELETE',
      }),
    getStations: () => request<{ success: boolean; data: ChargingStation[] }>('/admin/stations'),
    createStation: (stationData: Partial<ChargingStation>) =>
      request<{ success: boolean; message: string }>('/admin/stations', {
        method: 'POST',
        body: JSON.stringify(stationData),
      }),
    updateStation: (id: number, stationData: Partial<ChargingStation>) =>
      request<{ success: boolean; message: string }>(`/admin/stations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(stationData),
      }),
    deleteStation: (id: number) =>
      request<{ success: boolean; message: string }>(`/admin/stations/${id}`, {
        method: 'DELETE',
      }),
    getStationApplications: () =>
      request<{ success: boolean; data: StationApplication[] }>('/admin/station-applications'),
    updateStationApplicationStatus: (id: number, status: 'Approved' | 'Rejected', admin_remarks?: string) =>
      request<{ success: boolean; message: string }>(`/admin/station-applications/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, admin_remarks }),
      }),
    getProducts: () => request<{ success: boolean; data: Product[] }>('/admin/products'),
    createProduct: (productData: Partial<Product>) =>
      request<{ success: boolean; message: string }>('/admin/products', {
        method: 'POST',
        body: JSON.stringify(productData),
      }),
    updateProduct: (id: number, productData: Partial<Product>) =>
      request<{ success: boolean; message: string }>(`/admin/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(productData),
      }),
    deleteProduct: (id: number) =>
      request<{ success: boolean; message: string }>(`/admin/products/${id}`, {
        method: 'DELETE',
      }),
    getBanks: () => request<{ success: boolean; data: any[] }>('/admin/banks'),
    updateBankStatus: (id: string | number, status: 'approved' | 'rejected' | 'pending') =>
      request<{ success: boolean; message: string }>(`/admin/banks/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    getKYC: () => request<{ success: boolean; data: any[] }>('/admin/kyc'),
    updateKYCStatus: (id: string | number, status: 'Approved' | 'Rejected' | 'Pending') =>
      request<{ success: boolean; message: string }>(`/admin/kyc/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    getInquiries: () => request<{ success: boolean; data: any[] }>('/admin/inquiries'),
    updateInquiryStatus: (id: string | number, status: string) =>
      request<{ success: boolean; message: string }>(`/admin/inquiries/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteInquiry: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/inquiries/${id}`, {
        method: 'DELETE',
      }),
    getPurchaseRequests: () => request<{ success: boolean; data: any[] }>('/admin/purchase-requests'),
    updatePurchaseRequestStatus: (id: string | number, status: string) =>
      request<{ success: boolean; message: string }>(`/admin/purchase-requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deletePurchaseRequest: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/purchase-requests/${id}`, {
        method: 'DELETE',
      }),
    getWithdrawals: () => request<{ success: boolean; data: any[] }>('/admin/withdrawals'),
    updateWithdrawalStatus: (id: string | number, status: string) =>
      request<{ success: boolean; message: string }>(`/admin/withdrawals/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    getIncome: () => request<{ success: boolean; data: any[] }>('/admin/income'),
    createIncome: (payload: { user_id: string; amount: number; type?: string; description?: string }) =>
      request<{ success: boolean; message: string; id?: number; record_code?: string }>('/admin/income', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteIncome: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/income/${id}`, {
        method: 'DELETE',
      }),
    getSales: () => request<{ success: boolean; data: any[] }>('/admin/sales'),
    createSale: (payload: { user_name: string; product_name: string; sale_value: number }) =>
      request<{ success: boolean; message: string; id?: number; sale_code?: string }>('/admin/sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteSale: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/sales/${id}`, {
        method: 'DELETE',
      }),
    getLevelSettings: () => request<{ success: boolean; data: { id: number; level_number: number; percentage: number }[] }>('/admin/settings/levels'),
    createLevelSetting: (payload: { level_number: number; percentage: number }) =>
      request<{ success: boolean; message: string; id?: number; data?: any }>('/admin/settings/levels', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteLevelSetting: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/settings/levels/${id}`, {
        method: 'DELETE',
      }),
    getRanks: () => request<{ success: boolean; data: any[] }>('/admin/settings/ranks'),
    createRank: (payload: { rank_name: string; required_sales: number; incentive_pct: number }) =>
      request<{ success: boolean; message: string; id?: number }>('/admin/settings/ranks', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteRank: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/settings/ranks/${id}`, {
        method: 'DELETE',
      }),
    getRewards: () => request<{ success: boolean; data: any[] }>('/admin/settings/rewards'),
    createReward: (payload: { rank_name: string; required_sales: number; reward_amount: number }) =>
      request<{ success: boolean; message: string; id?: number }>('/admin/settings/rewards', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteReward: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/settings/rewards/${id}`, {
        method: 'DELETE',
      }),
    getRoyalty: () => request<{ success: boolean; data: any[] }>('/admin/settings/royalty'),
    createRoyalty: (payload: { title: string; required_sales: number; percentage: number }) =>
      request<{ success: boolean; message: string; id?: number }>('/admin/settings/royalty', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteRoyalty: (id: string | number) =>
      request<{ success: boolean; message: string }>(`/admin/settings/royalty/${id}`, {
        method: 'DELETE',
      }),
  },

  // Employee
  employee: {
    getDashboard: () => request<{ success: boolean; data: EmployeeDashboardData }>('/employee/dashboard'),
    getTasks: () => request<{ success: boolean; data: Task[] }>('/employee/tasks'),
    updateTaskStatus: (id: number, status: Task['status'], resolutionNote?: string) =>
      request<{ success: boolean; message: string }>(`/employee/tasks/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote }),
      }),
    getStations: () => request<{ success: boolean; data: ChargingStation[] }>('/employee/stations'),
    applyStation: (stationId: number, data?: { proposal_details?: string; applicant_phone?: string }) =>
      request<{ success: boolean; message: string }>(`/employee/stations/${stationId}/apply`, {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),
    getStationApplications: () =>
      request<{ success: boolean; data: StationApplication[] }>('/employee/station-applications'),
    reportStationIssue: (stationId: number, issueTitle: string, description: string, severity = 'Medium') =>
      request<{ success: boolean; message: string }>(`/employee/stations/${stationId}/report-issue`, {
        method: 'POST',
        body: JSON.stringify({ issueTitle, description, severity }),
      }),
    getProducts: () => request<{ success: boolean; data: Product[] }>('/employee/products'),
    getProfile: () => request<{ success: boolean; data: User }>('/employee/profile'),
    updateProfile: (profileData: {
      phone?: string;
      aadhar_address?: string;
      relation_type?: string;
      gender?: string;
      guardian_name?: string;
      district?: string;
      state?: string;
      pincode?: string;
      nominee_name?: string;
      nominee_dob?: string;
      nominee_relation?: string;
    }) =>
      request<{ success: boolean; message: string }>('/employee/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      }),
    requestMobileChange: (payload: { newMobile: string; reason?: string }) =>
      request<{ success: boolean; message: string }>('/employee/profile/mobile-change-request', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    getBankDetails: () => request<{ success: boolean; data: any }>('/employee/bank-details'),
    saveBankDetails: (data: { account_holder: string; bank_name: string; account_number: string; ifsc_code: string }) =>
      request<{ success: boolean; message: string; data?: any }>('/employee/bank-details', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getKYC: () => request<{ success: boolean; data: any }>('/employee/kyc'),
    submitKYC: (data: {
      aadhaar: string;
      pan: string;
      name?: string;
      email?: string;
      aadhaar_front?: string;
      aadhaar_back?: string;
      pan_image?: string;
    }) =>
      request<{ success: boolean; message: string; data?: any }>('/employee/kyc', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getPurchaseRequests: () => request<{ success: boolean; data: any[] }>('/employee/purchase-requests'),
    createPurchaseRequest: (data: { product_name: string; quantity: number; total_price?: number }) =>
      request<{ success: boolean; message: string; id?: number; order_number?: string }>('/employee/purchase-requests', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getWithdrawals: () => request<{ success: boolean; data: any[] }>('/employee/withdrawals'),
    createWithdrawal: (data: { amount: number; method: string; account_info: string }) =>
      request<{ success: boolean; message: string }>('/employee/withdrawals', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getIncome: () => request<{ success: boolean; data: any[] }>('/employee/income'),
    getSales: () => request<{ success: boolean; data: any[] }>('/employee/sales'),
  },

  // Public
  public: {
    getStations: () => request<{ success: boolean; data: ChargingStation[] }>('/public/stations'),
    getProducts: () => request<{ success: boolean; data: Product[] }>('/public/products'),
    getNetworkStats: () => request<{ success: boolean; data: { totalStations: number; activeStations: number; totalKwhDispensed: number; totalSessions: number; uptimePercentage: number } }>('/public/network-stats'),
    submitInquiry: (data: { type: string; name: string; email: string; phone?: string; message: string }) =>
      request<{ success: boolean; message: string }>('/public/inquiry', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getLevelSettings: () => request<{ success: boolean; data: { id: number; level_number: number; percentage: number }[] }>('/public/settings/levels'),
  },
};
