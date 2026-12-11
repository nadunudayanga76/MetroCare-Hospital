import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { FullPageLoader } from '@/components/feedback/Feedback';
import { useAuth } from '@/contexts/AuthContext';
import { ForbiddenPage } from '@/pages/ForbiddenPage';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: string | string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermissions
}) => {
  const { isAuthenticated, isInitializing, hasPermission } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <FullPageLoader message="Verifying clinical session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermissions && !hasPermission(requiredPermissions)) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
};

export const PermissionGate: React.FC<{
  permission: string | string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ permission, fallback = null, children }) => {
  const { hasPermission } = useAuth();
  return hasPermission(permission) ? <>{children}</> : <>{fallback}</>;
};
