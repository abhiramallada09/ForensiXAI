import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { AddSuspicionModal } from '../modals/AddSuspicionModal';
import { EvidenceImportModal } from '../evidence/EvidenceImportModal';
import { ErrorBoundary } from '../common/ErrorBoundary';

export const Shell: React.FC = () => {
  const [isAddSuspicionOpen, setIsAddSuspicionOpen] = useState(false);
  const [isImportEvidenceOpen, setIsImportEvidenceOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#1A1A1A] text-[#CFCFCF] font-body selection:bg-[#545454] selection:text-[#CFCFCF]">
      {/* Persistent Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto min-h-screen">
        <Topbar
          onOpenAddSuspicion={() => setIsAddSuspicionOpen(true)}
          onOpenImportEvidence={() => setIsImportEvidenceOpen(true)}
        />
        <main className="flex-1 p-6 md:p-8 max-w-[1720px] w-full mx-auto">
          <ErrorBoundary>
            <Outlet
              context={{
                openImportModal: () => setIsImportEvidenceOpen(true),
                openAddSuspicionModal: () => setIsAddSuspicionOpen(true),
              }}
            />
          </ErrorBoundary>
        </main>
      </div>

      {/* Quick Action Modals */}
      <AddSuspicionModal
        isOpen={isAddSuspicionOpen}
        onClose={() => setIsAddSuspicionOpen(false)}
      />

      <EvidenceImportModal
        isOpen={isImportEvidenceOpen}
        onClose={() => setIsImportEvidenceOpen(false)}
      />
    </div>
  );
};
