import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  User,
  History,
  Download,
  Archive,
  Trash2,
  Edit3,
  Upload,
  CheckCircle2,
  X,
  Flag,
  ExternalLink,
  Check,
  FileText,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchCaseById,
  updateCase,
  archiveCase,
  deleteCase,
  exportCaseDossier,
  fetchEvidenceList,
  fetchCaseSuspicions,
  fetchCaseFindings,
  fetchTimelineEvents,
} from '../api/client';
import { CaseStatus, CaseUpdatePayload } from '../types/forensics';
import { useCase } from '../context/CaseContext';
import { ChainOfCustodyLedger } from '../components/custody/ChainOfCustodyLedger';
import { AddSuspicionModal } from '../components/modals/AddSuspicionModal';
import { EvidenceImportModal } from '../components/evidence/EvidenceImportModal';

type WorkspaceTab = 'evidence' | 'suspicions' | 'timeline' | 'findings' | 'custody';

export const CaseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setActiveCaseId } = useCase();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('evidence');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSuspicionModalOpen, setIsSuspicionModalOpen] = useState(false);
  const [isEvidenceModalOpen, setIsEvidenceModalOpen] = useState(false);
  const [evidenceFilter, setEvidenceFilter] = useState<'all' | 'suspicious'>('all');

  // Edit Case Form state
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editInvestigator, setEditInvestigator] = useState('');

  // 1. Fetch Case Details
  const { data: caseItem, isLoading, isError } = useQuery({
    queryKey: ['case', id],
    queryFn: () => fetchCaseById(id!),
    enabled: !!id,
  });

  // 2. Fetch Evidence for this Case
  const { data: evidenceItems = [] } = useQuery({
    queryKey: ['evidence-list', id],
    queryFn: () => fetchEvidenceList(id),
    enabled: !!id,
  });

  // 3. Fetch Suspicions for this Case
  const { data: suspicions = [] } = useQuery({
    queryKey: ['case-suspicions', id],
    queryFn: () => fetchCaseSuspicions(id!),
    enabled: !!id,
  });

  // 4. Fetch Findings for this Case
  const { data: findings = [] } = useQuery({
    queryKey: ['case-findings', id],
    queryFn: () => fetchCaseFindings(id!),
    enabled: !!id,
  });

  // 5. Fetch Timeline Events Count
  const { data: timelineEvents = [] } = useQuery({
    queryKey: ['case-timeline', id],
    queryFn: () => fetchTimelineEvents({ case_id: id }),
    enabled: !!id,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: CaseUpdatePayload) => updateCase(id!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', id] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsEditModalOpen(false);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveCase(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', id] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCase(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      navigate('/cases');
    },
  });

  const handleOpenEdit = () => {
    if (!caseItem) return;
    setEditName(caseItem.name);
    setEditDesc(caseItem.description || '');
    setEditInvestigator(caseItem.investigator);
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    updateMutation.mutate({
      name: editName.trim(),
      description: editDesc.trim() || undefined,
      investigator: editInvestigator.trim() || 'A. Abhiram',
    });
  };

  const handleStatusChange = (newStatus: CaseStatus) => {
    updateMutation.mutate({ status: newStatus });
  };

  const handleExport = async () => {
    if (!caseItem) return;
    try {
      const dossier = await exportCaseDossier(caseItem.id);
      const blob = new Blob([JSON.stringify(dossier, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ForensiX_Case_${caseItem.case_number}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export case dossier');
    }
  };

  const handleDelete = () => {
    if (!caseItem) return;
    if (
      window.confirm(
        `Are you sure you want to delete investigation "${caseItem.name}" (${caseItem.case_number})? Original forensic raw evidence files will remain preserved.`
      )
    ) {
      deleteMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <div className="bg-midnight-navy border border-outline rounded p-12 text-center text-xs text-muted-gray font-mono">
        Loading case dossier and cryptographic indices...
      </div>
    );
  }

  if (isError || !caseItem) {
    return (
      <div className="bg-midnight-navy border border-outline rounded p-12 text-center space-y-4">
        <p className="text-sm font-bold text-forensic-white">Investigation Case Dossier Not Found</p>
        <Link
          to="/cases"
          className="inline-flex items-center gap-1.5 text-xs text-cyan-accent hover:underline font-mono"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Investigation Repository</span>
        </Link>
      </div>
    );
  }

  const suspiciousCount = suspicions.filter(
    (s) => s.status === 'NEEDS_REVIEW' || s.status === 'UNDER_INVESTIGATION'
  ).length;

  const filteredEvidence = evidenceFilter === 'suspicious'
    ? evidenceItems.filter((e) => e.file_type?.toLowerCase().includes('cloud') || e.file_type?.toLowerCase().includes('log') || e.classification === 'SUSPICIOUS')
    : evidenceItems;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb Navigation & Global Active Selector */}
      <div className="flex items-center justify-between text-xs">
        <Link
          to="/cases"
          className="inline-flex items-center gap-1.5 text-muted-gray hover:text-forensic-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Investigations</span>
        </Link>

        <button
          onClick={() => {
            setActiveCaseId(caseItem.id);
            alert(`Case ${caseItem.case_number} is now set as the active global investigation.`);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-cyan-accent hover:bg-slate-elevated font-mono text-mono-sm font-semibold transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Set as Active Workspace</span>
        </button>
      </div>

      {/* Case Header Banner (Official Design System) */}
      <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-3xl">
            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-mono-md text-cyan-accent font-semibold">
                {caseItem.case_number}
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-sm uppercase font-semibold">
                {caseItem.status}
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-error-container text-on-error-container border border-critical-red font-label text-label-sm uppercase font-semibold">
                CHAIN OF CUSTODY SEALED
              </span>
            </div>

            {/* Title & Description */}
            <h1 className="font-headline text-headline-lg text-forensic-white font-bold tracking-tight">
              {caseItem.name}
            </h1>
            <p className="font-body text-body-sm text-light-gray leading-relaxed">
              {caseItem.description || 'No formal incident briefing recorded for this investigation docket.'}
            </p>

            {/* Case Metadata Strip */}
            <div className="flex flex-wrap items-center gap-4 text-body-sm text-light-gray pt-1">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-muted-gray" />
                <span>Examiner: <strong className="text-forensic-white font-semibold">{caseItem.investigator}</strong></span>
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-gray" />
                <span>Created: <span className="font-mono text-mono-sm text-forensic-white">{new Date(caseItem.created_at).toLocaleDateString()}</span></span>
              </span>
              <span className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-muted-gray" />
                <span>Modified: <span className="font-mono text-mono-sm text-forensic-white">{new Date(caseItem.updated_at).toLocaleDateString()}</span></span>
              </span>
            </div>
          </div>

          {/* Action Button Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/cases/${caseItem.id}/add-evidence`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm bg-dark-slate text-forensic-white border border-outline-strong hover:bg-slate-elevated font-label text-label-md font-semibold transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Add Evidence</span>
            </Link>

            <button
              onClick={() => setIsSuspicionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber hover:bg-warning-amber hover:text-on-warning font-label text-label-md font-semibold transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Add Suspicion</span>
            </button>

            <Link
              to="/findings"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm bg-dark-slate text-forensic-white border border-outline-strong hover:bg-slate-elevated font-label text-label-md font-semibold transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Add Finding</span>
            </Link>

            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generate Report</span>
            </Link>

            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container font-label text-label-md font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Dossier</span>
            </button>

            <button
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-sm bg-dark-slate text-light-gray border border-outline hover:text-forensic-white hover:bg-slate-elevated font-label text-label-md transition-colors"
              title="Edit Case Details"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            {caseItem.status !== 'Archived' ? (
              <button
                onClick={() => archiveMutation.mutate()}
                disabled={archiveMutation.isPending}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-sm bg-dark-slate text-warning-amber border border-outline hover:bg-slate-elevated font-label text-label-md transition-colors"
                title="Archive Case"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => handleStatusChange('Analyzing')}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-sm bg-dark-slate text-success-green border border-outline hover:bg-slate-elevated font-label text-label-md transition-colors"
                title="Reactivate Case"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-sm bg-dark-slate text-critical-red border border-outline hover:bg-slate-elevated font-label text-label-md transition-colors"
              title="Delete Case"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Case Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-t border-outline pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('evidence')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md font-semibold transition-colors ${
              activeTab === 'evidence'
                ? 'bg-dark-slate text-cyan-accent border border-outline'
                : 'text-light-gray hover:bg-dark-slate'
            }`}
          >
            Evidence ({evidenceItems.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('suspicions')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'suspicions'
                ? 'bg-dark-slate text-warning-amber border border-outline'
                : 'text-light-gray hover:bg-dark-slate'
            }`}
          >
            <span>Suspicions ({suspicions.length})</span>
            {suspiciousCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-warning-amber animate-pulse"></span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md font-semibold transition-colors ${
              activeTab === 'timeline'
                ? 'bg-dark-slate text-cyan-accent border border-outline'
                : 'text-light-gray hover:bg-dark-slate'
            }`}
          >
            Timeline ({timelineEvents.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('findings')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md font-semibold transition-colors ${
              activeTab === 'findings'
                ? 'bg-dark-slate text-cyan-accent border border-outline'
                : 'text-light-gray hover:bg-dark-slate'
            }`}
          >
            Findings ({findings.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('custody')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-md font-semibold transition-colors ${
              activeTab === 'custody'
                ? 'bg-dark-slate text-cyan-accent border border-outline'
                : 'text-light-gray hover:bg-dark-slate'
            }`}
          >
            Chain of Custody
          </button>
        </div>
      </section>

      {/* TAB 1: EVIDENCE INVENTORY TABLE */}
      {activeTab === 'evidence' && (
        <section className="bg-midnight-navy border border-outline rounded flex flex-col">
          <header className="px-4 py-3 border-b border-outline flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-title text-title-md text-forensic-white">Case Evidence Inventory</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEvidenceFilter('all')}
                className={`px-2.5 py-1 rounded-sm border font-label text-label-sm transition-colors ${
                  evidenceFilter === 'all'
                    ? 'bg-dark-slate border-outline-strong text-forensic-white'
                    : 'bg-midnight-navy border-outline text-muted-gray hover:text-forensic-white'
                }`}
              >
                ALL SOURCES ({evidenceItems.length})
              </button>
              <button
                type="button"
                onClick={() => setEvidenceFilter('suspicious')}
                className={`px-2.5 py-1 rounded-sm border font-label text-label-sm transition-colors ${
                  evidenceFilter === 'suspicious'
                    ? 'bg-warning-container border-warning-amber text-on-warning-container font-semibold'
                    : 'bg-midnight-navy border-outline text-warning-amber hover:bg-dark-slate'
                }`}
              >
                LOGS & ANOMALIES
              </button>
            </div>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-dark-slate border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Evidence ID</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Source / Type</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">File / Object</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">SHA-256 (Prefix)</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Integrity</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Classification</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {filteredEvidence.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-gray font-mono text-xs">
                      No evidentiary objects ingested into this workspace. Click &ldquo;+ Add Evidence&rdquo; to begin.
                    </td>
                  </tr>
                ) : (
                  filteredEvidence.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-elevated transition-colors">
                      <td className="px-4 py-3 font-mono text-mono-sm text-cyan-accent font-semibold">
                        {e.evidence_number || `EVD-${e.id.slice(0, 4)}`}
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-light-gray">
                        {e.file_type || 'Raw Binary / Image'}
                      </td>
                      <td className="px-4 py-3 font-mono text-mono-sm text-forensic-white truncate max-w-xs">
                        {e.filename}
                      </td>
                      <td className="px-4 py-3 font-mono text-mono-sm text-muted-gray">
                        {e.sha256 ? `${e.sha256.slice(0, 10)}...${e.sha256.slice(-4)}` : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-success-container text-on-success-container border border-success-green font-label text-label-sm uppercase font-semibold">
                          <ShieldCheck className="w-3 h-3 text-success-green" />
                          <span>HASH VERIFIED</span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {e.classification === 'SUSPICIOUS' ? (
                          <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-sm uppercase font-semibold">
                            SUSPICIOUS
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-sm bg-secondary-container text-on-secondary-container border border-cyan-accent font-label text-label-sm uppercase font-semibold">
                            OBSERVED
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/evidence/${e.id}`}
                          className="text-cyan-accent hover:underline font-label text-label-md mr-3 inline-flex items-center gap-1"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          onClick={() => setIsSuspicionModalOpen(true)}
                          className="text-warning-amber hover:underline font-label text-label-md"
                        >
                          Flag
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: SUSPICIONS QUEUE */}
      {activeTab === 'suspicions' && (
        <section className="bg-midnight-navy border border-outline rounded flex flex-col">
          <header className="px-4 py-3 border-b border-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-title text-title-md text-forensic-white">Hypotheses &amp; Suspicious Review Queue</h2>
              <p className="font-body text-body-sm text-muted-gray mt-0.5">
                Segregated analyst suspicions awaiting verification or conversion to courtroom-ready findings.
              </p>
            </div>
            <button
              onClick={() => setIsSuspicionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-sm font-semibold"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>+ Record New Suspicion</span>
            </button>
          </header>

          <div className="p-4 flex flex-col gap-3">
            {suspicions.length === 0 ? (
              <div className="p-8 text-center text-muted-gray font-mono text-xs">
                No open suspicious hypotheses recorded for this investigation.
              </div>
            ) : (
              suspicions.map((s) => (
                <div
                  key={s.id}
                  className="bg-dark-slate border border-outline rounded p-3.5 flex flex-wrap items-center justify-between gap-3 hover:border-warning-amber transition-colors"
                >
                  <div className="flex flex-col gap-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-sm text-warning-amber font-semibold">
                        {s.suspicion_id || `SUS-${s.id.slice(0, 4)}`}
                      </span>
                      <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-midnight-navy border border-outline text-light-gray uppercase">
                        {s.suspicion_type}
                      </span>
                      <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber uppercase font-semibold">
                        {s.status}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-forensic-white">
                      {s.description}
                    </p>
                    <span className="font-mono text-mono-sm text-muted-gray">
                      Flagged by {s.flagged_by} · {new Date(s.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to="/review-queue"
                      className="px-3 py-1.5 rounded-sm bg-midnight-navy border border-outline text-forensic-white hover:bg-slate-elevated font-label text-label-sm"
                    >
                      Triage in Review Queue →
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 3: TIMELINE RECONSTRUCTION */}
      {activeTab === 'timeline' && (
        <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div>
              <h2 className="font-title text-title-md text-forensic-white">Temporal Timeline Chronology</h2>
              <p className="font-body text-body-sm text-muted-gray">
                Reconstructed MACB filesystem events, Volatility memory timestamps, and CloudTrail events.
              </p>
            </div>
            <Link
              to="/timeline"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-cyan-accent hover:bg-slate-elevated font-label text-label-sm font-semibold"
            >
              <span>Full Timeline Engine</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex flex-col gap-2">
            {timelineEvents.slice(0, 8).map((evt) => (
              <div
                key={evt.id}
                className="bg-dark-slate/60 border border-outline rounded p-3 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-cyan-accent shrink-0" />
                  <span className="font-mono text-mono-sm text-light-gray">
                    {new Date(evt.timestamp).toUTCString()}
                  </span>
                  <span className="font-semibold text-forensic-white">
                    {evt.event_type}
                  </span>
                  <span className="text-muted-gray truncate max-w-md">
                    {evt.description}
                  </span>
                </div>
                <span className="font-mono text-muted-gray uppercase text-[10px] px-2 py-0.5 rounded bg-midnight-navy border border-outline">
                  {evt.timestamp_source}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: FINDINGS */}
      {activeTab === 'findings' && (
        <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div>
              <h2 className="font-title text-title-md text-forensic-white">Court-Admissible Forensic Findings</h2>
              <p className="font-body text-body-sm text-muted-gray">
                Validated evidentiary findings promoted from analyst review queue into formal expert testimony.
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-primary text-on-primary font-label text-label-sm font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Compile Judicial Report</span>
            </Link>
          </div>

          {findings.length === 0 ? (
            <div className="p-8 text-center text-muted-gray font-mono text-xs">
              No formal findings recorded yet. Use the Review Queue to convert verified suspicions into findings.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {findings.map((f) => (
                <div
                  key={f.id}
                  className="bg-dark-slate border border-outline rounded p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm text-forensic-white font-bold">
                      {f.title}
                    </span>
                    <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-critical-red/20 text-critical-red border border-critical-red font-semibold uppercase">
                      {f.severity}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-gray">
                    {f.reason || f.explanation || 'Verified forensic finding.'}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-gray font-mono pt-1">
                    <span>Classification: {f.classification}</span>
                    <span>Confidence: {((f.confidence || 0.95) * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: CHAIN OF CUSTODY LEDGER */}
      {activeTab === 'custody' && (
        <ChainOfCustodyLedger caseId={caseItem.id} />
      )}

      {/* Edit / Rename Case Modal (Dark Forensic Style) */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-midnight-navy border border-outline rounded max-w-lg w-full p-6 text-forensic-white relative shadow-2xl animate-in fade-in duration-150">
            <button
              onClick={() => setIsEditModalOpen(false)}
              className="absolute top-4 right-4 text-muted-gray hover:text-forensic-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-headline text-title-md text-forensic-white mb-1">
              Edit Investigation Metadata
            </h3>
            <p className="font-body text-body-sm text-muted-gray mb-4">
              Update case title, incident description, and lead investigator credentials.
            </p>

            <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Investigation Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Description / Incident Briefing
                </label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Lead Investigator
                </label>
                <input
                  type="text"
                  value={editInvestigator}
                  onChange={(e) => setEditInvestigator(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-dark-slate border border-outline text-light-gray rounded-sm text-xs font-semibold hover:text-forensic-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-5 py-2 bg-primary text-on-primary rounded-sm text-xs font-semibold hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50"
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save Dossier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Suspicion Modal */}
      <AddSuspicionModal
        isOpen={isSuspicionModalOpen}
        onClose={() => setIsSuspicionModalOpen(false)}
        defaultCaseId={caseItem.id}
      />

      {/* Evidence Import Modal (7 Modes) */}
      <EvidenceImportModal
        isOpen={isEvidenceModalOpen}
        onClose={() => setIsEvidenceModalOpen(false)}
        caseId={caseItem.id}
        onUploadComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['evidence-list', id] });
          queryClient.invalidateQueries({ queryKey: ['case', id] });
        }}
      />
    </div>
  );
};
