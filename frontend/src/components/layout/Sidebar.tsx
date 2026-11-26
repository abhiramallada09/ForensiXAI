import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  FolderArchive,
  Layers,
  Flag,
  Cpu,
  History,
  GitCompare,
  FileX2,
  Clock,
  ShieldAlert,
  Cloud,
  FileText,
  ShieldCheck,
  FileCheck,
  Activity,
  Settings,
  Menu,
  ChevronLeft,
  LogOut,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchReviewQueue } from '../../api/client';

export const Sidebar: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Fetch count of pending review queue items
  const { data: reviewQueueItems = [] } = useQuery({
    queryKey: ['reviewQueueCount'],
    queryFn: () => fetchReviewQueue(),
    refetchInterval: 15000,
  });

  const needsReviewCount = reviewQueueItems.filter(
    (item) => item.status === 'NEEDS_REVIEW' || item.status === 'UNDER_INVESTIGATION'
  ).length;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/cases', label: 'Cases', icon: FolderArchive },
    { to: '/evidence', label: 'Evidence', icon: Layers },
    { to: '/evidence-graph', label: 'Evidence Graph', icon: GitCompare },
    { to: '/findings', label: 'Findings', icon: FileCheck },
    {
      to: '/review-queue',
      label: 'Review Queue',
      icon: Flag,
      badge: needsReviewCount > 0 ? needsReviewCount : undefined,
      isWarning: true,
    },
    { to: '/memory', label: 'Memory Forensics', icon: Cpu },
    { to: '/timeline', label: 'Timeline', icon: History },
    { to: '/deleted-files', label: 'Deleted Files', icon: FileX2 },
    { to: '/timestamps', label: 'Timestamps', icon: Clock },
    { to: '/anti-forensics', label: 'Anti-Forensics', icon: ShieldAlert },
    { to: '/cloud', label: 'Cloud Sources', icon: Cloud },
    { to: '/reports', label: 'Reports', icon: FileText },
    { to: '/audit-log', label: 'Audit Log', icon: ShieldCheck },
    { to: '/system-status', label: 'System Status', icon: Activity },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      className={`${
        isCollapsed ? 'w-16' : 'w-60'
      } bg-midnight-navy border-r border-outline flex flex-col justify-between shrink-0 h-screen sticky top-0 transition-all duration-180 ease-panel-toggle select-none z-30`}
    >
      <div className="flex flex-col min-h-0 overflow-hidden">
        {/* Brand Header */}
        <div className="h-14 px-3.5 border-b border-outline flex items-center justify-between gap-2 shrink-0 bg-midnight-navy">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-7 h-7 rounded-sm bg-primary-container border border-secondary-blue flex items-center justify-center text-cyan-accent shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            {!isCollapsed && (
              <span className="font-headline text-title-md text-forensic-white whitespace-nowrap tracking-tight font-semibold">
                ForensiX AI
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-muted-gray hover:text-forensic-white p-1 rounded-sm hover:bg-dark-slate transition-colors"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <Menu className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Primary Navigation */}
        <nav className="p-2 flex-1 overflow-y-auto space-y-0.5 scrollbar-thin">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={item.label}
                className={({ isActive }) =>
                  `flex items-center ${
                    isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2 rounded-sm text-xs font-label transition-colors duration-120 ${
                    isActive
                      ? 'bg-dark-slate text-forensic-white border border-outline font-semibold'
                      : 'text-light-gray hover:bg-dark-slate/60 hover:text-forensic-white'
                  }`
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.isWarning ? 'text-warning-amber' : 'text-muted-gray'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!isCollapsed && item.badge !== undefined && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full bg-warning-amber text-black font-label text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Analyst & System Status Section */}
      <div className="border-t border-outline p-2.5 flex flex-col gap-2 shrink-0 bg-midnight-navy">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 px-1'}`}>
          <div className="w-8 h-8 rounded-sm bg-primary-container border border-secondary-blue flex items-center justify-center font-label text-xs font-semibold text-forensic-white shrink-0">
            {user?.username ? user.username.slice(0, 2).toUpperCase() : 'AA'}
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden">
              <span className="font-title text-title-sm text-forensic-white block truncate leading-tight">
                {user?.full_name || 'Abhiram Allada'}
              </span>
              <span className="font-label text-[11px] text-muted-gray block truncate">
                {user?.role || 'Lead Forensic Examiner'}
              </span>
            </div>
          )}
        </div>

        {!isCollapsed && (
          <div className="flex items-center justify-between px-1 pt-1.5 border-t border-outline">
            <button
              type="button"
              onClick={() => navigate('/system-status')}
              className="inline-flex items-center gap-1.5 font-label text-[11px] text-success-green hover:underline cursor-pointer"
              title="View live system status & diagnostics"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success-green animate-pulse" />
              System Diagnostics
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/about')}
                title="System Documentation & Integrity"
                className="text-muted-gray hover:text-forensic-white p-0.5 rounded transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="text-muted-gray hover:text-critical-red p-0.5 rounded transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
