// src/routes/ProtectedRoute.tsx
import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';
import type { UserRole } from '../types';

interface Props {
  allowedRoles: UserRole[];
}

const ProtectedRoute: React.FC<Props> = ({ allowedRoles }) => {
  const { user, loading, maintenanceMode } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (maintenanceMode && user?.role !== 'admin') {
    return <Navigate to="/maintenance" replace />;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    const redirects: Record<UserRole, string> = {
      admin: '/admin',
      teacher: '/teacher',
      student: '/student',
    };
    return <Navigate to={redirects[user.role]} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
