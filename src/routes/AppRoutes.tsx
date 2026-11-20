import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '../components/layout/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { PosTerminalPage } from '../pages/PosTerminalPage';
import { MedicinesPage } from '../pages/MedicinesPage';
import { MedicineClassificationPage } from '../pages/MedicineClassificationPage';
import { BatchesPage } from '../pages/BatchesPage';
import { PurchasesPage } from '../pages/PurchasesPage';
import { InvoicesPage } from '../pages/InvoicesPage';
import { CashSessionsPage } from '../pages/CashSessionsPage';
import { PrescriptionsPage } from '../pages/PrescriptionsPage';
import { CustomersPage } from '../pages/CustomersPage';
import { ReportsPage } from '../pages/ReportsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { StaffPage } from '../pages/StaffPage';
import { WhatsAppPage } from '../pages/WhatsAppPage';
import { CustomerSelfRegisterPage } from '../pages/CustomerSelfRegisterPage';
import { QrGeneratorPage } from '../pages/QrGeneratorPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/customer/register" element={<CustomerSelfRegisterPage />} />
      <Route path="/register" element={<CustomerSelfRegisterPage />} />

      {/* Authenticated Application Shell */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/pos" replace />} />
          <Route path="/pos" element={<PosTerminalPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/medicines" element={<MedicinesPage />} />
          <Route path="/medicines/classification" element={<MedicineClassificationPage />} />
          <Route path="/inventory/batches" element={<BatchesPage />} />
          <Route path="/inventory/expiry-watch" element={<BatchesPage />} />
          <Route path="/purchases/grn" element={<PurchasesPage />} />
          <Route path="/purchases" element={<PurchasesPage />} />
          <Route path="/sales/invoices" element={<InvoicesPage />} />
          <Route path="/finance/cash-sessions" element={<CashSessionsPage />} />
          <Route path="/prescriptions" element={<PrescriptionsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/whatsapp" element={<WhatsAppPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
          <Route path="/admin/staff" element={<StaffPage />} />
          <Route path="/admin/qr-generator" element={<QrGeneratorPage />} />
          <Route path="/qr-generator" element={<QrGeneratorPage />} />

          {/* Catch-all route within dashboard */}
          <Route path="*" element={<Navigate to="/pos" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/pos" replace />} />
    </Routes>
  );
};
