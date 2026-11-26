import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  FolderPlus,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { createCase } from '../api/client';
import { useCase } from '../context/CaseContext';
import { useAuth } from '../context/AuthContext';
import { CaseStatus } from '../types/forensics';

export const CreateCasePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setActiveCaseId } = useCase();
  const { user } = useAuth();

  const currentYear = new Date().getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const defaultCaseNumber = `CASE-${currentYear}-${randomSuffix}`;

  const [caseNumber, setCaseNumber] = useState(defaultCaseNumber);
  const [caseType, setCaseType] = useState('Cloud Account & IAM Intrusion');
  const [caseName, setCaseName] = useState('');
  const [description, setDescription] = useState('');
  const [organization, setOrganization] = useState('Apex Cyber Forensics');
  const [investigator, setInvestigator] = useState(user?.full_name || user?.username || 'Abhiram Allada');
  const [priority, setPriority] = useState('High');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [initialStatus, setInitialStatus] = useState<CaseStatus>('New');
  const [tags, setTags] = useState('aws, iam, cloudtrail, triage');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      createCase({
        name: caseName.trim(),
        case_number: caseNumber.trim(),
        description: `${caseType} · Priority: ${priority} · Org: ${organization}\n${description.trim()}\nNotes: ${notes.trim()}`,
        investigator: investigator.trim(),
        status: initialStatus,
      }),
    onSuccess: (newCase) => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      queryClient.invalidateQueries({ queryKey: ['systemStatus'] });
      setActiveCaseId(newCase.id);
      navigate(`/cases/${newCase.id}`);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to create forensic case. Verify case number uniqueness.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!caseName.trim()) {
      setErrorMessage('Case Name is required.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Focused Task Flow Header */}
      <header className="h-14 bg-[#252525] border-b border-[#545454] px-6 flex items-center justify-between gap-4 shrink-0 rounded-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/cases"
            className="inline-flex items-center gap-1.5 text-[#CFCFCF] hover:text-[#F8FAFC] font-label text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Cases</span>
          </Link>
          <span className="text-[#7D7D7D]">/</span>
          <span className="font-headline text-sm font-semibold text-[#F8FAFC]">Create Forensic Case</span>
        </div>
        <span className="font-mono text-xs text-[#7D7D7D] uppercase tracking-wider hidden sm:inline">
          CHAIN OF CUSTODY INITIALIZATION
        </span>
      </header>

      {/* Main Creation Card */}
      <main className="flex justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-3xl bg-[#252525] border border-[#545454] rounded p-6 sm:p-8 flex flex-col gap-6 shadow-xl"
        >
          <header className="border-b border-[#545454] pb-4">
            <h1 className="font-headline text-lg font-bold text-[#F8FAFC]">New Investigation Case</h1>
            <p className="font-body text-xs text-[#7D7D7D] mt-1">
              Register an authorized digital forensics case before acquiring evidence sources.
            </p>
          </header>

          {errorMessage && (
            <div className="p-3 bg-[#1A1A1A] border border-[#EF4444] rounded text-[#EF4444] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Case ID</span>
              <input
                type="text"
                required
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Case Type</span>
              <select
                value={caseType}
                onChange={(e) => setCaseType(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              >
                <option value="Cloud Account & IAM Intrusion">Cloud Account & IAM Intrusion</option>
                <option value="Disk & Filesystem Forensics">Disk & Filesystem Forensics</option>
                <option value="Memory & Malware Triage">Memory & Malware Triage</option>
                <option value="Mobile Device Extraction">Mobile Device Extraction</option>
                <option value="Network & Log Correlation">Network & Log Correlation</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 md:col-span-2">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Case Name *</span>
              <input
                type="text"
                required
                value={caseName}
                onChange={(e) => setCaseName(e.target.value)}
                placeholder="e.g. Unauthorized IAM Role Assumption in Production"
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] placeholder-[#7D7D7D] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5 md:col-span-2">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Scope of investigation, affected systems, and authorization reference..."
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] placeholder-[#7D7D7D] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Organization</span>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Lead Investigator</span>
              <input
                type="text"
                value={investigator}
                onChange={(e) => setInvestigator(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Incident Date (UTC)</span>
              <input
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Initial Case Status</span>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as CaseStatus)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              >
                <option value="New">New — Evidence Intake</option>
                <option value="Evidence Collected">Evidence Collected</option>
                <option value="Analyzing">Analyzing</option>
                <option value="Review Required">Review Required</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Tags</span>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] font-mono text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5 md:col-span-2">
              <span className="font-label text-xs text-[#CFCFCF] font-medium">Initial Investigator Notes</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional intake remarks or chain-of-custody authorization ticket..."
                className="w-full px-3 py-2 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F8FAFC] placeholder-[#7D7D7D] font-body text-xs focus:border-[#CFCFCF] focus:outline-none"
              />
            </label>
          </div>

          <footer className="border-t border-[#545454] pt-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-body text-xs text-[#22C55E]">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              <span>Chain-of-custody log initialized under {investigator}</span>
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/cases')}
                className="px-4 py-2 rounded-sm bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454] hover:bg-[#545454] font-label text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-[#CFCFCF] text-[#1A1A1A] hover:bg-[#F8FAFC] font-label text-xs font-semibold focus:outline-none transition-colors disabled:opacity-50"
              >
                {createMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderPlus className="w-4 h-4" />
                )}
                <span>Register Case &amp; Initialize Custody</span>
              </button>
            </div>
          </footer>
        </form>
      </main>
    </div>
  );
};
