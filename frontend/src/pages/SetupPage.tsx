import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Database,
} from 'lucide-react';

export const SetupPage: React.FC = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Step 1: Workspace
  const [workspaceName, setWorkspaceName] = useState<string>('Primary Forensic Lab');
  const [casePrefix, setCasePrefix] = useState<string>('CASE-2026');

  // Step 2: Organization
  const [agencyName, setAgencyName] = useState<string>('Apex Cyber Forensics');
  const [leadExaminer, setLeadExaminer] = useState<string>('Lead Forensic Examiner');

  // Step 3: Storage
  const [hashStandard, setHashStandard] = useState<string>('SHA-256 + HMAC FRE 902');
  const [writeBlockEnabled, setWriteBlockEnabled] = useState<boolean>(true);

  // Step 4: MongoDB / Cloud
  const [mongoUri, setMongoUri] = useState<string>('mongodb://localhost:27017');
  const [mongoDbName, setMongoDbName] = useState<string>('forensix_ai');

  // Step 5: AI & Volatility
  const [volatilityPlugins, setVolatilityPlugins] = useState<string>('pslist, netscan, malfind');
  const [deepLearningEnabled, setDeepLearningEnabled] = useState<boolean>(true);

  const steps = [
    { num: '01', title: 'Workspace' },
    { num: '02', title: 'Organization' },
    { num: '03', title: 'Storage' },
    { num: '04', title: 'MongoDB & Cloud' },
    { num: '05', title: 'Forensic AI' },
    { num: '06', title: 'Complete' },
  ];

  const handleNext = () => {
    if (currentStep < 6) {
      setCurrentStep(currentStep + 1);
    } else {
      localStorage.setItem('forensix_setup_completed', 'true');
      navigate('/');
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <main className="min-h-screen bg-[#1A1A1A] flex items-center justify-center p-6 text-[#CFCFCF]">
      <div className="w-full max-w-2xl bg-[#252525] border border-[#545454] rounded p-8 flex flex-col gap-6 shadow-2xl">
        {/* Header & Step Counter */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#545454] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-[#545454] border border-[#7D7D7D] flex items-center justify-center text-[#CFCFCF]">
              <ShieldCheck className="w-5 h-5 text-[#CFCFCF]" />
            </div>
            <div>
              <h1 className="font-headline text-lg font-bold text-[#CFCFCF]">
                ForensiX AI Workspace Setup
              </h1>
              <p className="font-body text-xs text-[#7D7D7D]">
                Configure your forensic lab environment before opening your first case.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[#CFCFCF] px-2.5 py-1 rounded-sm bg-[#1A1A1A] border border-[#545454]">
            STEP {currentStep} OF 6
          </span>
        </header>

        {/* 6-Step Onboarding Progress Strip */}
        <nav aria-label="Setup steps" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
          {steps.map((st, i) => {
            const stepNum = i + 1;
            const isCurrent = currentStep === stepNum;
            const isCompleted = currentStep > stepNum;
            return (
              <div
                key={st.num}
                className={`rounded-sm p-2.5 flex flex-col gap-0.5 border transition-all ${
                  isCurrent
                    ? 'bg-[#1A1A1A] border-[#CFCFCF] text-[#CFCFCF]'
                    : isCompleted
                    ? 'bg-[#1A1A1A] border-emerald-800 text-emerald-400'
                    : 'bg-[#1A1A1A] border-[#545454] text-[#7D7D7D]'
                }`}
              >
                <span className="font-mono text-xs font-bold">{st.num}</span>
                <span className="font-label text-[11px] font-semibold truncate">{st.title}</span>
              </div>
            );
          })}
        </nav>

        {/* Step Content */}
        <div className="min-h-[220px] flex flex-col justify-center">
          {currentStep === 1 && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-[#CFCFCF]">Step 1: Workspace & Case Standard</h3>
              <p className="text-[#7D7D7D]">
                Designate primary investigation workspace name and identifier prefix for evidentiary tagging.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Workspace Designation</label>
                  <input
                    type="text"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Case ID Prefix</label>
                  <input
                    type="text"
                    value={casePrefix}
                    onChange={(e) => setCasePrefix(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-[#CFCFCF]">Step 2: Organization & Examiner Attestation</h3>
              <p className="text-[#7D7D7D]">
                These details will be stamped onto court-admissible forensic PDF reports under FRE 902.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Agency Name</label>
                  <input
                    type="text"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Lead Examiner Title</label>
                  <input
                    type="text"
                    value={leadExaminer}
                    onChange={(e) => setLeadExaminer(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-[#CFCFCF]">Step 3: Storage & Bitstream Integrity Standard</h3>
              <p className="text-[#7D7D7D]">
                Configure cryptographic digest parameters applied to ingested memory dumps and disk images.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="font-bold block mb-1">Cryptographic Standard</label>
                  <select
                    value={hashStandard}
                    onChange={(e) => setHashStandard(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  >
                    <option value="SHA-256 + HMAC FRE 902">SHA-256 + HMAC FRE 902 (Default / Court-Admissible)</option>
                    <option value="SHA-256 + SHA-512 Dual Digest">SHA-256 + SHA-512 Dual Digest</option>
                    <option value="SHA-256 Only">SHA-256 Only</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={writeBlockEnabled}
                    onChange={(e) => setWriteBlockEnabled(e.target.checked)}
                    className="accent-[#545454] rounded"
                  />
                  <span>Enforce write-block isolation on ./data/uploads/</span>
                </label>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-[#CFCFCF]">Step 4: MongoDB Credential Store</h3>
              <p className="text-[#7D7D7D]">
                Configure MongoDB for salted credential storage, audit events, and user authentication.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">MongoDB Connection URI</label>
                  <input
                    type="text"
                    value={mongoUri}
                    onChange={(e) => setMongoUri(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Database Name</label>
                  <input
                    type="text"
                    value={mongoDbName}
                    onChange={(e) => setMongoDbName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none font-mono"
                  />
                </div>
              </div>
              <div className="p-2.5 bg-[#1A1A1A] border border-[#545454] rounded flex items-center gap-2 text-[11px] text-emerald-400">
                <Database className="w-4 h-4" />
                <span>Automatic fallback to SQLite if MongoDB host is offline.</span>
              </div>
            </div>
          )}

          {currentStep === 5 && (
            <div className="space-y-4 text-xs">
              <h3 className="font-bold text-sm text-[#CFCFCF]">Step 5: Forensic AI & Volatility Engine</h3>
              <p className="text-[#7D7D7D]">
                Configure PyTorch ForensiXDeepNet multi-task inference and kernel plugin pipeline.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="font-bold block mb-1">Default Memory Plugins</label>
                  <input
                    type="text"
                    value={volatilityPlugins}
                    onChange={(e) => setVolatilityPlugins(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={deepLearningEnabled}
                    onChange={(e) => setDeepLearningEnabled(e.target.checked)}
                    className="accent-[#545454] rounded"
                  />
                  <span>Enable ForensiXDeepNet Multi-Task Neural Reconstruction</span>
                </label>
              </div>
            </div>
          )}

          {currentStep === 6 && (
            <div className="space-y-3 text-center py-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-2" />
              <h3 className="font-headline text-base font-bold text-[#CFCFCF]">Workspace Setup Complete</h3>
              <p className="text-xs text-[#7D7D7D] max-w-md mx-auto">
                Your forensic laboratory is initialized and ready. Proceed to open your first case or explore the multi-evidence correlation dashboard.
              </p>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <footer className="border-t border-[#545454] pt-4 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1}
            className="px-4 py-2 rounded bg-[#1A1A1A] text-[#7D7D7D] hover:text-[#CFCFCF] border border-[#545454] disabled:opacity-30 transition-colors flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="px-5 py-2 rounded bg-[#CFCFCF] hover:bg-white text-[#252525] font-bold flex items-center gap-1.5 transition-colors"
          >
            <span>{currentStep === 6 ? 'Open Investigation Console' : 'Continue'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#252525]" />
          </button>
        </footer>
      </div>
    </main>
  );
};
