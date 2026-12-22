import React from 'react';
import { AppLayout } from '../components/AppLayout';
import { ReportForm } from '../components/ReportForm';

export function ReportLostPage() {
  return (
    <AppLayout
      title="Report Lost Item"
      subtitle="Submit a lost item report to start automated CampusConnect AI matching"
      variant="user"
    >
      <ReportForm type="lost" />
    </AppLayout>
  );
}
