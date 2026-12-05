import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminRewardsView } from '../../components/dashboard/AdminRewardsView';

export const AdminRewards: React.FC = () => {
  return (
    <AdminLayout pageTitle="Reward Management">
      <AdminRewardsView />
    </AdminLayout>
  );
};

export default AdminRewards;
