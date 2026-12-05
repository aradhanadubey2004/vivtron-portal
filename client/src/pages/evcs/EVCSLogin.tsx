import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api, PUBLIC_SITE_URL } from '../../services/api';
import { ThemeToggle } from '../../components/common/ThemeToggle';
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
  KeyRound,
  X,
  Share2,
  Wallet,
  UserCheck,
  ArrowRight,
  Briefcase,
  Loader2,
  Copy,
  Check
} from 'lucide-react';

interface EVCSLoginProps {
  initialMode?: 'portal' | 'login' | 'register';
}

export const EVCSLogin: React.FC<EVCSLoginProps> = ({ initialMode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login, loginWithToken } = useAuth();

  // Mode: 'portal' | 'login' | 'register'
  const modeParam = searchParams.get('mode') as 'portal' | 'login' | 'register' | null;
  const [mode, setMode] = useState<'portal' | 'login' | 'register'>(
    initialMode || modeParam || 'portal'
  );

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    } else if (modeParam) {
      setMode(modeParam);
    }
  }, [initialMode, modeParam]);

  useEffect(() => {
    AOS.refresh();
  }, [mode]);

  const switchMode = (newMode: 'portal' | 'login' | 'register', initialMessage?: { type: 'success' | 'error'; text: string }) => {
    setMode(newMode);
    setSearchParams(newMode === 'portal' ? {} : { mode: newMode });
    if (initialMessage) {
      if (initialMessage.type === 'success') {
        setSuccessMessage(initialMessage.text);
        setErrorMessage('');
      } else {
        setErrorMessage(initialMessage.text);
        setSuccessMessage('');
      }
    } else {
      setErrorMessage('');
      setSuccessMessage('');
    }
  };

  // Login Form States
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Register Form States (Associate Member)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regSponsor, setRegSponsor] = useState(searchParams.get('ref') || searchParams.get('sponsor') || '');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [regLoading, setRegLoading] = useState(false);

  // Sponsor validation state
  const [sponsorStatus, setSponsorStatus] = useState<{
    loading: boolean;
    valid: boolean | null;
    name?: string;
    code?: string;
    role?: string;
    message?: string;
  }>({ loading: false, valid: null });

  // Read URL query params (?ref=... or ?sponsor=...)
  useEffect(() => {
    const refCode = searchParams.get('ref') || searchParams.get('sponsor');
    if (refCode) {
      setRegSponsor(refCode.trim());
    }
  }, [searchParams]);

  // Live Sponsor Verification on Sponsor code change
  useEffect(() => {
    const code = regSponsor.trim();
    if (!code) {
      setSponsorStatus({ loading: false, valid: null });
      return;
    }

    let active = true;
    setSponsorStatus({ loading: true, valid: null });

    const timer = setTimeout(async () => {
      try {
        const res = await api.auth.getSponsor(code);
        if (!active) return;
        if (res.success && res.sponsor) {
          setSponsorStatus({
            loading: false,
            valid: true,
            name: res.sponsor.name,
            code: res.sponsor.code,
            role: res.sponsor.role,
          });
        } else {
          setSponsorStatus({
            loading: false,
            valid: false,
            message: res.message || 'Sponsor code was not found in network.',
          });
        }
      } catch (err: any) {
        if (!active) return;
        setSponsorStatus({
          loading: false,
          valid: false,
          message: err.message || 'Sponsor code was not found in network.',
        });
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [regSponsor]);

  // Forgot password modal state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStatus, setForgotStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);


  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      const user = await login(identifier.trim(), password.trim());
      const redirectPath = (location.state as any)?.from?.pathname;
      if (redirectPath && !redirectPath.includes('/login')) {
        navigate(redirectPath, { replace: true });
      } else {
        if (user.role === 'Admin') {
          navigate('/evcs/admin/dashboard', { replace: true });
        } else {
          navigate('/evcs/employee/dashboard', { replace: true });
        }
      }
    } catch (err: any) {
      const msg = err.message || '';
      if (
        msg.toLowerCase().includes('too many') ||
        msg.toLowerCase().includes('rate limit') ||
        msg.toLowerCase().includes('blocked') ||
        msg.toLowerCase().includes('temporarily')
      ) {
        setErrorMessage(msg);
      } else {
        setErrorMessage(msg || 'Invalid credentials. Please verify your Mobile Number or Email and Password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!regSponsor.trim()) {
      setErrorMessage('Sponsor ID / Referral ID is mandatory. Registration cannot proceed without a valid sponsor.');
      return;
    }

    if (sponsorStatus.valid === false) {
      setErrorMessage(sponsorStatus.message || 'Invalid Sponsor ID / Referral ID. Please verify and try again.');
      return;
    }

    const cleanMobile = regMobile.trim().replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await api.auth.register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regMobile.trim(),
        sponsor_code: regSponsor.trim(),
        password: regPassword,
      });

      const referralId = res.user?.referral_id || cleanMobile.slice(-10);
      const emailUsed = regEmail.trim();

      // Reset registration form inputs
      setRegName('');
      setRegEmail('');
      setRegMobile('');
      setRegPassword('');
      setRegConfirmPassword('');
      setRegSponsor('');

      // Pre-fill login credentials field with Mobile Number or Email
      setIdentifier(cleanMobile.slice(-10) || emailUsed);
      setPassword('');

      // Immediately redirect to login view with clear success notification
      switchMode('login', {
        type: 'success',
        text: `Registration successful!${referralId ? ` Your Referral ID is ${referralId}.` : ''} Please enter your password to log in with your Mobile Number or Email.`
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotIdentifier.trim()) return;

    setForgotLoading(true);
    setForgotStatus(null);

    try {
      const res = await api.auth.forgotPassword(forgotIdentifier.trim());
      setForgotStatus({ type: 'success', message: res.message });
    } catch (err: any) {
      setForgotStatus({ type: 'error', message: err.message || 'Unable to process password reset request.' });
    } finally {
      setForgotLoading(false);
    }
  };

  // =========================================================================
  // VIEW 1: PORTAL WELCOME PAGE (Exact layout from user screenshot)
  // =========================================================================
  if (mode === 'portal') {
    return (
      <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex flex-col justify-between selection:bg-[#082B59] selection:text-white">
        {/* Top Navbar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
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
            </div>

            {/* Right Buttons: Login & Register */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => switchMode('login')}
                className="px-5 sm:px-7 py-2.5 rounded-lg bg-[#082B59] hover:bg-[#062042] text-white font-bold text-sm tracking-wide shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer"
              >
                Login
              </button>
              <button
                onClick={() => switchMode('register')}
                className="px-5 sm:px-7 py-2.5 rounded-lg bg-[#35C759] hover:bg-[#2eb04f] text-white font-bold text-sm tracking-wide shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer"
              >
                Register
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <main className="flex-1 flex flex-col justify-center py-12 sm:py-20">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            {/* Tag */}
            <div className="text-center" data-aos="fade-up" data-aos-duration="800">
              <span className="text-[#35C759] text-xs sm:text-sm font-bold uppercase tracking-widest font-mono">
                VIVTRON EVCS
              </span>
            </div>

            {/* Main Headline */}
            <h1
              data-aos="fade-up"
              data-aos-delay="100"
              data-aos-duration="800"
              className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-[#082B59] tracking-tight font-heading leading-[1.12] max-w-4xl mx-auto"
            >
              Welcome to your Vivtron member portal
            </h1>

            {/* Subtitle */}
            <p
              data-aos="fade-up"
              data-aos-delay="200"
              data-aos-duration="800"
              className="text-base sm:text-xl text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal"
            >
              Access your dashboard, referrals, wallet, KYC, team details, income history, and account tools from one secure place.
            </p>

            {/* Action Buttons */}
            <div
              data-aos="fade-up"
              data-aos-delay="300"
              data-aos-duration="800"
              className="flex flex-wrap items-center justify-center gap-4 pt-4"
            >
              <button
                onClick={() => switchMode('login')}
                className="px-8 sm:px-10 py-3.5 rounded-lg bg-[#082B59] hover:bg-[#062042] text-white font-bold text-base tracking-wide shadow-lg shadow-[#082B59]/25 transition hover:scale-105 active:scale-95 cursor-pointer"
              >
                Login to Account
              </button>
              <button
                onClick={() => switchMode('register')}
                className="px-8 sm:px-10 py-3.5 rounded-lg bg-[#35C759] hover:bg-[#2eb04f] text-white font-bold text-base tracking-wide shadow-lg shadow-[#35C759]/25 transition hover:scale-105 active:scale-95 cursor-pointer"
              >
                Create Account
              </button>
            </div>


            {/* 4 Feature Cards (from User Screenshot) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-12 text-left">
              <div
                data-aos="fade-up"
                data-aos-delay="100"
                data-aos-duration="800"
                className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#082B59]/30 transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#082B59]/10 text-[#082B59] flex items-center justify-center mb-3 group-hover:scale-110 transition">
                  <ShieldCheck className="w-5 h-5 text-[#35C759]" />
                </div>
                <h3 className="text-base font-bold text-[#082B59] font-heading mb-1.5">Secure Login</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Members can access their account dashboard and portal tools safely.
                </p>
              </div>

              <div
                data-aos="fade-up"
                data-aos-delay="200"
                data-aos-duration="800"
                className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#35C759]/30 transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#35C759]/10 text-[#35C759] flex items-center justify-center mb-3 group-hover:scale-110 transition">
                  <Share2 className="w-5 h-5 text-[#35C759]" />
                </div>
                <h3 className="text-base font-bold text-[#082B59] font-heading mb-1.5">Referral Tracking</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  View referral details and share your member referral links.
                </p>
              </div>

              <div
                data-aos="fade-up"
                data-aos-delay="300"
                data-aos-duration="800"
                className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#082B59]/30 transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#082B59]/10 text-[#082B59] flex items-center justify-center mb-3 group-hover:scale-110 transition">
                  <Wallet className="w-5 h-5 text-[#35C759]" />
                </div>
                <h3 className="text-base font-bold text-[#082B59] font-heading mb-1.5">Wallet & Income</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Track wallet balance, income history, withdrawals, and payouts.
                </p>
              </div>

              <div
                data-aos="fade-up"
                data-aos-delay="400"
                data-aos-duration="800"
                className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md hover:border-[#35C759]/30 transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#35C759]/10 text-[#35C759] flex items-center justify-center mb-3 group-hover:scale-110 transition">
                  <UserCheck className="w-5 h-5 text-[#35C759]" />
                </div>
                <h3 className="text-base font-bold text-[#082B59] font-heading mb-1.5">KYC & Profile</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Manage KYC, bank details, profile information, and account settings.
                </p>
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>© {new Date().getFullYear()} Vivtron EVCS. Powered By Navodaya Growth Pvt. Ltd.</p>
            <div className="flex items-center gap-4">
              <a href={PUBLIC_SITE_URL} className="text-[#082B59] hover:underline font-semibold">
                Back to Vivtron EVCS Home
              </a>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: LOGIN PAGE (Associate Member Log In)
  // =========================================================================
  if (mode === 'login') {
    return (
      <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex flex-col justify-between selection:bg-[#082B59] selection:text-white">
        {/* Top Header Navigation */}
        <header className="max-w-[1040px] mx-auto w-full px-4 sm:px-6 py-4 flex items-center justify-between">
          <a href={PUBLIC_SITE_URL} className="flex items-center gap-2">
            <img src="/images/vivtron-ve-logo.png" alt="Vivtron EVCS" className="h-9 w-auto object-contain" />
          </a>
          <button
            onClick={() => switchMode('portal')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#082B59] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portal</span>
          </button>
        </header>

        {/* Login Card */}
        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <div
            data-aos="zoom-in"
            data-aos-duration="700"
            className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200/90 overflow-hidden max-w-[920px] w-full grid grid-cols-1 md:grid-cols-12 min-h-[500px]"
          >
            {/* Left Column: Log In Form */}
            <div className="md:col-span-6 p-7 sm:p-9 lg:p-11 flex flex-col justify-center">
              <div>
                {/* Logo Centered on left side */}
                <div className="flex flex-col items-center mb-6">
                  <img
                    src="/images/vivtron-ve-logo.png"
                    alt="Vivtron EVCS Logo"
                    className="h-12 w-auto object-contain mb-2"
                  />
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#082B59] font-heading tracking-tight">
                    Log In
                  </h2>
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
                  {/* Login ID Input */}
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
                        placeholder="Enter mobile number or email"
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
                        placeholder="Enter password"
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

                  {/* Remember Me & Forgot Password Row */}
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
                      onClick={() => {
                        setShowForgotModal(true);
                        setForgotIdentifier(identifier);
                        setForgotStatus(null);
                      }}
                      className="text-[#082B59] hover:underline font-bold cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {/* Login Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[#082B59] hover:bg-[#062042] text-white font-bold text-sm tracking-wide shadow-md shadow-[#082B59]/20 transition hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer mt-2"
                  >
                    {loading ? <span>Logging In...</span> : <span>Log In</span>}
                  </button>
                </form>


                {/* Registration Link */}
                <div className="mt-4 text-center text-xs text-slate-500 font-medium">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-bold text-[#35C759] hover:underline cursor-pointer"
                  >
                    Register
                  </button>
                </div>
              </div>
            </div>


            {/* Right Column: Clean Illustration Banner */}
            <div className="hidden md:flex md:col-span-6 bg-gradient-to-br from-[#082B59] to-[#051C3B] p-8 sm:p-10 lg:p-12 flex-col justify-between relative overflow-hidden text-white">
              {/* Subtle Ambient Glows */}
              <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none"></div>
              <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-blue-500/10 blur-3xl pointer-events-none"></div>

              {/* Title Header */}
              <div className="relative z-10 text-center">
                <h3 className="text-2xl sm:text-3xl font-extrabold font-heading text-white tracking-tight">
                  Powering Sustainable Mobility
                </h3>
                <p className="text-xs sm:text-sm text-slate-300/80 mt-1.5 font-medium">
                  Smart EV Charging & Infrastructure
                </p>
              </div>

              {/* Centered Transparent Illustration */}
              <div className="relative z-10 flex items-center justify-center my-auto py-4">
                <img
                  src="/images/login-illustration.png"
                  alt="Vivtron EVCS"
                  className="max-h-60 sm:max-h-72 w-auto object-contain drop-shadow-2xl"
                  onError={(e) => {
                    (e.target as any).style.display = 'none';
                  }}
                />
              </div>

              {/* Clean Minimal Security Badge */}
              <div className="relative z-10 flex items-center justify-center gap-2 text-xs text-slate-300/80 border-t border-white/10 pt-4">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Secure & Encrypted Access</span>
              </div>
            </div>
          </div>
        </main>

        {/* Forgot Password Modal */}
        {showForgotModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95">
              <button
                onClick={() => setShowForgotModal(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <KeyRound className="w-6 h-6" />
              </div>

              <h3 className="text-xl font-bold text-slate-900 font-heading">
                Reset Password
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-6">
                Enter your registered Mobile Number or Email and we will issue reset instructions.
              </p>

              {forgotStatus && (
                <div
                  className={`mb-5 p-3.5 rounded-2xl text-xs flex items-start gap-2.5 ${forgotStatus.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-300 text-emerald-800'
                    : 'bg-red-50 border border-red-300 text-red-800'
                    }`}
                >
                  {forgotStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>{forgotStatus.message}</span>
                </div>
              )}

              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Mobile Number or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or rahul@example.com"
                    className="w-full px-4 py-3 rounded-lg bg-slate-50 border border-slate-300 focus:border-[#082B59] text-sm text-slate-900 placeholder-slate-400 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setForgotStatus(null);
                    }}
                    className="px-5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-6 py-2.5 rounded-lg bg-[#082B59] hover:bg-[#062042] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                  >
                    {forgotLoading ? 'Processing...' : 'Send Reset Link'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <footer className="py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Vivtron EVCS. All rights reserved.
        </footer>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: REGISTER PAGE (Associate Member Registration)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex flex-col justify-between selection:bg-[#082B59] selection:text-white">
      {/* Top Header Navigation */}
      <header className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-4 flex items-center justify-between">
        <a href={PUBLIC_SITE_URL} className="flex items-center gap-2">
          <img src="/images/vivtron-ve-logo.png" alt="Vivtron EVCS" className="h-9 w-auto object-contain" />
        </a>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                switchMode('portal');
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#082B59] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portal</span>
          </button>
        </div>
      </header>

      {/* Register Form Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div
          data-aos="zoom-in"
          data-aos-duration="700"
          className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-8 sm:p-10 max-w-md w-full"
        >
          {/* Centered Logo at top */}
          <div className="flex flex-col items-center mb-4">
            <img
              src="/images/vivtron-ve-logo.png"
              alt="Vivtron EVCS Logo"
              className="h-14 w-auto object-contain mb-2"
            />
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#082B59] font-heading">
              Member Registration
            </h2>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Ramesh Sharma"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] text-sm text-slate-900 outline-none transition"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] text-sm text-slate-900 outline-none transition"
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={regMobile}
                onChange={(e) => setRegMobile(e.target.value)}
                placeholder="Enter 10 digit mobile number"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] text-sm text-slate-900 placeholder-slate-400 outline-none transition"
              />
            </div>

            {/* Sponsor ID / Referral ID */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Sponsor ID / Referral ID <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={regSponsor}
                  onChange={(e) => setRegSponsor(e.target.value.trim())}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono tracking-wider text-slate-900 outline-none transition ${sponsorStatus.valid === true
                    ? 'border-emerald-500 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500'
                    : sponsorStatus.valid === false
                      ? 'border-red-500 focus:border-red-600 focus:ring-1 focus:ring-red-500'
                      : 'border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59]'
                    }`}
                />
                {sponsorStatus.loading && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-sans">
                    Checking...
                  </div>
                )}
              </div>
              {sponsorStatus.valid === true && sponsorStatus.name && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Sponsor: {sponsorStatus.name}</span>
                </div>
              )}
              {sponsorStatus.valid === false && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{sponsorStatus.message || 'Invalid Sponsor ID / Referral ID.'}</span>
                </div>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] text-sm text-slate-900 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showRegPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showRegConfirmPassword ? 'text' : 'password'}
                  required
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] text-sm text-slate-900 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showRegConfirmPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={regLoading}
              className="w-full py-3 rounded-lg bg-[#35C759] hover:bg-[#2eb04f] text-white font-bold text-sm tracking-wide shadow-md transition hover:scale-[1.01] active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {regLoading ? 'Registering Member Account...' : 'Register as Member'}
            </button>
          </form>

          {/* Switch back to Log In */}
          <div className="mt-5 text-center text-xs text-slate-600">
            Already have a Member account?{' '}
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="font-bold text-[#082B59] hover:underline cursor-pointer"
            >
              Log In here
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Vivtron EVCS. All rights reserved.
      </footer>
    </div>
  );
};
