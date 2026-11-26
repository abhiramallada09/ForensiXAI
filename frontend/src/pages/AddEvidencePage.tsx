import React, { useState, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Upload,
  Cloud,
  HardDrive,
  Cpu,
  Smartphone,
  Folder,
  Globe,
  Wifi,
  Terminal,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FolderArchive,
} from 'lucide-react';
import { uploadEvidenceFile } from '../api/client';
import { useCase } from '../context/CaseContext';
import { useAuth } from '../context/AuthContext';

export const AddEvidencePage: React.FC = () => {
  const { id: routeCaseId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();
  const { user } = useAuth();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    routeCaseId || activeCase?.id || allCases[0]?.id || ''
  );
  const [sourceType, setSourceType] = useState<string>('Cloud Audit Logs');
  const [evidenceId, setEvidenceId] = useState<string>(`EVD-${Math.floor(1000 + Math.random() * 9000)}`);
  const [acquisitionTime, setAcquisitionTime] = useState<string>(
    new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
  );
  const [expectedSha256, setExpectedSha256] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const examinerName = user?.full_name || user?.username || 'Abhiram Allada';

  // Ensure case selection
  React.useEffect(() => {
    if (routeCaseId) {
      setSelectedCaseId(routeCaseId);
    } else if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [routeCaseId, activeCase, selectedCaseId]);

  const sourceTypes = [
    { label: 'Cloud Audit Logs', icon: Cloud, type: 'Cloud Log' },
    { label: 'Forensic Disk Image', icon: HardDrive, type: 'Forensic Image' },
    { label: 'Memory Image', icon: Cpu, type: 'Memory Image' },
    { label: 'Mobile Extraction', icon: Smartphone, type: 'Mobile Extraction' },
    { label: 'Evidence Folder', icon: Folder, type: 'Folder' },
    { label: 'Browser Artifacts', icon: Globe, type: 'Browser Artifacts' },
    { label: 'Network Logs', icon: Wifi, type: 'Network Evidence' },
    { label: 'System Logs', icon: Terminal, type: 'System Log' },
  ];

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCaseId) {
        throw new Error('Please select an active forensic case.');
      }
      if (!selectedFile) {
        throw new Error('Please select a forensic evidence file to ingest.');
      }

      const matchingCategory = sourceTypes.find((s) => s.label === sourceType)?.type || 'File';
      const notes = `Source: ${sourceType} | Acquisition: ${acquisitionTime} | Expected SHA: ${expectedSha256 || 'None'}`;

      return await uploadEvidenceFile(
        selectedCaseId,
        selectedFile,
        matchingCategory,
        notes
      );
    },
    onSuccess: (uploadedEvidence) => {
      queryClient.invalidateQueries({ queryKey: ['evidence'] });
      queryClient.invalidateQueries({ queryKey: ['evidence-list', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['case', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['systemStatus'] });

      setSuccessMessage(
        `Artifact "${uploadedEvidence.filename}" ingested and hashed successfully (${uploadedEvidence.sha256.slice(0, 16)}...).`
      );

      setTimeout(() => {
        navigate(`/cases/${selectedCaseId}`);
      }, 1200);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Evidence intake failed. Verify file integrity and parameters.');
    },
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    uploadMutation.mutate();
  };

  const activeTargetCase = allCases.find((c) => c.id === selectedCaseId);

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Focused Task Flow Header */}
      <header className="h-14 bg-[#252525] border-b border-[#545454] px-6 flex items-center justify-between gap-4 shrink-0 rounded-sm">
        <div className="flex items-center gap-3">
          <Link
            to={selectedCaseId ? `/cases/${selectedCaseId}` : '/cases'}
            className="inline-flex items-center gap-1.5 text-[#CFCFCF] hover:text-[#F8FAFC] font-label text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{activeTargetCase ? activeTargetCase.case_number : 'Cases'}</span>
          </Link>
          <span className="text-[#7D7D7D]">/</span>
          <span className="font-headline text-sm font-semibold text-[#F8FAFC]">Add Authorized Evidence</span>
        </div>
        <span className="px-2.5 py-1 rounded-sm bg-[#1A1A1A] border border-[#545454] font-mono text-[11px] text-[#CFCFCF] uppercase tracking-wider">
          READ-ONLY INTAKE
        </span>
      </header>

      {/* Main Intake Form */}
      <main className="flex justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-4xl bg-[#252525] border border-[#545454] rounded p-6 sm:p-8 flex flex-col gap-6 shadow-xl"
        >
          <header className="border-b border-[#545454] pb-4">
            <h1 className="font-headline text-lg font-bold text-[#F8FAFC]">Import or Connect Evidence Source</h1>
            <p className="font-body text-xs text-[#7D7D7D] mt-1">
              All imported artifacts are hashed (SHA-256) on intake and mounted as read-only working copies.
            </p>
          </header>

          {/* Target Case Selector */}
          <div className="flex flex-col gap-1.5 text-xs">
            <label className="font-label text-xs text-[#CFCFCF] font-medium flex items-center gap-2">
              <FolderArchive className="w-4 h-4 text-[#7D7D7D]" />
              <span>Target Investigation Case</span>
            </label>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
            >
              {allCases.length === 0 ? (
                <option value="">No cases registered — please create a case first</option>
              ) : (
                allCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} — {c.name} ({c.status})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Feedback Banners */}
          {errorMessage && (
            <div className="p-3 bg-[#1A1A1A] border border-[#EF4444] rounded text-[#EF4444] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-[#1A1A1A] border border-[#22C55E] rounded text-[#22C55E] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#22C55E]" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Authorized Source Type Grid */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-xs text-[#CFCFCF] font-medium">Evidence Source Type</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {sourceTypes.map((item) => {
                const Icon = item.icon;
                const isSelected = sourceType === item.label;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setSourceType(item.label)}
                    className={`text-left p-3 rounded-sm flex flex-col gap-1 border transition-all ${
                      isSelected
                        ? 'bg-[#1A1A1A] border-[#CFCFCF] text-[#F8FAFC]'
                        : 'bg-[#1A1A1A] border-[#545454] text-[#7D7D7D] hover:border-[#7D7D7D] hover:text-[#CFCFCF]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-[#F8FAFC]' : 'text-[#7D7D7D]'}`} />
                    <span className="font-headline text-xs font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* File Drop & Intake Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`md:col-span-2 bg-[#1A1A1A] border border-dashed rounded p-6 flex flex-col items-center text-center gap-2 transition-colors ${
                dragActive ? 'border-[#CFCFCF] bg-[#252525]' : 'border-[#545454]'
              }`}
            >
              <Upload className="w-6 h-6 text-[#7D7D7D]" />
              <span className="font-headline text-xs font-bold text-[#F8FAFC]">
                {selectedFile ? selectedFile.name : 'Select forensic evidence file or acquisition manifest'}
              </span>
              <span className="font-body text-xs text-[#7D7D7D]">
                Supports .E01, .raw, .mem, .json, .csv, .evtx, .tar, .zip
              </span>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 px-4 py-1.5 rounded-sm bg-[#252525] border border-[#545454] text-[#F8FAFC] font-label text-xs hover:bg-[#383838] transition-colors"
              >
                {selectedFile ? 'Choose Different File' : 'Browse Workstation'}
              </button>
              {selectedFile && (
                <span className="font-mono text-[11px] text-[#22C55E] mt-1">
                  Ready to ingest: {(selectedFile.size / 1024).toFixed(1)} KB
                </span>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Evidence ID</span>
              <input
                type="text"
                value={evidenceId}
                onChange={(e) => setEvidenceId(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Acquisition Timestamp (UTC)</span>
              <input
                type="text"
                value={acquisitionTime}
                onChange={(e) => setAcquisitionTime(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5 md:col-span-2">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">
                Expected SHA-256 Hash (Optional Intake Verification)
              </span>
              <input
                type="text"
                placeholder="64-character hexadecimal SHA-256 digest"
                value={expectedSha256}
                onChange={(e) => setExpectedSha256(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] placeholder-[#7D7D7D] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>
          </div>

          <footer className="border-t border-[#545454] pt-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-body text-xs text-[#22C55E]">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              <span>Chain-of-custody entry will be recorded under {examinerName}</span>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(selectedCaseId ? `/cases/${selectedCaseId}` : '/cases')}
                className="px-4 py-2 rounded-sm bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454] font-label text-xs hover:bg-[#383838]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadMutation.isPending || !selectedFile || !selectedCaseId}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-[#CFCFCF] text-[#1A1A1A] hover:bg-[#F8FAFC] font-label text-xs font-semibold focus:outline-none transition-colors disabled:opacity-50"
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>Ingest &amp; Verify Hash</span>
              </button>
            </div>
          </footer>
        </form>
      </main>
    </div>
  );
};
