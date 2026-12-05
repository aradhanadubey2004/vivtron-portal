import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminWithdrawalsView } from '../../components/dashboard/AdminWithdrawalsView';

export const AdminWithdrawals: React.FC = () => {
  return (
    <AdminLayout pageTitle="Withdrawals Management">
      <AdminWithdrawalsView />
    </AdminLayout>
  );
};
