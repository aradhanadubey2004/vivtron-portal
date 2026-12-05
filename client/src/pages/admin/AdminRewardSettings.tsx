import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminRewardSettingsView } from '../../components/dashboard/AdminRewardSettingsView';

export const AdminRewardSettings: React.FC = () => {
  return (
    <AdminLayout pageTitle="Reward Settings">
      <AdminRewardSettingsView />
    </AdminLayout>
  );
};

export default AdminRewardSettings;
