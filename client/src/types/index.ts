export type Role = 'Admin' | 'Employee' | 'Associate';

export interface User {
  id: number;
  employee_id: string;
  referral_id?: string;
  name: string;
  email: string;
  role: Role;
  designation?: string;
  department?: string;
  phone?: string;
  sponsor_code?: string;
  sponsor_referral_id?: string;
  status: 'Active' | 'Inactive' | 'Pending' | 'Rejected';
  permissions?: string[];
  avatar?: string;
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
  created_at?: string;
  updated_at?: string;
}

export interface ChargingStation {
  id: number;
  station_code: string;
  name: string;
  location: string;
  city: string;
  type: string;
  power_output: string;
  connectors: string;
  status: 'Online' | 'In Use' | 'Maintenance' | 'Offline';
  latitude?: number;
  longitude?: number;
  assigned_user_id?: number;
  assigned_member_id?: string;
  assigned_member_name?: string;
  allocation_status?: 'Available' | 'Pending' | 'Allocated';
  total_sessions?: number;
  energy_dispensed_kwh?: number;
  uptime_pct?: number;
  last_inspected?: string;
  created_at?: string;
}

export interface StationApplication {
  id: number;
  station_id: number;
  station_name: string;
  station_location?: string;
  station_lat?: number;
  station_lng?: number;
  user_id: number;
  applicant_name: string;
  applicant_email: string;
  applicant_phone?: string;
  employee_id: string;
  proposal_details?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_remarks?: string;
  created_at?: string;
  updated_at?: string;
  station_code?: string;
  power_output?: string;
  connectors?: string;
}

export interface Product {
  id: number;
  product_code: string;
  name: string;
  category: string;
  power_rating: string;
  price: number;
  stock_status: 'In Stock' | 'Pre-Order' | 'Built to Order';
  description?: string;
  specs?: string | Record<string, string>;
  image?: string;
  created_at?: string;
}

export interface Task {
  id: number;
  title: string;
  description?: string;
  assigned_to?: number;
  station_id?: number;
  priority: 'High' | 'Medium' | 'Low' | 'Critical';
  status: 'Pending' | 'In Progress' | 'Completed';
  due_date?: string;
  station_name?: string;
  station_code?: string;
  location?: string;
  city?: string;
  created_at?: string;
}

export interface Activity {
  id: number;
  user_id?: number;
  user_name?: string;
  user_role?: string;
  action: string;
  details?: string;
  timestamp: string;
}

export interface OverviewData {
  totalEmployees: number;
  activeEmployees: number;
  pendingApprovals?: number;
  totalStations: number;
  onlineStations: number;
  totalProducts: number;
  pendingTasks: number;
  totalKwhDispensed: number;
  totalSessions: number;
  recentActivities: Activity[];
  stationStatusBreakdown: { status: string; count: number }[];

  // Live Central Dashboard Overview Fields (All 11 KPI Cards + Tables)
  totalMembers?: number;
  pendingKyc?: number;
  approvedKyc?: number;
  totalIncome?: number;
  totalWithdrawals?: number;
  pendingWithdrawals?: number;
  totalSalesAmount?: number;
  operationalSales?: number;
  pendingSales?: number;
  totalRewards?: number;
  paidRewards?: number;
  latestSales?: {
    id: string;
    user: string;
    amount: number;
    status: string;
    created_at?: string;
  }[];
  latestWithdrawals?: {
    id: string;
    user: string;
    amount: number;
    status: string;
    created_at?: string;
  }[];
}

export interface NotificationItem {
  id: number;
  title: string;
  text: string;
  time: string;
  type: 'info' | 'warning' | 'success';
}

export interface EmployeeDashboardData {
  profile: User;
  stats: {
    totalAssigned: number;
    pendingTasksCount: number;
    inProgressTasksCount: number;
    completedTasksCount: number;
  };
  tasks: Task[];
  activeStations: ChargingStation[];
  notifications: NotificationItem[];
}
