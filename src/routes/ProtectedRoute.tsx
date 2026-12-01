import React from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';

interface ProtectedRouteProps {
  requiredPermission?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ requiredPermission }) => {
  const { isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredPermission && user) {
    const isSuperAdmin = user.roles?.includes('SUPER_ADMIN');
    if (!isSuperAdmin) {
      const permList = requiredPermission.split(',').map((p) => p.trim());
      const hasAccess = permList.some((p) => user.permissions?.includes(p));
      if (!hasAccess) {
        return (
          <div className="min-h-[60vh] flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-2xl p-6 text-center space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 mx-auto flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Access Restricted</h2>
              <p className="text-xs text-slate-500">
                Your current role does not have permission to view this page ({requiredPermission}).
              </p>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Go Back
              </button>
            </div>
          </div>
        );
      }
    }
  }

  return <Outlet />;
};

