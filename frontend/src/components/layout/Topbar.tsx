import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Flag,
  Upload,
  ChevronDown,
  Check,
  FolderArchive,
  LogOut,
  Settings as SettingsIcon,
  Bell,
} from 'lucide-react';
import { useCase } from '../../context/CaseContext';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps {
  onOpenAddSuspicion?: () => void;
  onOpenImportEvidence?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenAddSuspicion,
  onOpenImportEvidence,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { activeCase, allCases, setActiveCaseId } = useCase();

  const [isCaseMenuOpen, setIsCaseMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const displayName = user?.full_name || user?.username || 'Abhiram Allada';
  const displayRole = user?.role || 'Lead Forensic Examiner';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/evidence?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="h-14 bg-midnight-navy border-b border-outline px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
      {/* Current Case Selector Dropdown */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-label text-label-sm text-muted-gray uppercase shrink-0">Current Case</span>
        {activeCase ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsCaseMenuOpen(!isCaseMenuOpen)}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent min-w-0 transition-colors"
            >
              <FolderArchive className="w-3.5 h-3.5 text-cyan-accent shrink-0" />
              <span className="font-mono text-mono-sm text-cyan-accent shrink-0">
                {activeCase.case_number}
              </span>
              <span className="font-body text-body-sm text-forensic-white truncate max-w-[160px] sm:max-w-[240px]">
                {activeCase.name}
              </span>
              <span className="px-1.5 py-0.5 rounded-sm bg-primary-container text-on-primary-container text-[10px] font-mono uppercase">
                {activeCase.status}
              </span>
              <ChevronDown className="w-3 h-3 text-muted-gray" />
            </button>

            {/* Case Selection Popover */}
            {isCaseMenuOpen && (
              <div className="absolute left-0 mt-2 w-80 rounded-sm bg-midnight-navy border border-outline shadow-2xl py-1 z-50 text-xs">
                <div className="px-3 py-1.5 font-label text-label-sm uppercase text-muted-gray border-b border-outline">
                  Switch Active Investigation
                </div>
                <div className="max-h-64 overflow-y-auto py-1">
                  {allCases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveCaseId(c.id);
                        setIsCaseMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-dark-slate flex items-center justify-between text-forensic-white transition-colors"
                    >
                      <div className="truncate pr-2">
                        <div className="font-semibold text-forensic-white truncate">{c.name}</div>
                        <div className="text-[11px] font-mono text-muted-gray">{c.case_number} · {c.status}</div>
                      </div>
                      {c.id === activeCase.id && <Check className="w-3.5 h-3.5 text-cyan-accent shrink-0" />}
                    </button>
                  ))}
                </div>
                <div className="border-t border-outline p-1.5 bg-dark-slate flex justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCaseMenuOpen(false);
                      navigate('/cases');
                    }}
                    className="text-cyan-accent hover:underline text-[11px] font-label px-2 py-1"
                  >
                    View All Cases →
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-gray italic">No active case selected</span>
        )}
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 max-w-md hidden md:block">
        <form onSubmit={handleSearchSubmit} className="relative flex items-center">
          <Search className="w-4 h-4 text-muted-gray absolute left-3 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Evidence ID, Hash, IP, Case, Artifact..."
            className="w-full pl-9 pr-16 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray font-body text-body-sm focus:border-cyan-accent focus:outline-none"
          />
          <kbd className="absolute right-2 px-1.5 py-0.5 rounded-sm bg-midnight-navy border border-outline text-muted-gray font-mono text-mono-sm">
            Enter
          </kbd>
        </form>
      </div>

      {/* Action Buttons & System State */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Quick Add Suspicion */}
        <button
          type="button"
          onClick={onOpenAddSuspicion}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-md font-semibold hover:bg-amber-900/60 transition-colors"
          title="Flag suspicious activity or hypothesis for investigation"
        >
          <Flag className="w-3.5 h-3.5 text-warning-amber" />
          <span className="hidden sm:inline">Add Suspicion</span>
        </button>

        {/* Quick Ingest Evidence */}
        <button
          type="button"
          onClick={onOpenImportEvidence}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container font-label text-label-md font-semibold transition-colors"
          title="Ingest evidence files or directories into active case"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Import Evidence</span>
        </button>

        {/* Notifications */}
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          className="relative p-2 rounded-sm bg-dark-slate border border-outline text-light-gray hover:text-forensic-white transition-colors"
          title="Investigation Notifications & Alerts"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-warning-amber text-black font-label text-[10px] font-bold tabular-nums">
            3
          </span>
        </button>

        {/* System Status Indicator */}
        <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-success-container text-on-success-container border border-success-green font-label text-label-sm uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-success-green animate-pulse" />
          ONLINE
        </span>

        {/* User Menu Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 p-1 rounded-sm hover:bg-dark-slate transition-colors"
          >
            <div className="w-7 h-7 rounded-sm bg-primary-container border border-secondary-blue flex items-center justify-center font-label text-xs font-semibold text-forensic-white">
              {user?.username ? user.username.slice(0, 2).toUpperCase() : 'AA'}
            </div>
            <ChevronDown className="w-3 h-3 text-muted-gray" />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-sm bg-midnight-navy border border-outline shadow-2xl py-1 z-50 text-xs font-body">
              <div className="px-3.5 py-2 border-b border-outline">
                <p className="font-semibold text-forensic-white truncate">{displayName}</p>
                <p className="text-[11px] text-muted-gray truncate">{displayRole}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  navigate('/settings');
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-dark-slate text-light-gray hover:text-forensic-white flex items-center gap-2 transition-colors"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-muted-gray" />
                <span>Account & Profile Settings</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-dark-slate text-critical-red flex items-center gap-2 transition-colors border-t border-outline"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
