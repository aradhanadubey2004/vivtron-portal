import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PUBLIC_SITE_URL } from '../../services/api';
import AOS from 'aos';
import {
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Briefcase,
  Sparkles,
  ArrowRight,
  Headphones,
  Check
} from 'lucide-react';

export const EmployeeLogin: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, logout } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    AOS.refresh();
  }, []);


  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const user = await login(identifier.trim(), password, 'employee');

      // Admin is NOT allowed to log in via Employee Login portal!
      if (user.role === 'Admin') {
        logout();
        setErrorMessage('Admin login is not allowed from Employee Login. Please use the main Login button to access the Admin Portal.');
        setLoading(false);
        return;
      }

      setSuccessMessage(`Welcome back, ${user.name}! Redirecting to employee portal...`);

      const redirectPath = (location.state as any)?.from?.pathname;
      setTimeout(() => {
        if (redirectPath && !redirectPath.includes('/login')) {
          navigate(redirectPath, { replace: true });
        } else {
          navigate('/evcs/employee/dashboard', { replace: true });
        }
      }, 500);
    } catch (err: any) {
      setErrorMessage(
        err.message || 'Invalid credentials. Please check your Mobile Number / Email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex flex-col justify-between selection:bg-[#082B59] selection:text-white">
      {/* Top Header Navigation */}
      <header className="max-w-[1040px] mx-auto w-full px-4 sm:px-6 py-4 flex items-center justify-between">
        <a href={PUBLIC_SITE_URL} className="flex items-center gap-2.5">
          <img
            src="/images/vivtron-ve-logo.png"
            alt="Vivtron EVCS"
            className="w-[70px] sm:w-[82px] h-auto max-h-[58px] object-contain"
          />
          <span className="font-extrabold text-lg sm:text-xl tracking-tight text-[#082B59] font-heading hidden xs:inline">
            VIVTRON EVCS
          </span>
        </a>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/evcs/login"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold border border-slate-200 shadow-2xs transition"
          >
            <UserIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>Associate Login</span>
          </Link>
          <a
            href={PUBLIC_SITE_URL}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#082B59] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div
          data-aos="zoom-in"
          data-aos-duration="700"
          className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200/90 overflow-hidden max-w-[920px] w-full grid grid-cols-1 md:grid-cols-12 min-h-[520px]"
        >
          {/* Left Column: Staff Log In Form */}
          <div className="md:col-span-6 p-7 sm:p-9 lg:p-11 flex flex-col justify-center">
            <div>
              {/* Badge & Title */}
              <div className="flex flex-col items-center mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-orange-100 text-orange-700 border border-orange-200 mb-3">
                  <Briefcase className="w-3.5 h-3.5" />
                  Employee Portal
                </span>
                <img
                  src="/images/vivtron-ve-logo.png"
                  alt="Vivtron EVCS Logo"
                  className="h-11 w-auto object-contain mb-2"
                />
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#082B59] font-heading tracking-tight">
                  Employee Login
                </h2>
                <p className="text-xs text-slate-500 mt-1 text-center">
                  Sign in with your registered Mobile Number or Email
                </p>
              </div>

              {/* Error or Success Alert */}
              {errorMessage && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}
              {successMessage && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Identifier Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Mobile Number or Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <UserIcon className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. 9876543210 or employee@vivtron.com"
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:bg-white focus:border-[#082B59] focus:ring-3 focus:ring-[#082B59]/10 transition shadow-2xs"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:bg-white focus:border-[#082B59] focus:ring-3 focus:ring-[#082B59]/10 transition shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember Me & Help Row */}
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 font-medium select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded text-[#082B59] border-slate-300 focus:ring-[#082B59]"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHelpModal(true)}
                    className="text-[#082B59] hover:underline font-bold cursor-pointer"
                  >
                    Need Help?
                  </button>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#082B59] hover:bg-[#062042] text-white font-bold text-sm tracking-wide shadow-md shadow-[#082B59]/20 transition hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
                >
                  {loading ? <span>Authenticating...</span> : <span>Employee Sign In</span>}
                </button>
              </form>


              {/* Switch to Associate Portal */}
              <div className="mt-4 text-center text-xs text-slate-500 font-medium">
                Not an employee?{' '}
                <Link
                  to="/evcs/login"
                  className="font-bold text-[#082B59] hover:underline cursor-pointer"
                >
                  Associate Member Login →
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Employee Banner */}
          <div className="hidden md:flex md:col-span-6 bg-gradient-to-br from-[#082B59] via-[#07244C] to-[#04162E] p-8 sm:p-10 lg:p-12 flex-col justify-between relative overflow-hidden text-white">
            {/* Subtle Ambient Glows */}
            <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-orange-500/10 blur-3xl pointer-events-none"></div>
            <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-blue-500/15 blur-3xl pointer-events-none"></div>

            {/* Title Header */}
            <div className="relative z-10 text-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/10 text-orange-300 border border-white/10 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                Operations & Maintenance
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold font-heading text-white tracking-tight">
                Vivtron Employee Portal
              </h3>
              <p className="text-xs sm:text-sm text-slate-300/80 mt-1.5 font-medium">
                Dispatch, station diagnostics, tasks, and fleet oversight
              </p>
            </div>

            {/* Centered Transparent Illustration */}
            <div className="relative z-10 flex items-center justify-center my-auto py-4">
              <img
                src="/images/login-illustration.png"
                alt="Vivtron EVCS Staff"
                className="max-h-56 sm:max-h-64 w-auto object-contain drop-shadow-2xl"
                onError={(e) => {
                  (e.target as any).style.display = 'none';
                }}
              />
            </div>

            {/* Security Notice */}
            <div className="relative z-10 flex items-center justify-center gap-2 text-xs text-slate-300/80 border-t border-white/10 pt-4">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Authorized Personnel Only • Corporate SSO & 256-bit TLS</span>
            </div>
          </div>
        </div>
      </main>

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Employee Support</h3>
                <p className="text-xs text-slate-500">Corporate Account & Password Recovery</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              For security compliance, password resets and account unlock requests for employee accounts must be initiated via the Vivtron IT Helpdesk or your team administrator.
            </p>
            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 mb-5 border border-slate-200">
              <p className="text-slate-500">
                IT Helpdesk:{' '}
                <span className="font-semibold text-slate-800">it-support@vivtron.com</span>
              </p>
              <p className="text-slate-500">
                Admin Hotline:{' '}
                <span className="font-semibold text-slate-800">+1 (555) 019-2831</span>
              </p>
            </div>
            <button
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#082B59] text-white text-xs font-bold hover:bg-[#062042] transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} Vivtron EVCS. Powered By Navodaya Growth Pvt. Ltd.</p>
          <div className="flex items-center gap-4">
            <Link to="/evcs/login" className="text-[#082B59] hover:underline font-semibold">
              Associate Login
            </Link>
            <span>•</span>
            <a href={PUBLIC_SITE_URL} className="text-[#082B59] hover:underline font-semibold">
              Back to Vivtron EVCS Home
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

