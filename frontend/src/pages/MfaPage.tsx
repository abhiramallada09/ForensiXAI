import React, { useState, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Key,
  ShieldCheck,
  Usb,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { verifyMfaChallenge } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const MfaPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithToken } = useAuth();

  const userIdentifier = (location.state as any)?.identifier || 'lead.examiner@forensix.internal';

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [useRecovery, setUseRecovery] = useState<boolean>(false);
  const [recoveryCode, setRecoveryCode] = useState<string>('');

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (!clean && value !== '') return;

    const newDigits = [...digits];
    newDigits[index] = clean.slice(-1);
    setDigits(newDigits);
    setErrorMsg(null);

    // Auto-advance
    if (clean && index < 5) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      const newDigits = [...digits];
      for (let i = 0; i < pasted.length; i++) {
        newDigits[i] = pasted[i];
      }
      setDigits(newDigits);
      if (pasted.length === 6) {
        inputRefs[5].current?.focus();
      }
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = useRecovery ? recoveryCode.trim() : digits.join('');
    if (!code || (!useRecovery && code.length !== 6)) {
      setErrorMsg('Please enter a complete 6-digit challenge code.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await verifyMfaChallenge(userIdentifier, code);
      if (loginWithToken) {
        loginWithToken(res.access_token, res.user);
      }
      navigate('/');
    } catch (err: any) {
      setErrorMsg(err.message || 'MFA validation failed. Check your authenticator.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleHardwareKey = () => {
    setErrorMsg('Hardware key (FIDO2/WebAuthn) prompt initiated. Touch your physical security token.');
    setTimeout(() => {
      // Simulate hardware key challenge resolution
      setDigits(['4', '8', '2', '9', '1', '0']);
      setErrorMsg(null);
    }, 1500);
  };

  return (
    <main className="min-h-screen bg-[#1A1A1A] flex items-center justify-center p-6 text-[#CFCFCF]">
      <div className="w-full max-w-md bg-[#252525] border border-[#545454] rounded p-8 flex flex-col gap-6 shadow-2xl">
        {/* Centered Brand & Challenge Header */}
        <header className="flex flex-col items-center text-center gap-2 border-b border-[#545454] pb-5">
          <div className="w-10 h-10 rounded-sm bg-[#545454] border border-[#7D7D7D] flex items-center justify-center text-[#CFCFCF]">
            <Key className="w-5 h-5 text-[#CFCFCF]" />
          </div>
          <h1 className="font-headline text-lg font-bold text-[#CFCFCF]">
            Multi-Factor Verification
          </h1>
          <p className="font-mono text-xs text-[#7D7D7D] truncate max-w-xs">
            {userIdentifier}
          </p>
        </header>

        {errorMsg && (
          <div className="p-3 bg-[#1A1A1A] border border-rose-800 text-rose-300 rounded text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="flex flex-col gap-5">
          {!useRecovery ? (
            <div className="flex flex-col gap-2">
              <span className="font-label text-xs text-[#7D7D7D] text-center font-medium">
                Enter 6-digit authenticator code
              </span>
              <div className="grid grid-cols-6 gap-2" onPaste={handlePaste}>
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={inputRefs[idx]}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="h-12 text-center rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] font-mono text-lg font-bold focus:border-[#CFCFCF] focus:outline-none"
                    autoFocus={idx === 0}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <span className="font-label text-xs text-[#7D7D7D]">
                Enter Emergency Recovery Key
              </span>
              <input
                type="text"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                placeholder="RECOVERY-XXXX-XXXX"
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </div>
          )}

          <div className="flex justify-center pt-1">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-sm bg-[#CFCFCF] hover:bg-white text-[#252525] font-label text-xs font-bold transition-colors disabled:opacity-50"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin text-[#252525]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#252525]" />
              )}
              <span>{isLoading ? 'Verifying Challenge...' : 'Verify & Sign In'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleHardwareKey}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-[#1A1A1A] text-[#7D7D7D] hover:text-[#CFCFCF] border border-[#545454] hover:border-[#7D7D7D] text-xs font-semibold transition-colors"
          >
            <Usb className="w-4 h-4" />
            <span>Use Hardware Security Key (FIDO2)</span>
          </button>
        </form>

        <footer className="border-t border-[#545454] pt-4 flex items-center justify-between text-xs">
          <Link to="/login" className="text-[#7D7D7D] hover:text-[#CFCFCF] transition-colors">
            Back to Login
          </Link>
          <button
            type="button"
            onClick={() => setUseRecovery(!useRecovery)}
            className="text-[#CFCFCF] hover:underline"
          >
            {useRecovery ? 'Use authenticator code' : 'Use recovery code'}
          </button>
        </footer>
      </div>
    </main>
  );
};
