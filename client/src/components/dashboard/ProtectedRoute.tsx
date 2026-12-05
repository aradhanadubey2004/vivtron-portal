import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Role } from '../../types';
import { ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Role[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#051329] flex flex-col items-center justify-center text-white select-none">
        <div className="relative mb-6">
          <div className="absolute -inset-4 rounded-full bg-emerald-500/20 blur-xl animate-pulse"></div>
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 shadow-2xl backdrop-blur-md">
            <img
              src="/images/vivtron-ve-logo.png"
              alt="Vivtron"
              className="w-36 h-auto object-contain drop-shadow-[0_4px_12px_rgba(16,185,129,0.3)]"
            />
          </div>
        </div>
        <div className="w-48 h-1.5 rounded-full bg-slate-800 border border-slate-700 overflow-hidden relative">
          <div className="w-1/2 h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#10B981] animate-pulse"></div>
        </div>
        <p className="mt-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase font-mono">Verifying Credentials...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/evcs/login" state={{ from: location }} replace />;
  }

  // Normalize role clearance: Associate role has standard Employee portal clearances
  const hasAccess = allowedRoles
    ? allowedRoles.includes(user.role) || (user.role === 'Associate' && allowedRoles.includes('Employee'))
    : true;

  if (!hasAccess) {
    // If an employee or associate tries to access an Admin route, redirect them to the employee dashboard
    if (user.role === 'Employee' || user.role === 'Associate') {
      return <Navigate to="/evcs/employee/dashboard" replace />;
    }

    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-3xl p-8 text-center shadow-xl">
          <div className="w-16 h-16 mx-auto bg-red-50 rounded-2xl flex items-center justify-center text-red-600 mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 font-heading">Access Restricted</h2>
          <p className="text-sm text-slate-600 mt-2">
            Your role (<span className="text-[#022353] font-bold">{user.role}</span>) does not hold the clearance required for this section.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <a
              href={user.role === 'Admin' ? '/evcs/admin/dashboard' : '/evcs/employee/dashboard'}
              className="px-5 py-2.5 bg-[#022353] hover:bg-[#022353]/90 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              Return to Your Dashboard
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
