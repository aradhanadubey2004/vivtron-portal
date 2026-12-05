import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { IncomeHistoryView } from '../../components/dashboard/IncomeHistoryView';

export const AdminIncomeManagement: React.FC = () => {
  return (
    <AdminLayout pageTitle="Income Management">
      <IncomeHistoryView />
    </AdminLayout>
  );
};

export default AdminIncomeManagement;
