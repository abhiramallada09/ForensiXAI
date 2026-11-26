import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Shield,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Lock,
  Terminal,
  FileCheck,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { forgotPasswordReset } from '../api/client';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, signup, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showForgotPass, setShowForgotPass] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sign In Form State — Securely empty by default
  const [loginIdent, setLoginIdent] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');

  // Sign Up Form State
  const [signupFullName, setSignupFullName] = useState<string>('');
  const [signupEmail, setSignupEmail] = useState<string>('');
  const [signupUsername, setSignupUsername] = useState<string>('');
  const [signupRole] = useState<string>('Lead Forensic Examiner');
  const [signupPassword, setSignupPassword] = useState<string>('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState<string>('');

  // Forgot Password State
  const [forgotIdent, setForgotIdent] = useState<string>('');
  const [forgotNewPassword, setForgotNewPassword] = useState<string>('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState<string>('');

  // Redirect if already authenticated
  React.useEffect(() => {
    if (isAuthenticated) {
      const from = (location.state as any)?.from?.pathname || '/';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginIdent.trim() || !loginPassword) {
      setErrorMessage('Please enter your authorized username or email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login({
        username_or_email: loginIdent.trim(),
        password: loginPassword,
      });
      setSuccessMessage(`Authenticated as ${user.full_name || user.username}. Initializing secure session...`);
      setTimeout(() => {
        navigate('/');
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!signupEmail.trim() || !signupUsername.trim() || !signupPassword) {
      setErrorMessage('Please fill in all required registration fields.');
      return;
    }

    if (signupPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long with uppercase, number & symbol.');
      return;
    }

    if (signupPassword !== signupConfirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await signup({
        email: signupEmail.trim(),
        username: signupUsername.trim(),
        password: signupPassword,
        full_name: signupFullName.trim() || 'Forensic Examiner',
        role: signupRole,
      });
      setSuccessMessage(`Investigator account registered for ${user.username}. Initializing session...`);
      setTimeout(() => {
        navigate('/');
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed. Email or username may already exist.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!forgotIdent.trim() || !forgotNewPassword) {
      setErrorMessage('Please enter your authorized username or email and your new password.');
      return;
    }

    if (forgotNewPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long with uppercase, number & symbol.');
      return;
    }

    if (forgotNewPassword !== forgotConfirmPassword) {
      setErrorMessage('New passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await forgotPasswordReset({
        username_or_email: forgotIdent.trim(),
        new_password: forgotNewPassword,
        confirm_password: forgotConfirmPassword,
      });
      setSuccessMessage(res.message || 'Password reset successfully! Please sign in with your new credentials.');
      setLoginIdent(forgotIdent.trim());
      setLoginPassword('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setTimeout(() => {
        setActiveTab('signin');
      }, 1500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset password. Please check your username or email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#CFCFCF] flex flex-col justify-between selection:bg-[#545454] selection:text-[#CFCFCF]">
      {/* Top Forensic Portal Header */}
      <header className="h-14 bg-[#252525] border-b border-[#545454] px-6 sm:px-8 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-sm bg-[#252525] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
            <Shield className="w-4 h-4 text-[#CFCFCF]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-headline text-base text-[#CFCFCF] font-bold tracking-tight">
              ForensiX AI
            </span>
            <span className="font-mono text-xs text-[#7D7D7D] hidden sm:inline">
              SECURE INVESTIGATION CONSOLE
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#252525] text-[#CFCFCF] border border-[#545454] font-mono text-[11px] uppercase font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#CFCFCF] animate-pulse"></span>
            ACTIVE PORTAL
          </span>
          <span className="font-mono text-xs text-[#7D7D7D] hidden md:inline">
            ISO/IEC 27037 · FRE 902(14)
          </span>
        </div>
      </header>

      {/* Centered Access Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl bg-[#252525] border border-[#545454] rounded-sm grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl">

          {/* Left 7 Cols: Investigator Sign-In / Sign-Up Form */}
          <section className="md:col-span-7 p-6 sm:p-8 flex flex-col gap-5">
            <header className="flex flex-col gap-1 border-b border-[#545454] pb-4">
              <div className="flex items-center justify-between">
                <h1 className="font-headline text-lg text-[#CFCFCF] font-bold">
                  {activeTab === 'signin'
                    ? 'Investigator Authentication'
                    : activeTab === 'signup'
                    ? 'Register DFIR Account'
                    : 'Recover Access Credentials'}
                </h1>
                <div className="flex items-center gap-1 bg-[#1A1A1A] p-0.5 rounded-sm border border-[#545454] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('signin');
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`px-3 py-1 rounded-sm font-label text-xs font-semibold transition-colors ${
                      activeTab === 'signin'
                        ? 'bg-[#545454] text-[#CFCFCF]'
                        : 'text-[#7D7D7D] hover:text-[#CFCFCF]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('signup');
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`px-3 py-1 rounded-sm font-label text-xs font-semibold transition-colors ${
                      activeTab === 'signup'
                        ? 'bg-[#545454] text-[#CFCFCF]'
                        : 'text-[#7D7D7D] hover:text-[#CFCFCF]'
                    }`}
                  >
                    Register
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('forgot');
                      setForgotIdent(loginIdent);
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`px-3 py-1 rounded-sm font-label text-xs font-semibold transition-colors ${
                      activeTab === 'forgot'
                        ? 'bg-[#545454] text-[#CFCFCF]'
                        : 'text-[#7D7D7D] hover:text-[#CFCFCF]'
                    }`}
                  >
                    Forgot?
                  </button>
                </div>
              </div>
              <p className="font-body text-xs text-[#7D7D7D] mt-1">
                {activeTab === 'signin'
                  ? 'Authenticate with your assigned forensic agency credentials.'
                  : activeTab === 'signup'
                  ? 'Provision an authorized digital forensics account in the secure repository.'
                  : 'Recover your account and securely reset your password key.'}
              </p>
            </header>

            {/* Error & Success Banners */}
            {errorMessage && (
              <div className="p-3 bg-[#1A1A1A] border border-[#EF4444] rounded-sm text-[#EF4444] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3 bg-[#1A1A1A] border border-[#22C55E] rounded-sm text-[#22C55E] text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22C55E]" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* SIGN IN FORM */}
            {activeTab === 'signin' ? (
              <form onSubmit={handleSignIn} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs text-[#CFCFCF] font-medium">Username or Email Address</span>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginIdent}
                    onChange={(e) => setLoginIdent(e.target.value)}
                    placeholder="Enter your username or email..."
                    className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] placeholder-[#7D7D7D] font-body text-xs focus:border-[#CFCFCF] focus:outline-none transition-colors"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-xs text-[#CFCFCF] font-medium">Password</span>
                    <span className="font-mono text-[10px] text-[#7D7D7D]">Encrypted Transport</span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your security password..."
                      className="w-full pl-3 pr-10 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] placeholder-[#7D7D7D] font-body text-xs focus:border-[#CFCFCF] focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 text-[#7D7D7D] hover:text-[#CFCFCF]"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-end -mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('forgot');
                      setForgotIdent(loginIdent);
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="font-mono text-[11px] text-[#7D7D7D] hover:text-[#CFCFCF] underline underline-offset-2 transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] border border-[#7D7D7D] font-label text-xs font-semibold transition-colors disabled:opacity-50 mt-1 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isSubmitting ? 'Authenticating...' : 'Authenticate & Enter Console'}</span>
                </button>
              </form>
            ) : activeTab === 'signup' ? (
              /* SIGN UP FORM */
              <form onSubmit={handleSignUp} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">Full Name</span>
                    <input
                      type="text"
                      required
                      value={signupFullName}
                      onChange={(e) => setSignupFullName(e.target.value)}
                      placeholder="e.g. Lead Examiner"
                      className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">Username</span>
                    <input
                      type="text"
                      required
                      value={signupUsername}
                      onChange={(e) => setSignupUsername(e.target.value)}
                      placeholder="e.g. examiner01"
                      className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-[#CFCFCF]">Email Address</span>
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="examiner@forensix.internal"
                    className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">Password</span>
                    <input
                      type="password"
                      required
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Min 8 characters..."
                      className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">Confirm Password</span>
                    <input
                      type="password"
                      required
                      value={signupConfirmPassword}
                      onChange={(e) => setSignupConfirmPassword(e.target.value)}
                      placeholder="Re-type password..."
                      className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] border border-[#7D7D7D] font-label text-xs font-semibold transition-colors disabled:opacity-50 mt-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmitting ? 'Registering...' : 'Complete Registration'}</span>
                </button>
              </form>
            ) : (
              /* FORGOT PASSWORD FORM */
              <form onSubmit={handleForgotPassword} className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs text-[#CFCFCF]">Authorized Username or Email</span>
                  <input
                    type="text"
                    required
                    value={forgotIdent}
                    onChange={(e) => setForgotIdent(e.target.value)}
                    placeholder="e.g. abhiram or investigator@forensix.ai"
                    className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">New Password</span>
                    <div className="relative flex items-center">
                      <input
                        type={showForgotPass ? 'text' : 'password'}
                        required
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Min 8 characters..."
                        className="w-full pl-3 pr-8 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotPass(!showForgotPass)}
                        className="absolute right-2 text-[#7D7D7D] hover:text-[#CFCFCF]"
                        title={showForgotPass ? 'Hide password' : 'Show password'}
                      >
                        {showForgotPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#CFCFCF]">Confirm New Password</span>
                    <input
                      type="password"
                      required
                      value={forgotConfirmPassword}
                      onChange={(e) => setForgotConfirmPassword(e.target.value)}
                      placeholder="Re-type password..."
                      className="w-full px-3 py-1.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] text-xs placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="text-[10px] font-mono text-[#7D7D7D] bg-[#1A1A1A] p-2 rounded-sm border border-[#545454]">
                  Complexity requirements: Min 8 chars, 1 uppercase, 1 digit, 1 symbol (!@#$%^&*)
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] border border-[#7D7D7D] font-label text-xs font-semibold transition-colors disabled:opacity-50 mt-1 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isSubmitting ? 'Resetting Password...' : 'Reset Password & Unlock Account'}</span>
                </button>

                <div className="flex items-center justify-center mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('signin');
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7D7D7D] hover:text-[#CFCFCF] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Sign In</span>
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Right 5 Cols: Security Posture & Custody Controls */}
          <aside className="md:col-span-5 bg-[#1A1A1A] border-t md:border-t-0 md:border-l border-[#545454] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between border-b border-[#545454] pb-3">
                <span className="font-label text-xs text-[#7D7D7D] uppercase font-semibold">
                  SECURITY CONTROLS
                </span>
                <Lock className="w-4 h-4 text-[#7D7D7D]" />
              </div>

              <ul className="flex flex-col gap-4 text-xs">
                <li className="flex items-start gap-3">
                  <Shield className="w-4 h-4 text-[#CFCFCF] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-headline text-xs text-[#CFCFCF] block font-bold">
                      Zero-Trust Access
                    </span>
                    <span className="font-body text-[11px] text-[#7D7D7D]">
                      Strict RBAC enforcement prevents unauthorized cross-docket access.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <FileCheck className="w-4 h-4 text-[#CFCFCF] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-headline text-xs text-[#CFCFCF] block font-bold">
                      FRE 902(14) Custody Seal
                    </span>
                    <span className="font-body text-[11px] text-[#7D7D7D]">
                      Every session action and evidence query is cryptographically audited.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <Terminal className="w-4 h-4 text-[#CFCFCF] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-headline text-xs text-[#CFCFCF] block font-bold">
                      Tamper-Resistant Ledger
                    </span>
                    <span className="font-body text-[11px] text-[#7D7D7D]">
                      Volatile memory artifacts are hashed with SHA-256 upon acquisition.
                    </span>
                  </div>
                </li>
              </ul>
            </div>

            <div className="border-t border-[#545454] pt-4 flex flex-col gap-1 text-[11px] text-[#7D7D7D] font-mono">
              <div className="flex justify-between">
                <span>ENCRYPTION:</span>
                <span className="text-[#CFCFCF]">AES-256-GCM / TLS 1.3</span>
              </div>
              <div className="flex justify-between">
                <span>AUDIT STANDARD:</span>
                <span className="text-[#CFCFCF]">ISO/IEC 27037:2012</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Compliance Footer */}
      <footer className="h-10 border-t border-[#545454] px-6 sm:px-8 flex items-center justify-between text-[11px] text-[#7D7D7D] bg-[#252525] font-mono">
        <div className="flex items-center gap-4">
          <span>FORENSIX AI DFIR</span>
          <span className="hidden sm:inline">AUTHENTICATION GATEWAY</span>
        </div>
        <div>
          <span>SESSION PRIVACY PROTECTED</span>
        </div>
      </footer>
    </div>
  );
};
