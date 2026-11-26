import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Upload,
  Plus,
  Flag,
  Cpu,
  Clock,
  GitCompare,
  FileX2,
  ShieldAlert,
  Cloud,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import {
  fetchCases,
  fetchReviewQueue,
  fetchEvidenceList,
  updateSuspicion,
} from '../api/client';
import { useCase } from '../context/CaseContext';
import { EvidenceImportModal } from '../components/evidence/EvidenceImportModal';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setActiveCaseId } = useCase();
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const { data: cases = [] } = useQuery({
    queryKey: ['cases'],
    queryFn: () => fetchCases(),
  });

  const { data: reviewQueue = [] } = useQuery({
    queryKey: ['reviewQueueDashboard'],
    queryFn: () => fetchReviewQueue(),
  });

  const { data: evidenceItems = [] } = useQuery({
    queryKey: ['evidenceDashboard'],
    queryFn: () => fetchEvidenceList(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      suspicionId,
      status,
    }: {
      suspicionId: string;
      status: 'NEEDS_REVIEW' | 'UNDER_INVESTIGATION' | 'RESOLVED' | 'CONVERTED_TO_FINDING';
    }) => updateSuspicion(suspicionId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      queryClient.invalidateQueries({ queryKey: ['reviewQueueDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reviewQueueCount'] });
    },
  });

  // Calculate metrics purely from live database data
  const collectedCount = evidenceItems.length;
  const analyzedCount = evidenceItems.filter((e) => e.status !== 'Ingested').length;
  const suspiciousCount = reviewQueue.length;
  const needsReviewCount = reviewQueue.filter(
    (s) => s.status === 'NEEDS_REVIEW' || s.status === 'UNDER_INVESTIGATION'
  ).length;
  const activeCasesCount = cases.length;

  return (
    <div className="flex flex-col gap-6 font-body text-forensic-white">
      {/* Page Title & Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-forensic-white tracking-tight">
            Investigation Command Dashboard
          </h1>
          <p className="font-body text-body-sm text-muted-gray mt-0.5">
            Analyze → Flag → Correlate → Reconstruct → Explain → Report
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/add-evidence"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-dark-slate text-forensic-white border border-outline hover:bg-slate-elevated font-label text-label-md font-semibold transition-colors"
          >
            <Upload className="w-4 h-4 text-cyan-accent" />
            <span>Add Evidence</span>
          </Link>
          <Link
            to="/cases/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Case</span>
          </Link>
        </div>
      </div>

      {/* Investigation Status Strip (6 Metric Tiles) */}
      <section aria-label="Investigation Status" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <article className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Collected</span>
          <span className="font-display text-display-md text-forensic-white tabular-nums">
            {collectedCount}
          </span>
          <span className="font-body text-label-md text-muted-gray">Total Ingested</span>
        </article>

        <article className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Analyzed</span>
          <span className="font-display text-display-md text-cyan-accent tabular-nums">
            {analyzedCount}
          </span>
          <span className="font-body text-label-md text-muted-gray">
            {collectedCount > 0 ? `${Math.round((analyzedCount / collectedCount) * 100)}% Parsed` : '0% Parsed'}
          </span>
        </article>

        <article className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Suspicious</span>
          <span className="font-display text-display-md text-warning-amber tabular-nums">
            {suspiciousCount}
          </span>
          <span className="font-body text-label-md text-muted-gray">Active Hypotheses</span>
        </article>

        <article className="bg-midnight-navy border border-warning-amber rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-warning-amber uppercase font-semibold">Needs Review</span>
          <span className="font-display text-display-md text-warning-amber tabular-nums">
            {needsReviewCount}
          </span>
          <span className="font-body text-label-md text-light-gray">Analyst Queue</span>
        </article>

        <article className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Active Cases</span>
          <span className="font-display text-display-md text-forensic-white tabular-nums">
            {activeCasesCount}
          </span>
          <span className="font-body text-label-md text-muted-gray">Open Dockets</span>
        </article>

        <article className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Custody Seal</span>
          <span className="font-display text-display-md text-success-green tabular-nums">
            ACTIVE
          </span>
          <span className="font-body text-label-md text-muted-gray">FRE 902 Sealed</span>
        </article>
      </section>

      {/* Primary Investigation Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left 7 Columns: Active Cases + Review Queue */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          {/* Active Cases Table */}
          <section className="bg-midnight-navy border border-outline rounded flex flex-col overflow-hidden">
            <header className="px-4 py-3 border-b border-outline flex items-center justify-between bg-dark-slate">
              <h2 className="font-headline text-title-md text-forensic-white font-semibold">
                Active Investigations
              </h2>
              <Link to="/cases" className="font-label text-label-md text-cyan-accent hover:underline">
                View All Cases
              </Link>
            </header>
            {cases.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2.5">
                <p className="font-headline text-sm font-bold text-forensic-white">No Active Investigations</p>
                <p className="font-body text-xs text-muted-gray max-w-sm">
                  Register a digital forensic docket to begin mounting read-only evidence and analyzing memory dumps.
                </p>
                <Link
                  to="/cases/new"
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-primary text-on-primary font-label text-xs font-semibold hover:bg-primary-container"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Case</span>
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-midnight-navy border-b border-outline">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">
                        Case ID
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">
                        Case Name
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">
                        Examiner
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {cases.slice(0, 5).map((c) => (
                      <tr key={c.id} className="hover:bg-slate-elevated transition-colors">
                        <td className="px-4 py-3 font-mono text-mono-sm text-cyan-accent whitespace-nowrap">
                          {c.case_number}
                        </td>
                        <td className="px-4 py-3 font-medium text-forensic-white truncate max-w-xs">
                          {c.name}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-sm bg-dark-slate border border-outline font-label text-[10px] uppercase text-light-gray">
                            {c.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-light-gray whitespace-nowrap">
                          {c.investigator}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCaseId(c.id);
                              navigate(`/cases/${c.id}`);
                            }}
                            className="text-cyan-accent hover:underline font-label text-label-md"
                          >
                            Workspace →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Review Queue: Items Requiring Analyst Attention */}
          <section className="bg-midnight-navy border border-outline rounded flex flex-col overflow-hidden">
            <header className="px-4 py-3 border-b border-outline flex items-center justify-between bg-dark-slate">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-warning-amber" />
                <h2 className="font-headline text-title-md text-forensic-white font-semibold">
                  Review Queue — Items Requiring Analyst Attention
                </h2>
              </div>
              <Link to="/review-queue" className="font-label text-label-md text-cyan-accent hover:underline">
                Open Queue ({needsReviewCount})
              </Link>
            </header>
            <div className="divide-y divide-outline text-xs">
              {reviewQueue.length === 0 ? (
                <div className="p-8 text-center text-muted-gray">
                  All flagged suspicions have been triaged.
                </div>
              ) : (
                reviewQueue.slice(0, 4).map((item) => (
                  <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-elevated transition-colors">
                    <div className="flex flex-col gap-1 min-w-0 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-cyan-accent font-medium">{item.suspicion_id}</span>
                        {item.evidence_name && (
                          <span className="font-mono text-muted-gray text-[11px] truncate max-w-[140px]">
                            {item.evidence_name}
                          </span>
                        )}
                        <span className="px-1.5 py-0.2 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-[10px] uppercase">
                          {item.suspicion_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="font-medium text-forensic-white truncate">{item.title}</p>
                      <p className="text-muted-gray text-[11px] line-clamp-1">{item.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate('/review-queue')}
                        className="px-2.5 py-1 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold"
                      >
                        Review
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatusMutation.mutate({
                            suspicionId: item.id,
                            status: 'UNDER_INVESTIGATION',
                          })
                        }
                        className="px-2.5 py-1 rounded-sm bg-dark-slate text-light-gray border border-outline hover:bg-slate-elevated font-label text-label-md"
                      >
                        Investigate
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStatusMutation.mutate({
                            suspicionId: item.id,
                            status: 'RESOLVED',
                          })
                        }
                        className="px-2.5 py-1 rounded-sm bg-dark-slate text-muted-gray border border-outline hover:text-success-green font-label text-label-md"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right 5 Columns: Forensic Capabilities + Live Timeline Highlights */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          {/* Forensic Capability Hub */}
          <section className="bg-midnight-navy border border-outline rounded p-4 flex flex-col gap-3">
            <h2 className="font-headline text-title-md text-forensic-white font-semibold">
              Forensic Capability Workspace
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-label">
              <Link
                to="/memory"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <Cpu className="w-4 h-4 text-cyan-accent" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Memory Forensics</span>
                <span className="text-[11px] text-muted-gray">Volatility 3 engine</span>
              </Link>

              <Link
                to="/timestamps"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <Clock className="w-4 h-4 text-warning-amber" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Timestamps</span>
                <span className="text-[11px] text-muted-gray">Normalization & regression</span>
              </Link>

              <Link
                to="/correlation"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <GitCompare className="w-4 h-4 text-cyan-accent" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Evidence Graph</span>
                <span className="text-[11px] text-muted-gray">Cross-source correlation</span>
              </Link>

              <Link
                to="/deleted-files"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <FileX2 className="w-4 h-4 text-critical-red" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Deleted Recovery</span>
                <span className="text-[11px] text-muted-gray">DL-based reconstruction</span>
              </Link>

              <Link
                to="/anti-forensics"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <ShieldAlert className="w-4 h-4 text-warning-amber" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Anti-Forensics</span>
                <span className="text-[11px] text-muted-gray">Timestomp & wiper audit</span>
              </Link>

              <Link
                to="/cloud"
                className="p-3 rounded-sm bg-dark-slate border border-outline hover:border-cyan-accent flex flex-col gap-1.5 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <Cloud className="w-4 h-4 text-cyan-accent" />
                  <ArrowRight className="w-3 h-3 text-muted-gray group-hover:text-forensic-white group-hover:translate-x-0.5 transition-transform" />
                </div>
                <span className="font-semibold text-forensic-white">Cloud Sources</span>
                <span className="text-[11px] text-muted-gray">AWS, Azure, GCP audit</span>
              </Link>
            </div>
          </section>

          {/* Court Admissibility & FRE Standards */}
          <section className="bg-midnight-navy border border-outline rounded p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-success-green" />
                <h3 className="font-headline text-title-sm text-forensic-white font-semibold">
                  Chain of Custody & Court Admissibility
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded-sm bg-dark-slate border border-outline text-[10px] font-mono text-success-green">
                FRE 902(11)/(14)
              </span>
            </div>
            <p className="text-xs text-muted-gray leading-relaxed">
              Every acquired artifact is streamed directly into an isolated, write-protected store. SHA-256 and MD5 hashes are calculated at ingestion and cryptographically sealed with HMAC.
            </p>
            <div className="pt-2 border-t border-outline flex items-center justify-between text-xs">
              <span className="font-mono text-[11px] text-muted-gray">Tamper-seal integrity</span>
              <Link to="/custody" className="font-label text-cyan-accent hover:underline flex items-center gap-1">
                <span>View Full Audit Ledger</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </section>
        </div>
      </div>

      {/* Evidence Ingestion Modal */}
      <EvidenceImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  );
};
