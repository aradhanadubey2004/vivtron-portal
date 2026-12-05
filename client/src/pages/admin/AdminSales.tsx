import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { SalesManagementView } from '../../components/dashboard/SalesManagementView';

export const AdminSales: React.FC = () => {
  return (
    <AdminLayout pageTitle="Sales Management">
      <SalesManagementView />
    </AdminLayout>
  );
};

export default AdminSales;
