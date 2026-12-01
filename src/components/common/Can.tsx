import React from 'react';
import { useAuthStore } from '../../stores/useAuthStore';

interface CanProps {
  do: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const Can: React.FC<CanProps> = ({ do: permission, fallback = null, children }) => {
  const { user } = useAuthStore();
  if (!user) return <>{fallback}</>;

  if (user.roles?.includes('SUPER_ADMIN')) {
    return <>{children}</>;
  }

  if (!permission) return <>{children}</>;

  const permList = permission.split(',').map((p) => p.trim());
  const hasAccess = permList.some((p) => user.permissions?.includes(p));
  return hasAccess ? <>{children}</> : <>{fallback}</>;
};

