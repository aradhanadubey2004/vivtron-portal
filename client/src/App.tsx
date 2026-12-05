import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './components/dashboard/ProtectedRoute';

// Portal Login, Register & Logout Pages
import { EVCSLogin } from './pages/evcs/EVCSLogin';
import { LogoutPage } from './pages/LogoutPage';
import { LogoutConfirmModal } from './components/common/LogoutConfirmModal';

// Protected Admin Dashboard Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminEmployees } from './pages/admin/AdminEmployees';
import { AdminStations } from './pages/admin/AdminStations';
import { AdminProducts } from './pages/admin/AdminProducts';
import { AdminAnalytics } from './pages/admin/AdminAnalytics';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminSales } from './pages/admin/AdminSales';
import { AdminKYC } from './pages/admin/AdminKYC';
import { AdminBankDetails } from './pages/admin/AdminBankDetails';
import { AdminBanksApproval } from './pages/admin/AdminBanksApproval';
import { AdminProductPurchase } from './pages/admin/AdminProductPurchase';
import { AdminMyPurchases } from './pages/admin/AdminMyPurchases';
import { AdminIncomeHistory } from './pages/admin/AdminIncomeHistory';
import { AdminWithdrawals } from './pages/admin/AdminWithdrawals';
import { AdminMyTeam } from './pages/admin/AdminMyTeam';
import { AdminTeamTree } from './pages/admin/AdminTeamTree';
import { AdminRewards } from './pages/admin/AdminRewards';
import { AdminRankSettings } from './pages/admin/AdminRankSettings';
import { AdminRewardSettings } from './pages/admin/AdminRewardSettings';
import { AdminRoyaltySettings } from './pages/admin/AdminRoyaltySettings';
import { AdminLevelSettings } from './pages/admin/AdminLevelSettings';
import { AdminUserKYC } from './pages/admin/AdminUserKYC';
import { AdminUserWithdrawals } from './pages/admin/AdminUserWithdrawals';
import { AdminIncomeManagement } from './pages/admin/AdminIncomeManagement';
import { AdminStationLocations } from './pages/admin/AdminStationLocations';
import { AdminOverviewDashboard } from './pages/admin/AdminOverviewDashboard';
import { AdminPurchaseRequests } from './pages/admin/AdminPurchaseRequests';
import { AdminInquiries } from './pages/admin/AdminInquiries';

// Protected Employee Dashboard Pages
import { EmployeeLogin } from './pages/employee/EmployeeLogin';
import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';
import { EmployeeTasks } from './pages/employee/EmployeeTasks';
import { EmployeeStations } from './pages/employee/EmployeeStations';
import { EmployeeProducts } from './pages/employee/EmployeeProducts';
import { EmployeeProfile } from './pages/employee/EmployeeProfile';
import { EmployeeKYC } from './pages/employee/EmployeeKYC';
import { EmployeeBankDetails } from './pages/employee/EmployeeBankDetails';
import { EmployeeProductPurchase } from './pages/employee/EmployeeProductPurchase';
import { EmployeeMyPurchases } from './pages/employee/EmployeeMyPurchases';
import { EmployeeIncomeHistory } from './pages/employee/EmployeeIncomeHistory';
import { EmployeeWithdrawals } from './pages/employee/EmployeeWithdrawals';
import { EmployeeMyTeam } from './pages/employee/EmployeeMyTeam';
import { EmployeeTeamTree } from './pages/employee/EmployeeTeamTree';

import AOS from 'aos';

export function App() {
  React.useEffect(() => {
    AOS.init({
      duration: 800,
      easing: 'ease-out-cubic',
      once: false,
      offset: 60,
    });
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <LogoutConfirmModal />
          <Routes>
            {/* Portal Home opens directly on EVCS Login / Portal Welcome */}
            <Route path="/" element={<EVCSLogin />} />

            {/* Logout Confirmation & Success Pages */}
            <Route path="/logout" element={<LogoutPage />} />
            <Route path="/logout-confirmation" element={<LogoutPage />} />
            <Route path="/evcs/logout" element={<LogoutPage />} />

            {/* Portal Login & Registration Routes */}
            <Route path="/evcs/login" element={<EVCSLogin />} />
            <Route path="/evcs/register" element={<EVCSLogin initialMode="register" />} />
            <Route path="/evcs/employee/login" element={<Navigate to="/login" replace />} />
            <Route path="/employee/login" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<EVCSLogin initialMode="login" />} />
            <Route path="/register" element={<EVCSLogin initialMode="register" />} />

            {/* Protected Admin Routes */}
            <Route
              path="/evcs/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/admin-dashboard"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminOverviewDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/employees"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminEmployees />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/stations"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminStations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/recharge-stations"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminStations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/station-locations"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminStationLocations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/products"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminProducts />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/purchase-requests"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminPurchaseRequests />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/user-kyc"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminUserKYC />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/kyc"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminKYC />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/kyc-management"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminKYC />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/bank-details"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminBankDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/product-purchase"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminProductPurchase />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/my-purchases"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminMyPurchases />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/sales"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminSales />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/income"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminIncomeHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/income-history"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminIncomeHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/income-management"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminIncomeManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/user-withdrawals"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminUserWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/withdrawals"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/withdrawals-management"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/my-team"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminMyTeam />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/team-tree"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminTeamTree />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/rewards"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminRewards />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/banks"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminBanksApproval />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/banks-approval"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminBanksApproval />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/rank-settings"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminRankSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/reward-settings"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminRewardSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/royalty-settings"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminRoyaltySettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/level-settings"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminLevelSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/admin/inquiries"
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AdminInquiries />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inquiries"
              element={<Navigate to="/evcs/admin/inquiries" replace />}
            />

            {/* Protected Employee Routes */}
            <Route
              path="/evcs/employee/dashboard"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/tasks"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeTasks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/stations"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeStations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/products"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeProducts />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/profile"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/kyc"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeKYC />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/bank-details"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeBankDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/product-purchase"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeProductPurchase />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/my-purchases"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeMyPurchases />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/income-history"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeIncomeHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/withdrawals"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeWithdrawals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/my-team"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeMyTeam />
                </ProtectedRoute>
              }
            />
            <Route
              path="/evcs/employee/team-tree"
              element={
                <ProtectedRoute allowedRoles={['Employee', 'Admin', 'Associate']}>
                  <EmployeeTeamTree />
                </ProtectedRoute>
              }
            />

            {/* Fallback to Home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
