import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, token, loading, authError, retrySessionCheck, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#FF6500] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user && token && authError) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-5">
        <div className="saas-card max-w-md p-6 text-center space-y-4">
          <h1 className="text-lg font-bold text-[#1F2937]">Unable to verify your session</h1>
          <p className="text-sm text-[#64748B]">{authError}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={retrySessionCheck}
              className="px-4 py-2 rounded-lg bg-[#FF6500] text-white text-sm font-semibold"
            >
              Retry
            </button>
            <Link
              to="/login"
              onClick={logout}
              className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-sm font-semibold"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
