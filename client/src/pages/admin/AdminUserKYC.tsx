import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { KYCVerificationView } from '../../components/dashboard/KYCVerificationView';

export const AdminUserKYC: React.FC = () => {
  return (
    <AdminLayout pageTitle="KYC Verification">
      <KYCVerificationView />
    </AdminLayout>
  );
};

export default AdminUserKYC;
