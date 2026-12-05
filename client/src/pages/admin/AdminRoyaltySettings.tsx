import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminRoyaltySettingsView } from '../../components/dashboard/AdminRoyaltySettingsView';

export const AdminRoyaltySettings: React.FC = () => {
  return (
    <AdminLayout pageTitle="Royalty Settings">
      <AdminRoyaltySettingsView />
    </AdminLayout>
  );
};

export default AdminRoyaltySettings;
