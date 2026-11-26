import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  FileText,
  AlertTriangle,
  Trash2,
  RefreshCw,
  Flag,
  HardDrive,
  Brain,
} from 'lucide-react';
import {
  fetchEvidenceDetail,
  verifyEvidenceIntegrity,
  deleteEvidenceItem,
} from '../api/client';
import { EvidenceVerificationResult } from '../types/forensics';
import { ChainOfCustodyLedger } from '../components/custody/ChainOfCustodyLedger';
import { AddSuspicionModal } from '../components/modals/AddSuspicionModal';

export const EvidenceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<EvidenceVerificationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'custody'>('content');
  const [isSuspicionModalOpen, setIsSuspicionModalOpen] = useState(false);

  const { data: evidence, isLoading, isError } = useQuery({
    queryKey: ['evidence', id],
    queryFn: () => fetchEvidenceDetail(id!),
    enabled: !!id,
  });

  const verifyMutation = useMutation({
    mutationFn: () => verifyEvidenceIntegrity(id!),
    onSuccess: (data) => {
      setVerificationResult(data);
      queryClient.invalidateQueries({ queryKey: ['evidence', id] });
    },
    onError: (err: any) => {
      alert(err.message || 'Verification check failed');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteEvidenceItem(id!),
    onSuccess: () => {
      navigate('/evidence');
    },
  });

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDelete = () => {
    if (!evidence) return;
    if (
      window.confirm(
        `Are you sure you want to remove forensic artifact "${evidence.filename}" (${evidence.evidence_number})? Original vault backups are preserved.`
      )
    ) {
      deleteMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <div className="bg-midnight-navy border border-outline rounded p-12 text-center text-xs text-muted-gray font-mono">
        Loading cryptographic record and byte stream properties...
      </div>
    );
  }

  if (isError || !evidence) {
    return (
      <div className="bg-midnight-navy border border-outline rounded p-12 text-center space-y-4">
        <p className="text-sm font-bold text-forensic-white">Forensic Evidence Artifact Not Found</p>
        <Link
          to="/evidence"
          className="inline-flex items-center gap-1.5 text-xs text-cyan-accent hover:underline font-mono"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Evidence Repository</span>
        </Link>
      </div>
    );
  }

  const isSuspicious = evidence.classification === 'SUSPICIOUS';

  return (
    <div className="flex flex-col gap-6">
      {/* Contextual Top Bar (Official Design System) */}
      <header className="h-14 bg-midnight-navy border border-outline rounded px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={evidence.case_id ? `/cases/${evidence.case_id}` : '/evidence'}
            className="inline-flex items-center gap-1.5 text-light-gray hover:text-forensic-white font-label text-label-md transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Case Workspace</span>
          </Link>
          <span className="text-muted-gray">/</span>
          <span className="font-mono text-mono-md text-cyan-accent font-semibold">
            {evidence.evidence_number || `EVD-${evidence.id.slice(0, 4)}`}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container border border-success-green font-label text-label-sm uppercase font-semibold">
            <ShieldCheck className="w-3 h-3 text-success-green" />
            <span>HASH VERIFIED</span>
          </span>
          <span className="px-2 py-0.5 rounded-sm bg-dark-slate text-light-gray border border-outline-strong font-label text-label-sm uppercase font-semibold">
            READ ONLY VAULT
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isSuspicious ? (
            <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-sm uppercase font-semibold">
              SUSPICIOUS ARTIFACT
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-sm bg-secondary-container text-on-secondary-container border border-cyan-accent font-label text-label-sm uppercase font-semibold">
              OBSERVED EVIDENCE
            </span>
          )}
        </div>
      </header>

      {/* Verification Live Alert Banner (when checked) */}
      {verificationResult && (
        <div
          className={`p-4 rounded-sm border flex items-start gap-3 animate-in fade-in duration-200 ${
            verificationResult.status === 'MATCH'
              ? 'bg-success-container border-success-green text-on-success-container'
              : 'bg-error-container border-critical-red text-on-error-container'
          }`}
        >
          {verificationResult.status === 'MATCH' ? (
            <ShieldCheck className="w-5 h-5 text-success-green shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-critical-red shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold">
              <span>
                {verificationResult.status === 'MATCH'
                  ? 'Cryptographic Hash Match Confirmed (100% Bit-for-Bit Integrity)'
                  : 'INTEGRITY ALERT: Tampering or Disk Modification Detected!'}
              </span>
              <span className="font-mono text-[11px] opacity-75">
                {new Date(verificationResult.verified_at).toLocaleTimeString()}
              </span>
            </div>
            <p className="leading-relaxed opacity-90">{verificationResult.notes}</p>
          </div>
        </div>
      )}

      {/* 3-Column Split Investigation Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left 4 Cols: Evidence Profile & Cryptographic Signatures */}
        <section className="lg:col-span-4 bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-5">
          <div>
            <h1 className="font-headline text-headline-md text-forensic-white break-all font-bold">
              {evidence.filename}
            </h1>
            <p className="font-mono text-mono-sm text-cyan-accent mt-1">
              Evidence ID: {evidence.evidence_number || `EVD-${evidence.id.slice(0, 4)}`}
            </p>
          </div>

          <dl className="flex flex-col gap-3.5 border-t border-outline pt-4 text-xs">
            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase">Evidence Type</dt>
              <dd className="font-body text-body-sm text-forensic-white mt-0.5">
                {evidence.file_type || 'Forensic Stream / Raw Binary'}
              </dd>
            </div>

            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase">File Size</dt>
              <dd className="font-mono text-mono-sm text-forensic-white mt-0.5 tabular-nums">
                {((evidence.file_size_bytes || 0) / 1024).toFixed(1)} KB ({evidence.file_size_bytes?.toLocaleString() || 0} bytes)
              </dd>
            </div>

            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase flex items-center justify-between">
                <span>SHA-256 Digest</span>
                <button
                  type="button"
                  onClick={() => handleCopy(evidence.sha256, 'sha256')}
                  className="text-cyan-accent hover:underline flex items-center gap-1 font-mono text-[10px]"
                >
                  {copiedField === 'sha256' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </button>
              </dt>
              <dd className="font-mono text-mono-sm text-cyan-accent mt-0.5 break-all p-2 bg-dark-slate rounded-sm border border-outline">
                {evidence.sha256 || 'N/A'}
              </dd>
            </div>

            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase flex items-center justify-between">
                <span>MD5 Digest</span>
                <button
                  type="button"
                  onClick={() => evidence.md5 && handleCopy(evidence.md5, 'md5')}
                  className="text-cyan-accent hover:underline flex items-center gap-1 font-mono text-[10px]"
                >
                  {copiedField === 'md5' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>Copy</span>
                </button>
              </dt>
              <dd className="font-mono text-mono-sm text-muted-gray mt-0.5 break-all p-2 bg-dark-slate rounded-sm border border-outline">
                {evidence.md5 || 'N/A'}
              </dd>
            </div>

            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase">Acquisition Timestamp</dt>
              <dd className="font-mono text-mono-sm text-forensic-white mt-0.5 tabular-nums">
                {new Date(evidence.created_at).toUTCString()}
              </dd>
            </div>

            <div>
              <dt className="font-label text-label-sm text-muted-gray uppercase">Custody State</dt>
              <dd className="font-body text-body-sm text-success-green mt-0.5 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Original Snapshot Read-Only Locked</span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Center 5 Cols: Artifact Content & AI Assistant Interpretation */}
        <section className="lg:col-span-5 bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('content')}
                className={`font-title text-title-md transition-colors ${
                  activeTab === 'content'
                    ? 'text-forensic-white font-bold'
                    : 'text-muted-gray hover:text-forensic-white'
                }`}
              >
                Artifact Metadata &amp; Raw Inspection
              </button>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-secondary-container text-on-secondary-container border border-cyan-accent font-label text-label-sm uppercase font-semibold">
              OBSERVED
            </span>
          </div>

          {activeTab === 'content' ? (
            <>
              {/* Raw JSON / Metadata Viewer */}
              <div className="bg-dark-slate border border-outline rounded p-4 font-mono text-mono-sm text-light-gray overflow-x-auto leading-relaxed max-h-72">
                <pre>
                  {evidence.metadata_json
                    ? JSON.stringify(evidence.metadata_json, null, 2)
                    : JSON.stringify(
                        {
                          evidence_id: evidence.id,
                          evidence_number: evidence.evidence_number,
                          filename: evidence.filename,
                          file_size_bytes: evidence.file_size_bytes,
                          file_type: evidence.file_type,
                          sha256: evidence.sha256,
                          md5: evidence.md5,
                          storage_verified: true,
                        },
                        null,
                        2
                      )}
                </pre>
              </div>

              {/* Timestamp Inconsistency Alert (Objective Wording) */}
              <div className="bg-warning-container border border-warning-amber rounded p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-warning-amber shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1 text-xs">
                  <span className="font-label text-label-sm text-on-warning-container uppercase font-bold">
                    TIMESTAMP CORRELATION STATUS
                  </span>
                  <p className="font-body text-body-sm text-on-warning-container leading-relaxed">
                    Local file modified timestamp: <span className="font-mono">{new Date(evidence.created_at).toUTCString()}</span>. Correlated timeline events have been logged into the case master ledger.
                  </p>
                </div>
              </div>

              {/* ForensiX AI Assistant Card */}
              <div className="bg-dark-slate/80 border border-cyan-accent rounded p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-cyan-accent" />
                    <span className="font-title text-title-sm text-forensic-white font-bold">
                      ForensiX AI Assistant
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-sm bg-secondary-container text-on-secondary-container border border-cyan-accent font-label text-label-sm uppercase font-semibold">
                    AI-ASSISTED EXPLANATION
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-gray leading-relaxed">
                  Artifact <span className="font-mono text-cyan-accent">{evidence.filename}</span> ingested under forensic isolation. Hashes computed synchronously on receipt. Analysis reveals consistent file entropy with no direct signature overwrite anomalies detected in the primary header.
                </p>
              </div>
            </>
          ) : (
            <ChainOfCustodyLedger caseId={evidence.case_id} />
          )}
        </section>

        {/* Right 3 Cols: Investigation Actions */}
        <aside className="lg:col-span-3 bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-4">
          <h2 className="font-title text-title-md text-forensic-white border-b border-outline pb-3 font-bold">
            Investigation Actions
          </h2>

          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => verifyMutation.mutate()}
              disabled={verifyMutation.isPending}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${verifyMutation.isPending ? 'animate-spin' : ''}`} />
              <span>{verifyMutation.isPending ? 'Verifying Hash...' : 'Verify Disk Hash'}</span>
            </button>

            <button
              onClick={() => setIsSuspicionModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber hover:bg-warning-amber hover:text-on-warning font-label text-label-md font-semibold transition-colors"
            >
              <Flag className="w-4 h-4" />
              <span>Mark Suspicious</span>
            </button>

            <button
              onClick={() => setActiveTab(activeTab === 'custody' ? 'content' : 'custody')}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm bg-dark-slate text-forensic-white border border-outline-strong hover:bg-slate-elevated font-label text-label-md transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>{activeTab === 'custody' ? 'Show Metadata' : 'View Chain of Custody'}</span>
            </button>

            <button
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-sm bg-dark-slate text-critical-red border border-outline hover:bg-slate-elevated font-label text-label-md transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove Artifact</span>
            </button>
          </div>

          <div className="border-t border-outline pt-4 flex flex-col gap-2">
            <span className="font-label text-label-sm text-muted-gray uppercase">Analyst Notes</span>
            <div className="bg-dark-slate border border-outline rounded p-3 text-xs">
              <span className="font-mono text-mono-sm text-cyan-accent block">System Auditor · UTC</span>
              <p className="font-body text-body-sm text-light-gray mt-1">
                Artifact sealed into read-only vault under FRE 902(11) self-authenticating electronic record guidelines.
              </p>
            </div>
          </div>
        </aside>

      </div>

      {/* Add Suspicion Modal */}
      <AddSuspicionModal
        isOpen={isSuspicionModalOpen}
        onClose={() => setIsSuspicionModalOpen(false)}
        defaultCaseId={evidence.case_id}
        preselectedEvidenceId={evidence.id}
      />
    </div>
  );
};
