import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminBanksApprovalView } from '../../components/dashboard/AdminBanksApprovalView';

export const AdminBanksApproval: React.FC = () => {
  return (
    <AdminLayout pageTitle="Bank Approval Requests">
      <AdminBanksApprovalView />
    </AdminLayout>
  );
};

export default AdminBanksApproval;
