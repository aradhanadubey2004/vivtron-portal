import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminKYCView } from '../../components/dashboard/AdminKYCView';

export const AdminKYC: React.FC = () => {
  return (
    <AdminLayout pageTitle="KYC Management">
      <AdminKYCView />
    </AdminLayout>
  );
};
