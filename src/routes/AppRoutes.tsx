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
import { useAuthStore } from '../stores/useAuthStore';

const RoleDefaultRedirect: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const perms = user?.permissions || [];
  const isSuper = user?.roles?.includes('SUPER_ADMIN');
  if (isSuper || perms.includes('sales.create')) {
    return <Navigate to="/pos" replace />;
  }
  if (perms.includes('batches.view')) {
    return <Navigate to="/inventory/batches" replace />;
  }
  if (perms.includes('medicines.view')) {
    return <Navigate to="/medicines" replace />;
  }
  return <Navigate to="/dashboard" replace />;
};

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
          <Route path="/" element={<RoleDefaultRedirect />} />

          <Route element={<ProtectedRoute requiredPermission="sales.create" />}>
            <Route path="/pos" element={<PosTerminalPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="sales.view_all,reports.view_sales,medicines.view" />}>
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="medicines.view" />}>
            <Route path="/medicines" element={<MedicinesPage />} />
            <Route path="/medicines/classification" element={<MedicineClassificationPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="batches.view" />}>
            <Route path="/inventory/batches" element={<BatchesPage />} />
            <Route path="/inventory/expiry-watch" element={<BatchesPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="purchases.view" />}>
            <Route path="/purchases/grn" element={<PurchasesPage />} />
            <Route path="/purchases" element={<PurchasesPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="sales.view_all" />}>
            <Route path="/sales/invoices" element={<InvoicesPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="cash_register.open_close" />}>
            <Route path="/finance/cash-sessions" element={<CashSessionsPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="prescriptions.view" />}>
            <Route path="/prescriptions" element={<PrescriptionsPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="customers.view" />}>
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/whatsapp" element={<WhatsAppPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="reports.view_sales" />}>
            <Route path="/reports" element={<ReportsPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="users.manage" />}>
            <Route path="/admin/staff" element={<StaffPage />} />
          </Route>
          <Route element={<ProtectedRoute requiredPermission="settings.manage" />}>
            <Route path="/admin/settings" element={<SettingsPage />} />
            <Route path="/admin/qr-generator" element={<QrGeneratorPage />} />
            <Route path="/qr-generator" element={<QrGeneratorPage />} />
          </Route>

          {/* Catch-all route within dashboard */}
          <Route path="*" element={<RoleDefaultRedirect />} />
        </Route>
      </Route>

      <Route path="*" element={<RoleDefaultRedirect />} />
    </Routes>
  );
};
