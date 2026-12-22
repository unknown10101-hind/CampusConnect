import React from 'react';
import { AppLayout } from '../components/AppLayout';
import { ReportForm } from '../components/ReportForm';

export function ReportFoundPage() {
  return (
    <AppLayout
      title="Report Found Item"
      subtitle="Log a found item so CampusConnect AI can notify its rightful owner"
      variant="user"
    >
      <ReportForm type="found" />
    </AppLayout>
  );
}
