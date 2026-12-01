import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldCheck,
  UserPlus,
  UserCheck,
  UserX,
  Key,
  Shield,
  CheckCircle2,
  Lock,
  History,
  Users,
  Search
} from 'lucide-react';
import { apiClient } from '../services/api.client';
import { formatDateTime } from '../utils/date';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { toast } from '../stores/useToastStore';
import { confirmModal } from '../stores/useConfirmStore';

export const StaffPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'STAFF' | 'ROLES' | 'AUDIT_LOGS'>('STAFF');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form fields
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>(['CASHIER']);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load Staff Users
  const { data: users = [], isLoading, refetch: refetchUsers } = useQuery({
    queryKey: ['staff-users-list'],
    queryFn: async () => (await apiClient.get('/users')) || []
  });

  // Load Roles & Permissions Matrix
  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['system-roles-list'],
    queryFn: async () => (await apiClient.get('/roles')) || []
  });

  // Load Audit Logs (Section 3.1 & 6)
  const { data: auditLogsData, isLoading: logsLoading } = useQuery({
    queryKey: ['system-audit-logs'],
    queryFn: async () => await apiClient.get('/audit-logs?limit=50'),
    enabled: activeTab === 'AUDIT_LOGS'
  });
  const auditLogs = auditLogsData?.items || [];

  const handleRoleToggle = (roleName: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !fullName || !email || !password) {
      toast.warning('Username, Full Name, Email, and Password are required');
      return;
    }
    if (selectedRoles.length === 0) {
      toast.warning('Please select at least one role');
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.post('/users', {
        username,
        fullName,
        email,
        phone: phone || undefined,
        password,
        roles: selectedRoles
      });
      setIsAddModalOpen(false);
      setUsername('');
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setSelectedRoles(['CASHIER']);
      refetchUsers();
      toast.success('Staff member registered successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create staff member');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: any) => {
    const action = user.isActive ? 'deactivate' : 'activate';
    const confirmed = await confirmModal({
      title: `${action === 'deactivate' ? 'Deactivate' : 'Activate'} Staff User`,
      message: `Are you sure you want to ${action} ${user.fullName} (${user.username})?\n${action === 'deactivate' ? 'The user will immediately be blocked from logging into the POS.' : 'The user will regain login access to the system.'}`,
      confirmText: `Yes, ${action === 'deactivate' ? 'Deactivate' : 'Activate'}`,
      cancelText: 'Cancel',
      type: user.isActive ? 'danger' : 'info'
    });
    if (!confirmed) return;
    try {
      await apiClient.patch(`/users/${user.id}/toggle`, {});
      refetchUsers();
      toast.success(`User ${user.fullName} ${action}d successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle user status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Staff Management & Role Access</h2>
          <p className="text-xs text-slate-500">
            Configure cashier logins, pharmacist clinical permissions, inventory managers, and security audit logs
          </p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)} className="gap-2 self-start sm:self-auto">
          <UserPlus className="w-4 h-4" />
          <span>New Staff Member</span>
        </Button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Total Staff Accounts</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{users.length}</p>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Active Cashiers & Pharmacists</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {users.filter((u: any) => u.isActive).length} Active
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <p className="text-xs text-slate-500 font-semibold uppercase">Security Roles Defined</p>
          <p className="text-2xl font-bold text-violet-600 mt-1">{roles.length || 5} Defined</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-2">
        <button
          onClick={() => setActiveTab('STAFF')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'STAFF'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Staff Directory</span>
        </button>
        <button
          onClick={() => setActiveTab('ROLES')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'ROLES'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Role & Permission Matrix</span>
        </button>
        <button
          onClick={() => setActiveTab('AUDIT_LOGS')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'AUDIT_LOGS'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Security Audit Trail</span>
        </button>
      </div>

      {/* Tab 1: Staff Directory Table */}
      {activeTab === 'STAFF' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Staff Name & Username</th>
                  <th className="px-6 py-3.5">Contact Email & Phone</th>
                  <th className="px-6 py-3.5">Assigned Roles</th>
                  <th className="px-6 py-3.5">Last Login</th>
                  <th className="px-6 py-3.5 text-center">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      Loading staff directory...
                    </td>
                  </tr>
                ) : (
                  users.map((u: any) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {u.fullName}
                        </div>
                        <div className="text-slate-400 text-xs font-mono">@{u.username}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-slate-700 dark:text-slate-300 font-medium">{u.email}</div>
                        <div className="text-slate-400 font-mono text-xs">{u.phone || '-'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {u.roles?.map((r: string) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never logged in'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Badge variant={u.isActive ? 'success' : 'danger'}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                            u.isActive
                              ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20'
                              : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20'
                          }`}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: System Roles & Permissions Matrix */}
      {activeTab === 'ROLES' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm p-6 space-y-6">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Granular Role & Permission Access Matrix
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Strict RBAC enforcement based on capability codes (sales.create, sales.refund, inventory.adjust, users.manage)
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((role: any) => (
              <div
                key={role.id}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-emerald-600" />
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {role.displayName || role.name}
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                    {role._count?.users || 0} users
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {role.description || 'Configured security role'}
                </p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] font-semibold uppercase text-slate-400 mb-1.5">
                    Granted Permissions ({role.permissions?.length || 0}):
                  </p>
                  <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1">
                    {role.permissions?.map((rp: any) => (
                      <span
                        key={rp.permission.code}
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      >
                        {rp.permission.code}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Security & Operational Audit Trail */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm space-y-4">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Immutable System & Security Audit Ledger
              </h3>
              <p className="text-xs text-slate-400">
                Log of authentication events, user updates, sensitive stock overrides, and administrative actions
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Action</th>
                  <th className="px-6 py-3.5">Entity / Resource</th>
                  <th className="px-6 py-3.5">IP Address</th>
                  <th className="px-6 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logsLoading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      No security audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-3.5 text-slate-500">{formatDateTime(log.createdAt)}</td>
                      <td className="px-6 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                        {log.user?.fullName || log.user?.username || 'System'}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {log.entityType} #{log.entityId || '-'}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-400">
                        {log.ipAddress || '-'}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 font-mono text-[10px]">
                        {log.afterData ? JSON.stringify(log.afterData).slice(0, 45) + '...' : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create Staff Account */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Create New Staff Member Account"
        maxWidth="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Username *"
              required
              placeholder="e.g. nimal_cashier"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <Input
              label="Full Name *"
              required
              placeholder="e.g. Nimal Senanayake"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Email Address *"
              type="email"
              required
              placeholder="nimal@pharmacy.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Mobile Phone"
              placeholder="e.g. 0771234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <Input
            label="Initial Password *"
            type="password"
            required
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Assign System Roles *
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { name: 'CASHIER', label: 'Cashier (POS & Sales)' },
                { name: 'PHARMACIST', label: 'Pharmacist (Rx Verification)' },
                { name: 'INVENTORY_OFFICER', label: 'Inventory (GRN & Batches)' },
                { name: 'PHARMACY_MANAGER', label: 'Pharmacy Manager (Operations & Approvals)' },
                { name: 'SUPER_ADMIN', label: 'Super Admin (Full Access)' }
              ].map((role) => (
                <label
                  key={role.name}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    selectedRoles.includes(role.name)
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes(role.name)}
                    onChange={() => handleRoleToggle(role.name)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-medium">{role.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" type="button" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Account'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
