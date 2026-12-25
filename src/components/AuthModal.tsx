import React, { useEffect, useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { Phone, Mail, X, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { COUNTRY_CODES, INDIAN_STATES, TRIPURA_DISTRICTS } from '../types';
import { RawLoopLogo } from './RawLoopLogo';

type AuthMode = 'login' | 'register' | 'phone' | 'forgot' | 'verify';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
    resendVerificationEmail,
    reloadAuthUser,
    sendPhoneOtp,
    verifyPhoneOtp,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Email / password fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState<string>('West Tripura');
  const [stateName, setStateName] = useState<string>('Tripura');
  const [businessName, setBusinessName] = useState('');

  // Phone OTP fields
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpCode, setOtpCode] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setNotice('');
      setOtpConfirmation(null);
      setOtpCode('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'This sign-in method is not enabled yet in your Firebase Console. Use Email & Password, or enable additional providers under Firebase Authentication → Sign-in method.';
    }
    if (
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return 'Incorrect email or password. Please check your details and try again.';
    }
    if (msg.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password should be at least 6 characters long.';
    }
    if (msg.includes('auth/too-many-requests')) {
      return 'Too many attempts. Please wait a few minutes and try again.';
    }
    if (msg.includes('auth/network-request-failed')) {
      return 'Network error. Please check your internet connection and try again.';
    }
    if (msg.includes('auth/user-disabled')) {
      return 'This account has been disabled. Please contact RawLoop support.';
    }
    if (msg.includes('auth/account-exists-with-different-credential')) {
      return 'An account already exists with this email using a different sign-in method.';
    }
    if (msg.includes('auth/billing-not-enabled') || msg.includes('auth/quota-exceeded')) {
      return 'Phone SMS OTP requires billing to be enabled in Firebase. Please sign in with Email & Password instead.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    if (msg.includes('auth/invalid-phone-number')) {
      return 'Please enter a valid mobile number with country code.';
    }
    return msg;
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await signInWithEmail(email, password);
      if (!result.verified) {
        setPendingEmail(email.trim());
        setPassword('');
        setMode('verify');
        setNotice(
          'Signed in, but your email is not verified yet. Verify it to publish listings, message sellers, and request deliveries.'
        );
        return;
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setBusy(true);
    try {
      const res = await registerWithEmail({
        fullName: fullName.trim(),
        phone: phone.trim(),
        countryCode,
        email: email.trim(),
        password,
        district,
        state: stateName,
        businessName: businessName.trim() || undefined,
      });
      setPendingEmail(email.trim());
      setPassword('');
      setMode('verify');
      if (res.verificationSent) {
        setNotice(
          `We sent a verification link to ${email.trim()}. Please open it (check your spam folder too) and return here.`
        );
      } else {
        setError(
          'Your account was created, but the verification email could not be sent right now. Click "Resend verification email" below to try again.'
        );
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const ok = await reloadAuthUser();
      if (ok) {
        onSuccess();
        onClose();
      } else {
        setError(
          'Your email is not verified yet. Open the verification link in your inbox or spam folder, then try again.'
        );
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await resendVerificationEmail();
      const targetEmail = pendingEmail || user?.email || email.trim();
      setNotice(`Verification link re-sent to ${targetEmail}. Please check your inbox and spam folder.`);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice('Password reset instructions sent to your email address.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8) {
      setError('Enter a valid phone number.');
      return;
    }
    setBusy(true);
    try {
      const confirmation = await sendPhoneOtp(`${countryCode}${digits}`, 'rawloop-recaptcha');
      setOtpConfirmation(confirmation);
      setNotice(`OTP sent to ${countryCode} ${digits}`);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation) return;
    setError('');
    setBusy(true);
    try {
      await verifyPhoneOtp(otpConfirmation, otpCode);
      onSuccess();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
      <div className="relative w-full max-w-md rounded-2xl bg-[#FAF9F3] border border-[#D8E2D4] p-6 sm:p-7 my-auto shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 p-1.5 text-[#20372A]/60 hover:text-[#174C32] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <RawLoopLogo size="md" showTagline />
          <h2 className="mt-4 text-xl font-bold text-[#174C32]">
            {mode === 'login' && 'Sign in to RawLoop'}
            {mode === 'register' && 'Create your RawLoop account'}
            {mode === 'phone' && 'Sign in with Phone OTP'}
            {mode === 'forgot' && 'Reset your password'}
            {mode === 'verify' && 'Verify your email'}
          </h2>
          <p className="text-xs text-[#20372A]/70 mt-1">
            {mode === 'verify'
              ? 'One quick step to unlock publishing, inquiries, favourites, and delivery requests.'
              : 'Connect, trade agricultural waste, fresh produce, and delivery across Tripura.'}
          </p>
        </div>

        {/* Google sign-in recommended primary option */}
        {(mode === 'login' || mode === 'register') && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-[#D8E2D4] bg-white px-4 py-2.5 text-sm font-semibold text-[#20372A] hover:bg-[#E9F0E5]/60 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-4 flex items-center gap-3 text-xs text-[#20372A]/50">
              <span className="flex-1 h-px bg-[#D8E2D4]" />
              <span>or</span>
              <span className="flex-1 h-px bg-[#D8E2D4]" />
            </div>
          </>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-4 rounded-lg border border-[#35A853]/35 bg-[#E9F0E5] px-3 py-2 text-xs text-[#174C32]">
            {notice}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleEmailLogin} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('phone');
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#174C32] hover:underline cursor-pointer"
              >
                <Phone className="h-3.5 w-3.5" />
                Use Phone OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('forgot');
                }}
                className="text-[#20372A]/70 hover:text-[#174C32] cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
            <p className="text-center text-xs text-[#20372A]/70 pt-1">
              New to RawLoop?{' '}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('register');
                }}
                className="font-semibold text-[#174C32] hover:underline cursor-pointer"
              >
                Create account
              </button>
            </p>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="rounded-lg border border-[#D8E2D4] bg-white px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="col-span-2 rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#174C32] mb-1">District</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
                >
                  {TRIPURA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#174C32] mb-1">State</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Business or Farm Name (Optional)
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Tripura Agro Fiber Collective"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Creating account…' : 'Create Account'}
            </button>
            <p className="text-center text-xs text-[#20372A]/70 pt-1">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('login');
                }}
                className="font-semibold text-[#174C32] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          </form>
        )}

        {mode === 'phone' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setError('');
                setOtpConfirmation(null);
                setMode('login');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C32] hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Email / Google
            </button>
            {!otpConfirmation ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <label className="block text-xs font-semibold text-[#174C32]">
                  Mobile Number
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="rounded-lg border border-[#D8E2D4] bg-white px-2 py-2 text-xs"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98620 00000"
                    className="col-span-2 rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div id="rawloop-recaptcha" />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Sending OTP…' : 'Send OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <label className="block text-xs font-semibold text-[#174C32]">
                  Enter 6-digit OTP
                </label>
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm font-mono tracking-widest text-center"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Verifying…' : 'Verify & Continue'}
                </button>
              </form>
            )}
          </div>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setMode('login');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C32] hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Account Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {busy ? 'Sending…' : 'Send Reset Link'}
            </button>
          </form>
        )}

        {mode === 'verify' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#D8E2D4] bg-white p-4 space-y-2">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-[#35A853] shrink-0 mt-0.5" />
                <div className="text-xs text-[#20372A]/85 leading-relaxed">
                  <p className="font-semibold text-[#174C32]">
                    {pendingEmail || user?.email || email || 'Your account email'}
                  </p>
                  <p className="mt-1">
                    Open the confirmation link sent by Firebase to verify your email address. If you
                    don&apos;t see it within a minute, check your spam or junk folder.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCheckVerified()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#174C32] py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
              {busy ? 'Checking status…' : "I've verified — Continue"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResendVerification()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#D8E2D4] bg-white py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5]/60 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              Resend verification email
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="w-full py-1.5 text-xs font-medium text-[#20372A]/70 hover:text-[#174C32] cursor-pointer"
            >
              Continue browsing for now
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
