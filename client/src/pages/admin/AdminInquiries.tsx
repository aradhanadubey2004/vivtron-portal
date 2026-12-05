import React from 'react';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { AdminInquiriesView } from '../../components/dashboard/AdminInquiriesView';

export const AdminInquiries: React.FC = () => {
  return (
    <AdminLayout pageTitle="Visitor Inquiries & Leads">
      <AdminInquiriesView />
    </AdminLayout>
  );
};

export default AdminInquiries;
