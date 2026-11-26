import React, { useState } from 'react';
import { useCase } from '../context/CaseContext';
import { ChainOfCustodyLedger } from '../components/custody/ChainOfCustodyLedger';
import { FolderArchive } from 'lucide-react';

export const CustodyAuditPage: React.FC = () => {
  const { activeCase, allCases, setActiveCaseId } = useCase();
  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase?.id || allCases[0]?.id || '');

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-forensic-white">
            Audit Log & Chain of Custody
          </h1>
          <p className="font-body text-body-sm text-muted-gray mt-0.5">
            Cryptographic proof of evidence integrity, access logging, and immutable acquisition history (FRE 901/902).
          </p>
        </div>

        {/* Case Switcher */}
        <div className="flex items-center gap-2">
          <FolderArchive className="w-4 h-4 text-cyan-accent" />
          <span className="font-label text-label-sm text-muted-gray uppercase">Case:</span>
          <select
            value={selectedCaseId}
            onChange={(e) => {
              setSelectedCaseId(e.target.value);
              setActiveCaseId(e.target.value);
            }}
            className="px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white font-mono text-mono-sm focus:border-cyan-accent focus:outline-none"
          >
            {allCases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_number} — {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger Container */}
      {selectedCaseId ? (
        <ChainOfCustodyLedger caseId={selectedCaseId} />
      ) : (
        <div className="p-12 text-center text-muted-gray bg-midnight-navy border border-outline rounded">
          Please select or create an investigation case to inspect its custody ledger.
        </div>
      )}
    </div>
  );
};
