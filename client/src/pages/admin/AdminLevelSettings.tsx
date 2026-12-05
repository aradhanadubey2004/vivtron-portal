import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminLevelSettingsView } from '../../components/dashboard/AdminLevelSettingsView';

export const AdminLevelSettings: React.FC = () => {
  return (
    <AdminLayout pageTitle="Level Income Settings">
      <AdminLevelSettingsView />
    </AdminLayout>
  );
};

export default AdminLevelSettings;
