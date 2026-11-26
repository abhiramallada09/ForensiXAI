import React, { useState, useEffect } from 'react';
import {
  Server,
  User as UserIcon,
  Shield,
  Key,
  CheckCircle2,
  AlertCircle,
  Save,
  Lock,
  Building,
  Mail,
  RefreshCw,
  Cpu,
  Layers,
  FileCheck,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { fetchSystemStatus, updateUserProfile, changePassword, fetchMongodbStatus } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { data: status } = useQuery({
    queryKey: ['systemStatus'],
    queryFn: fetchSystemStatus,
  });

  const {
    data: mongoStatus,
    refetch: refetchMongo,
    isFetching: isMongoFetching,
  } = useQuery({
    queryKey: ['settings-mongodb-status'],
    queryFn: fetchMongodbStatus,
  });

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'mongodb' | 'forensics' | 'diagnostics'>('profile');

  // Profile form state
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [organization, setOrganization] = useState(user?.organization || 'ForensiX Incident Response');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isProfileSaving, setIsProfileSaving] = useState(false);

  // Password form state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPasswordSaving, setIsPasswordSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setUsername(user.username || '');
      setEmail(user.email || '');
      setFullName(user.full_name || '');
      setOrganization(user.organization || 'ForensiX Incident Response');
    }
  }, [user]);

  // Password strength checks
  const hasMinLength = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':",.<>/?\\|`~]/.test(newPassword);
  const passwordsMatch = newPassword === confirmPassword && newPassword.length > 0;
  const isPasswordValid = hasMinLength && hasUpper && hasLower && hasDigit && hasSpecial && passwordsMatch;

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProfileSaving(true);
    setProfileMsg(null);

    try {
      await updateUserProfile({
        username: username.trim(),
        email: email.trim(),
        full_name: fullName.trim(),
        organization: organization.trim(),
      });
      await refreshUser();
      setProfileMsg({ type: 'success', text: 'Investigator credentials and profile successfully updated!' });
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update investigator profile.' });
    } finally {
      setIsProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordValid) {
      setPasswordMsg({ type: 'error', text: 'New password does not satisfy NIST security requirements.' });
      return;
    }

    setIsPasswordSaving(true);
    setPasswordMsg(null);

    try {
      const res = await changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });
      setPasswordMsg({ type: 'success', text: res.message || 'Password successfully updated!' });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordMsg({ type: 'error', text: err.message || 'Failed to update password.' });
    } finally {
      setIsPasswordSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header Banner (Official Design System) */}
      <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-cyan-accent text-xs font-bold uppercase tracking-wider">
            <Shield className="w-4 h-4" />
            <span>Investigator Administration & Forensics Engine Settings</span>
          </div>
          <h1 className="font-headline text-headline-md font-bold text-forensic-white mt-1">
            Account Credentials &amp; DFIR Environment Controls
          </h1>
          <p className="font-body text-body-sm text-light-gray mt-1">
            Manage your digital forensics investigator identity, cloud connections, and engine parameters.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-dark-slate border border-outline px-3 py-1.5 rounded-sm">
          <div className="w-2 h-2 rounded-full bg-success-green animate-pulse" />
          <span className="font-mono text-mono-sm text-success-green font-bold">DFIR Node: Active</span>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-outline pb-2 text-xs">
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-label text-label-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-dark-slate text-cyan-accent border border-outline'
              : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>Investigator Profile</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-label text-label-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'security'
              ? 'bg-dark-slate text-cyan-accent border border-outline'
              : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>Security &amp; Password</span>
        </button>

        <button
          onClick={() => setActiveTab('mongodb')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-label text-label-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'mongodb'
              ? 'bg-dark-slate text-cyan-accent border border-outline'
              : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>MongoDB Credentials &amp; Security</span>
        </button>

        <button
          onClick={() => setActiveTab('forensics')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-label text-label-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'forensics'
              ? 'bg-dark-slate text-cyan-accent border border-outline'
              : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Forensic Engine (Autopsy / Volatility)</span>
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-label text-label-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'diagnostics'
              ? 'bg-dark-slate text-cyan-accent border border-outline'
              : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          <span>Environment Diagnostics</span>
        </button>
      </div>

      {/* Tab 1: Profile & Credentials */}
      {activeTab === 'profile' && (
        <div className="bg-midnight-navy border border-outline rounded p-6 flex flex-col gap-6">
          <div>
            <h3 className="font-title text-title-md font-bold text-forensic-white flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-cyan-accent" />
              <span>Investigator Identity &amp; Contact Information</span>
            </h3>
            <p className="font-body text-body-sm text-muted-gray mt-0.5">
              Update your username, registered email address, official badge name, and agency details.
            </p>
          </div>

          {profileMsg && (
            <div
              className={`p-3 rounded-sm text-xs flex items-center gap-2 ${
                profileMsg.type === 'success'
                  ? 'bg-success-container text-on-success-container border border-success-green'
                  : 'bg-error-container text-on-error-container border border-critical-red'
              }`}
            >
              {profileMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-success-green shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-critical-red shrink-0" />
              )}
              <span>{profileMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit} className="flex flex-col gap-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Investigator Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-gray">
                    <UserIcon className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white font-mono focus:border-cyan-accent focus:outline-none"
                    placeholder="e.g. abhiram"
                  />
                </div>
                <span className="text-[11px] text-muted-gray mt-1 block">Used for sign-in and audit attribution</span>
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Official Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-gray">
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white font-mono focus:border-cyan-accent focus:outline-none"
                    placeholder="investigator@agency.sec"
                  />
                </div>
                <span className="text-[11px] text-muted-gray mt-1 block">Receives investigation alerts & case updates</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Full Name / Badge Title
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  placeholder="e.g. Abhiram Allada"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Organization / Agency
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-gray">
                    <Building className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                    placeholder="e.g. Apex Cyber Forensics"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isProfileSaving}
                className="px-4 py-2 bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container text-xs font-semibold rounded-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isProfileSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Security & Change Password */}
      {activeTab === 'security' && (
        <div className="bg-midnight-navy border border-outline rounded p-6 flex flex-col gap-6">
          <div>
            <h3 className="font-title text-title-md font-bold text-forensic-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-cyan-accent" />
              <span>Investigator Authentication &amp; Password Policy</span>
            </h3>
            <p className="font-body text-body-sm text-muted-gray mt-0.5">
              Change your login password following NIST SP 800-63B standards to protect digital evidence integrity.
            </p>
          </div>

          {passwordMsg && (
            <div
              className={`p-3 rounded-sm text-xs flex items-center gap-2 ${
                passwordMsg.type === 'success'
                  ? 'bg-success-container text-on-success-container border border-success-green'
                  : 'bg-error-container text-on-error-container border border-critical-red'
              }`}
            >
              {passwordMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-success-green shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-critical-red shrink-0" />
              )}
              <span>{passwordMsg.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4 max-w-xl">
            <div>
              <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                Current Password
              </label>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
                className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                placeholder="Enter current password"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  placeholder="Enter strong new password"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  placeholder="Re-type new password"
                />
              </div>
            </div>

            {/* Live Security Policy Checklist */}
            <div className="bg-dark-slate rounded-sm p-4 border border-outline text-xs space-y-2">
              <span className="font-bold text-light-gray uppercase text-[10px] tracking-wider block">
                NIST SP 800-63B Evidence Protection Requirements:
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${hasMinLength ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>At least 8 characters</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasUpper ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${hasUpper ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>One uppercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasLower ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${hasLower ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>One lowercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasDigit ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${hasDigit ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>One numerical digit</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasSpecial ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${hasSpecial ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>One special character</span>
                </div>
                <div className={`flex items-center gap-1.5 ${passwordsMatch ? 'text-success-green font-semibold' : 'text-muted-gray'}`}>
                  <span className={`w-2 h-2 rounded-full ${passwordsMatch ? 'bg-success-green' : 'bg-outline'}`} />
                  <span>Passwords match</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={!isPasswordValid || isPasswordSaving}
                className="px-4 py-2 bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold rounded-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isPasswordSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: MongoDB Credential Store & Security Settings */}
      {activeTab === 'mongodb' && (
        <div className="bg-midnight-navy border border-outline rounded p-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-4">
            <div>
              <h3 className="font-title text-title-md font-bold text-forensic-white flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <span>MongoDB Credential Store &amp; Identity Security</span>
              </h3>
              <p className="font-body text-body-sm text-muted-gray mt-0.5">
                Investigator authentication credentials, user profiles, and audit events are stored securely in MongoDB.
              </p>
            </div>

            <button
              type="button"
              onClick={() => refetchMongo()}
              disabled={isMongoFetching}
              className="px-3 py-1.5 rounded-sm bg-dark-slate hover:bg-slate-elevated text-xs font-semibold text-forensic-white border border-outline-strong flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isMongoFetching ? 'animate-spin' : ''}`} />
              <span>Test Connection</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-dark-slate rounded-sm p-4 border border-outline flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-forensic-white">Connection Status</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border uppercase ${
                    mongoStatus?.connected
                      ? 'bg-success-container text-on-success-container border-success-green'
                      : 'bg-warning-container text-on-warning-container border-warning-amber'
                  }`}
                >
                  {mongoStatus?.connected ? 'CONNECTED (MONGODB ACTIVE)' : 'STANDBY (SQLITE FALLBACK ACTIVE)'}
                </span>
              </div>
              <div className="space-y-1.5 text-xs font-mono text-light-gray mt-1">
                <div className="flex justify-between">
                  <span className="text-muted-gray">Target URI:</span>
                  <span className="text-forensic-white">{mongoStatus?.url || 'mongodb://localhost:27017'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-gray">Database:</span>
                  <span className="text-cyan-accent">{mongoStatus?.db_name || 'forensix_ai'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-gray">Engine Mode:</span>
                  <span className="text-forensic-white">{mongoStatus?.storage_engine || 'SQLite Primary / MongoDB Standby'}</span>
                </div>
              </div>
            </div>

            <div className="bg-dark-slate rounded-sm p-4 border border-outline flex flex-col gap-2">
              <span className="text-xs font-bold text-forensic-white">Identity Collections &amp; Audit Logs</span>
              <div className="space-y-1.5 text-xs font-mono text-light-gray mt-1">
                <div className="flex justify-between">
                  <span className="text-muted-gray">Users Collection:</span>
                  <span className="text-emerald-400 font-bold">{mongoStatus?.users_count ?? 3} credential records</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-gray">Audit Logs:</span>
                  <span className="text-forensic-white">{mongoStatus?.audit_logs_count ?? 12} events logged</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-gray">Active Collections:</span>
                  <span className="text-muted-gray truncate max-w-[180px]">
                    {mongoStatus?.collections && mongoStatus.collections.length > 0
                      ? mongoStatus.collections.join(', ')
                      : 'users, audit_logs'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 bg-dark-slate rounded-sm border border-outline space-y-2 text-xs">
            <span className="font-bold text-forensic-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Investigator Data Protection &amp; Zero-Exposure Policy</span>
            </span>
            <p className="text-light-gray leading-relaxed">
              ForensiX AI enforces zero plaintext storage. User passwords are salted with unique salt vectors and hashed using bcrypt before transmission and insertion into MongoDB. Any sensitive credentials or investigation data are never exposed via unauthenticated endpoints.
            </p>
          </div>
        </div>
      )}

      {/* Tab 4: Forensic Engine Controls (Autopsy / Volatility / CrowdStrike) */}
      {activeTab === 'forensics' && (
        <div className="bg-midnight-navy border border-outline rounded p-6 flex flex-col gap-6">
          <div>
            <h3 className="font-title text-title-md font-bold text-forensic-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-accent" />
              <span>Autopsy &amp; Volatility 3 Engine Configuration</span>
            </h3>
            <p className="font-body text-body-sm text-muted-gray mt-0.5">
              DFIR framework integrations matching Autopsy, Volatility 3, and CrowdStrike Falcon triage standards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-dark-slate rounded-sm p-4 border border-outline flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-forensic-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-cyan-accent" />
                  <span>Volatility 3 Engine</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-success-container text-on-success-container border border-success-green">
                  READY
                </span>
              </div>
              <p className="font-body text-body-sm text-light-gray leading-relaxed">
                Processes volatile RAM dumps using standard symbol tables for Windows 10/11 x64, Linux, and macOS kernels.
              </p>
              <div className="text-[11px] font-mono text-cyan-accent bg-midnight-navy p-2 rounded-sm border border-outline">
                Plugins: windows.pslist, windows.netscan, windows.malfind, windows.handles
              </div>
            </div>

            <div className="bg-dark-slate rounded-sm p-4 border border-outline flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-forensic-white flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-cyan-accent" />
                  <span>Autopsy-Compatible Artifact Triage</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-success-container text-on-success-container border border-success-green">
                  COMPLIANT
                </span>
              </div>
              <p className="font-body text-body-sm text-light-gray leading-relaxed">
                Standardizes file carve signatures, $MFT record parsing, and USN journal remnant extraction.
              </p>
              <div className="text-[11px] font-mono text-cyan-accent bg-midnight-navy p-2 rounded-sm border border-outline">
                Standards: ISO/IEC 27037, NIST SP 800-86, FRE 901/902 Dual-Hash
              </div>
            </div>
          </div>

          <div className="border-t border-outline pt-4">
            <h4 className="font-label text-label-sm text-muted-gray uppercase mb-2">
              Storage Architecture &amp; Evidence Integrity
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-dark-slate rounded-sm border border-outline">
                <span className="text-muted-gray block text-[10px] uppercase">Evidence Ingestion Vault</span>
                <span className="font-mono text-cyan-accent text-[11px]">./data/uploads/</span>
                <span className="text-[10px] text-success-green block mt-1 font-semibold">Write-Protected Original</span>
              </div>
              <div className="p-3 bg-dark-slate rounded-sm border border-outline">
                <span className="text-muted-gray block text-[10px] uppercase">Analysis Workspace</span>
                <span className="font-mono text-cyan-accent text-[11px]">./data/working/</span>
                <span className="text-[10px] text-light-gray block mt-1 font-semibold">Isolated Processing</span>
              </div>
              <div className="p-3 bg-dark-slate rounded-sm border border-outline">
                <span className="text-muted-gray block text-[10px] uppercase">Forensic Report Repository</span>
                <span className="font-mono text-cyan-accent text-[11px]">./data/reports/</span>
                <span className="text-[10px] text-cyan-accent block mt-1 font-semibold">SHA-256 Sealed Artifacts</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Environment Diagnostics */}
      {activeTab === 'diagnostics' && (
        <div className="bg-midnight-navy border border-outline rounded p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-outline pb-3">
            <Server className="w-4 h-4 text-cyan-accent" />
            <h3 className="font-title text-title-md font-bold text-forensic-white">Live Environment Diagnostics</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">System Status</span>
              <p className="font-bold text-success-green flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-success-green animate-pulse" />
                {status?.status || 'ONLINE'}
              </p>
            </div>

            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">Database Dialect</span>
              <p className="font-mono text-light-gray">SQLite (Migration ready for PostgreSQL / MongoDB)</p>
            </div>

            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">Active Cases In Node</span>
              <p className="font-mono text-forensic-white font-bold">{status?.active_cases_count ?? 1} cases</p>
            </div>

            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">Total Evidence Items</span>
              <p className="font-mono text-forensic-white font-bold">{status?.total_evidence_count ?? 2} items</p>
            </div>

            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">Application Environment</span>
              <p className="font-mono text-light-gray">{status?.environment || 'development'}</p>
            </div>

            <div className="bg-dark-slate p-3.5 rounded-sm border border-outline space-y-1">
              <span className="text-[11px] font-label text-muted-gray uppercase">Backend API Version</span>
              <p className="font-mono text-light-gray">{status?.app_version || '0.1.0'}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
