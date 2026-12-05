import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PUBLIC_SITE_URL } from '../services/api';
import {
  CheckCircle2,
  LogOut,
  ShieldCheck,
  LogIn,
  Home,
  AlertTriangle,
  ArrowRight,
  Lock,
  Pause,
  Play
} from 'lucide-react';

export const LogoutPage: React.FC = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  // If user is logged in, show confirm screen first unless they already confirmed
  const [isLoggedOut, setIsLoggedOut] = useState<boolean>(!token && !user);
  const [countdown, setCountdown] = useState<number>(10);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // If already logged out, start countdown to redirect to login
  useEffect(() => {
    if (!isLoggedOut || isPaused) return;

    if (countdown <= 0) {
      navigate('/evcs/login');
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [isLoggedOut, countdown, isPaused, navigate]);

  const handlePerformLogout = () => {
    logout();
    setIsLoggedOut(true);
    setCountdown(10);
  };

  const handleCancel = () => {
    if (user?.role === 'Admin') {
      navigate('/evcs/admin/dashboard');
    } else if (user?.role === 'Employee') {
      navigate('/evcs/employee/dashboard');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#04122C] via-[#082046] to-[#040C1E] text-slate-100 flex flex-col justify-between relative overflow-hidden select-none">
      {/* Background ambient lighting */}
      <div className="absolute top-0 -left-40 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -right-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navbar Header */}
      <header className="p-6 sm:px-12 flex items-center justify-between border-b border-white/5 relative z-10 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center p-1.5 shadow-md group-hover:scale-105 transition-transform">
            <img
              src="/images/logo.png"
              alt="Vivtron Logo"
              className="w-full h-full object-contain"
              onError={(e) => {
                // Fallback text if logo file not found
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-wider text-white">VIVTRON</span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#35C759]">
              EV & EVCS Platform
            </span>
          </div>
        </Link>

        <a
          href={PUBLIC_SITE_URL}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Home</span>
        </a>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 relative z-10">
        {!isLoggedOut && user ? (
          /* ======================================================== */
          /* STATE 1: Confirm Logout Screen (User is still active)     */
          /* ======================================================== */
          <div className="w-full max-w-lg bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#082B59] via-[#1363DF] to-[#35C759]" />

            <div className="flex flex-col items-center text-center">
              {/* Animated Vivtron Branded Door Icon */}
              <div className="w-16 h-16 rounded-2xl bg-[#082B59] border border-[#1363DF]/40 flex items-center justify-center text-white shadow-xl shadow-[#082B59]/40 mb-5 ring-8 ring-[#1363DF]/10">
                <LogOut className="w-8 h-8 ml-0.5 text-[#35C759]" />
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-2 font-heading">
                Confirm Logout
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-6 leading-relaxed">
                Are you sure you want to end your active session on the Vivtron unified management platform?
              </p>

              {/* Current Active Account Box */}
              <div className="w-full p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3.5 mb-6 text-left">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#082B59] to-[#1363DF] flex items-center justify-center text-white font-black text-base shadow-md shrink-0 border border-white/10">
                  {user.name
                    ? user.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()
                    : 'VT'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white truncate">{user.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {user.role}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5 font-mono">
                    {user.email} {user.phone ? `• ${user.phone}` : ''}
                  </div>
                </div>
              </div>

              {/* Warning Notice */}
              <div className="w-full mb-6 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5 text-left">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span className="text-[11px] leading-snug">
                  Any unsaved dashboard changes or telemetry forms will be lost upon signing out.
                </span>
              </div>

              {/* Action Buttons */}
              <div className="w-full flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="w-full sm:flex-1 py-3 px-5 rounded-xl text-xs sm:text-sm font-bold text-slate-200 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 transition cursor-pointer"
                >
                  Keep Me Logged In
                </button>
                <button
                  type="button"
                  onClick={handlePerformLogout}
                  className="w-full sm:flex-1 py-3 px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#082B59] hover:bg-[#062042] border border-[#1363DF]/50 shadow-lg shadow-[#082B59]/30 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4 text-[#35C759]" />
                  <span>Yes, Log Out</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* STATE 2: Logged Out Successfully Screen (Post-Logout)     */
          /* ======================================================== */
          <div className="w-full max-w-lg bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden text-center">
            {/* Top decorative gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-blue-500" />

            {/* Glowing Success Badge */}
            <div className="relative inline-flex items-center justify-center mb-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xl shadow-emerald-500/30 ring-8 ring-emerald-500/10">
                <CheckCircle2 className="w-8 h-8" />
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">
              Logged Out Successfully
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-sm mx-auto mb-6 leading-relaxed">
              Your Vivtron session has been securely closed. All cached authorization tokens have been wiped from this device.
            </p>

            {/* Security Guarantee Cards */}
            <div className="grid grid-cols-2 gap-3 mb-6 text-left">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Token Cleared</div>
                  <div className="text-[10px] text-slate-400">JWT revoked locally</div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Access Locked</div>
                  <div className="text-[10px] text-slate-400">RBAC gate active</div>
                </div>
              </div>
            </div>

            {/* Countdown Banner */}
            <div className="mb-6 p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>
                  Redirecting to login in{' '}
                  <strong className="text-white font-mono">{countdown}s</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPaused(!isPaused)}
                className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 transition cursor-pointer"
              >
                {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <Link
                to="/evcs/login"
                className="w-full sm:flex-1 py-3 px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 group cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                <span>Log In Again</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <a
                href={PUBLIC_SITE_URL}
                className="w-full sm:flex-1 py-3 px-5 rounded-xl text-xs sm:text-sm font-bold text-slate-200 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Return to Home</span>
              </a>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Footer */}
      <footer className="p-6 text-center text-xs text-slate-400 border-t border-white/5 relative z-10">
        <p>© 2026 Vivtron Corporation & Navodaya Growth Pvt. Ltd. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default LogoutPage;
