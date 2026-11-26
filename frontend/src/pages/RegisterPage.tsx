import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  UserPlus,
  Lock,
  Mail,
  User,
  Building,
  AlertTriangle,
  RefreshCw,
  Database,
  Eye,
  EyeOff,
} from 'lucide-react';
import { registerUser } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [organization, setOrganization] = useState<string>('Apex Cyber Forensics');
  const [role, setRole] = useState<string>('INVESTIGATOR');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time password strength evaluation
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const hasLength = password.length >= 12;

  const passedChecks = [hasLower, hasUpper, hasDigit, hasSpecial, hasLength].filter(Boolean).length;
  const strengthPercent = (passedChecks / 5) * 100;

  const getStrengthLabel = () => {
    if (passedChecks <= 2) return { text: 'Weak', color: 'text-rose-400', bar: 'bg-rose-500' };
    if (passedChecks <= 4) return { text: 'Moderate', color: 'text-amber-400', bar: 'bg-amber-500' };
    return { text: 'Enterprise Compliant', color: 'text-emerald-400', bar: 'bg-emerald-500' };
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (passedChecks < 5) {
      setErrorMsg('Password does not satisfy all enterprise security requirements (min 12 chars, upper, lower, digit, special).');
      return;
    }

    setIsLoading(true);

    try {
      const res = await registerUser({
        email: email.trim().toLowerCase(),
        username: username.trim().toLowerCase(),
        password,
        full_name: fullName.trim() || undefined,
        organization: organization.trim() || undefined,
        role,
      });

      if (loginWithToken) {
        loginWithToken(res.access_token, res.user);
      }
      navigate('/setup');
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Check user credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] flex items-center justify-center p-6 text-[#CFCFCF]">
      <div className="w-full max-w-lg bg-[#252525] border border-[#545454] rounded p-8 flex flex-col gap-6 shadow-2xl">
        {/* Brand & Heading */}
        <header className="flex flex-col items-center text-center gap-2 border-b border-[#545454] pb-5">
          <div className="w-10 h-10 rounded-sm bg-[#545454] border border-[#7D7D7D] flex items-center justify-center text-[#CFCFCF]">
            <ShieldCheck className="w-5 h-5 text-[#CFCFCF]" />
          </div>
          <h1 className="font-headline text-lg font-bold text-[#CFCFCF]">
            Create Forensic Investigator Account
          </h1>
          <p className="font-body text-xs text-[#7D7D7D]">
            Credentials secured with cryptographic hash and persisted into MongoDB.
          </p>
        </header>

        {errorMsg && (
          <div className="p-3 bg-[#1A1A1A] border border-rose-800 text-rose-300 rounded text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleRegister} className="flex flex-col gap-4 text-xs">
          {/* Full Name & Organization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">Full Legal Name</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Abhiram Allada"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">Agency / Organization</label>
              <div className="relative">
                <Building className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Cyber Forensics"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
              </div>
            </div>
          </div>

          {/* Email & Username */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">Official Email Address</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type="email"
                  required
                  placeholder="investigator@agency.gov"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">User Handle / Alias</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type="text"
                  required
                  placeholder="e.g. abhiram_sec"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
              </div>
            </div>
          </div>

          {/* Assigned Role */}
          <div>
            <label className="font-bold text-[#CFCFCF] block mb-1">Investigation Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
            >
              <option value="INVESTIGATOR">Forensic Investigator (Standard Evidence & Analysis)</option>
              <option value="FORENSIC_ANALYST">Forensic Analyst (Read & Correlate Artifacts)</option>
              <option value="LEAD_INVESTIGATOR">Lead Examiner (Full Case Attestation & Admin)</option>
            </select>
          </div>

          {/* Password & Confirm Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">Master Password</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2.5 text-[#7D7D7D] hover:text-[#CFCFCF]"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#CFCFCF] block mb-1">Confirm Password</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#CFCFCF]"
                />
              </div>
            </div>
          </div>

          {/* Password Strength Meter */}
          {password && (
            <div className="p-3 bg-[#1A1A1A] border border-[#545454] rounded flex flex-col gap-2">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[#7D7D7D]">Password Security Policy:</span>
                <span className={`font-bold ${getStrengthLabel().color}`}>{getStrengthLabel().text}</span>
              </div>
              <div className="w-full bg-[#252525] h-1.5 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${getStrengthLabel().bar}`}
                  style={{ width: `${strengthPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] text-[#7D7D7D]">
                <span className={hasLength ? 'text-emerald-400' : ''}>• 12+ characters</span>
                <span className={hasUpper ? 'text-emerald-400' : ''}>• Uppercase letter</span>
                <span className={hasLower ? 'text-emerald-400' : ''}>• Lowercase letter</span>
                <span className={hasDigit ? 'text-emerald-400' : ''}>• Number (0-9)</span>
                <span className={hasSpecial ? 'text-emerald-400' : ''}>• Special character (!@#$)</span>
              </div>
            </div>
          )}

          {/* MongoDB Security Storage Badge */}
          <div className="p-3 bg-[#1A1A1A] border border-[#545454] rounded flex items-center gap-2.5 text-[11px] text-[#7D7D7D]">
            <Database className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Credentials stored securely via salted cryptographic hash in MongoDB (<strong className="text-[#CFCFCF]">forensix_ai.users</strong>).
            </span>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 rounded bg-[#CFCFCF] hover:bg-white text-[#252525] font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 mt-1"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin text-[#252525]" />
            ) : (
              <UserPlus className="w-4 h-4 text-[#252525]" />
            )}
            <span>{isLoading ? 'Creating Account...' : 'Register Investigator Account'}</span>
          </button>
        </form>

        <footer className="border-t border-[#545454] pt-4 text-center text-xs text-[#7D7D7D]">
          Already registered?{' '}
          <Link to="/login" className="text-[#CFCFCF] font-bold hover:underline">
            Sign in to existing account
          </Link>
        </footer>
      </div>
    </div>
  );
};
