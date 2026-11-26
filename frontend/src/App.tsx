import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CaseProvider } from './context/CaseContext';
import { Shell } from './components/layout/Shell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CasesPage } from './pages/CasesPage';
import { CaseDetailPage } from './pages/CaseDetailPage';
import { EvidencePage } from './pages/EvidencePage';
import { EvidenceDetailPage } from './pages/EvidenceDetailPage';
import { MemoryAnalysisPage } from './pages/MemoryAnalysisPage';
import { TimelinePage } from './pages/TimelinePage';
import { CorrelationPage } from './pages/CorrelationPage';
import { DeletedFilesPage } from './pages/DeletedFilesPage';
import { TimestampReconstructionPage } from './pages/TimestampReconstructionPage';
import { AntiForensicsPage } from './pages/AntiForensicsPage';
import { CloudEvidencePage } from './pages/CloudEvidencePage';
import { ReportsPage } from './pages/ReportsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';
import { SuspiciousQueuePage } from './pages/SuspiciousQueuePage';
import { CustodyAuditPage } from './pages/CustodyAuditPage';
import { EvidenceGraphPage } from './pages/EvidenceGraphPage';
import { FindingsPage } from './pages/FindingsPage';
import { SystemStatusPage } from './pages/SystemStatusPage';
import { MfaPage } from './pages/MfaPage';
import { RegisterPage } from './pages/RegisterPage';
import { SetupPage } from './pages/SetupPage';
import { CreateCasePage } from './pages/CreateCasePage';
import { AddEvidencePage } from './pages/AddEvidencePage';
import { NotificationsPage } from './pages/NotificationsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 15,
      retry: 1,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#070D1F] flex items-center justify-center text-slate-400 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>Verifying investigator session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CaseProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Authentication & Onboarding Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/signup" element={<RegisterPage />} />
              <Route path="/mfa-verification" element={<MfaPage />} />
              <Route path="/mfa" element={<MfaPage />} />
              <Route path="/setup" element={<SetupPage />} />

              {/* Protected Investigation Console Routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Shell />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="cases" element={<CasesPage />} />
                <Route path="cases/new" element={<CreateCasePage />} />
                <Route path="create-case" element={<CreateCasePage />} />
                <Route path="cases/:id" element={<CaseDetailPage />} />
                <Route path="cases/:id/add-evidence" element={<AddEvidencePage />} />
                <Route path="add-evidence" element={<AddEvidencePage />} />
                <Route path="evidence/add" element={<AddEvidencePage />} />
                <Route path="evidence" element={<EvidencePage />} />
                <Route path="evidence/:id" element={<EvidenceDetailPage />} />
                <Route path="evidence-graph" element={<EvidenceGraphPage />} />
                <Route path="findings" element={<FindingsPage />} />
                <Route path="review-queue" element={<SuspiciousQueuePage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="memory" element={<MemoryAnalysisPage />} />
                <Route path="timeline" element={<TimelinePage />} />
                <Route path="correlation" element={<CorrelationPage />} />
                <Route path="deleted-files" element={<DeletedFilesPage />} />
                <Route path="timestamps" element={<TimestampReconstructionPage />} />
                <Route path="anti-forensics" element={<AntiForensicsPage />} />
                <Route path="cloud" element={<CloudEvidencePage />} />
                <Route path="cloud-sources" element={<CloudEvidencePage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="custody" element={<CustodyAuditPage />} />
                <Route path="audit-log" element={<CustodyAuditPage />} />
                <Route path="system-status" element={<SystemStatusPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </CaseProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
