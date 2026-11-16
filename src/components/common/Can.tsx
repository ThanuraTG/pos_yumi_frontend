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

  const hasAccess = user.permissions?.includes(permission);
  return hasAccess ? <>{children}</> : <>{fallback}</>;
};

