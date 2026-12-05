import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminRankSettingsView } from '../../components/dashboard/AdminRankSettingsView';

export const AdminRankSettings: React.FC = () => {
  return (
    <AdminLayout pageTitle="Rank Settings">
      <AdminRankSettingsView />
    </AdminLayout>
  );
};

export default AdminRankSettings;
