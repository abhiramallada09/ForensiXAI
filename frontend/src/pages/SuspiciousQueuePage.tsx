import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Flag,
  Search,
  RefreshCw,
  Trash2,
  FileCheck,
} from 'lucide-react';
import {
  fetchReviewQueue,
  updateSuspicion,
  convertSuspicionToFinding,
  deleteSuspicion,
} from '../api/client';
import { useCase } from '../context/CaseContext';
import { SuspicionItem, SuspicionStatus, SuspicionSeverity } from '../types/forensics';
import { AddSuspicionModal } from '../components/modals/AddSuspicionModal';

export const SuspiciousQueuePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedSuspicion, setSelectedSuspicion] = useState<SuspicionItem | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  // Fetch all review queue items
  const {
    data: suspicions = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['reviewQueue', selectedCaseId, statusFilter, severityFilter],
    queryFn: () =>
      fetchReviewQueue(
        selectedCaseId === 'ALL' ? undefined : selectedCaseId,
        statusFilter === 'ALL' ? undefined : statusFilter,
        severityFilter === 'ALL' ? undefined : severityFilter
      ),
  });

  // Convert to Finding Mutation
  const convertMutation = useMutation({
    mutationFn: (suspicionId: string) =>
      convertSuspicionToFinding(suspicionId, resolutionNotes || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      queryClient.invalidateQueries({ queryKey: ['reviewQueueCount'] });
      queryClient.invalidateQueries({ queryKey: ['findings'] });
      setSelectedSuspicion(null);
      setResolutionNotes('');
    },
  });

  // Update Status Mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({
      suspicionId,
      status,
      notes,
    }: {
      suspicionId: string;
      status: SuspicionStatus;
      notes?: string;
    }) =>
      updateSuspicion(suspicionId, {
        status,
        resolution_notes: notes,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      queryClient.invalidateQueries({ queryKey: ['reviewQueueCount'] });
      setSelectedSuspicion(null);
      setResolutionNotes('');
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (suspicionId: string) => deleteSuspicion(suspicionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      queryClient.invalidateQueries({ queryKey: ['reviewQueueCount'] });
    },
  });

  // Filter client-side by search query
  const filteredSuspicions = suspicions.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.suspicion_id.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      (item.evidence_name && item.evidence_name.toLowerCase().includes(q)) ||
      item.flagged_by.toLowerCase().includes(q)
    );
  });

  // Metrics counts
  const totalCount = suspicions.length;
  const needsReviewCount = suspicions.filter((s) => s.status === 'NEEDS_REVIEW').length;
  const underInvestCount = suspicions.filter((s) => s.status === 'UNDER_INVESTIGATION').length;
  const convertedCount = suspicions.filter((s) => s.status === 'CONVERTED_TO_FINDING').length;
  const resolvedCount = suspicions.filter((s) => s.status === 'RESOLVED').length;

  const getSeverityBadge = (sev: SuspicionSeverity) => {
    switch (sev) {
      case 'CRITICAL':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-error-container text-on-error-container border border-critical-red font-label text-[10px] font-bold uppercase tracking-wider">
            CRITICAL
          </span>
        );
      case 'HIGH':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-[10px] font-bold uppercase tracking-wider">
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-slate-elevated text-forensic-white border border-outline font-label text-[10px] font-medium uppercase tracking-wider">
            MEDIUM
          </span>
        );
      case 'LOW':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-dark-slate text-muted-gray border border-outline font-label text-[10px] uppercase tracking-wider">
            LOW
          </span>
        );
    }
  };

  const getStatusBadge = (status: SuspicionStatus) => {
    switch (status) {
      case 'NEEDS_REVIEW':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-dark-slate text-warning-amber border border-warning-amber font-label text-[10px] font-bold uppercase tracking-wider">
            NEEDS REVIEW
          </span>
        );
      case 'UNDER_INVESTIGATION':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-primary-container text-on-primary-container border border-secondary-blue font-label text-[10px] font-semibold uppercase tracking-wider">
            UNDER INVESTIGATION
          </span>
        );
      case 'CONVERTED_TO_FINDING':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-dark-slate text-cyan-accent border border-cyan-accent font-label text-[10px] font-semibold uppercase tracking-wider">
            CONVERTED TO FINDING
          </span>
        );
      case 'RESOLVED':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-success-container text-on-success-container border border-success-green font-label text-[10px] font-semibold uppercase tracking-wider">
            RESOLVED
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-forensic-white tracking-tight">
            Review Queue
          </h1>
          <p className="font-body text-body-sm text-muted-gray mt-0.5">
            Items flagged for examiner validation. Strictly separates{' '}
            <span className="text-cyan-accent font-mono font-semibold">OBSERVED</span> evidence
            from <span className="text-warning-amber font-mono font-semibold">SUSPICIOUS</span>{' '}
            hypotheses before establishing formal findings.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            className="p-2 rounded-sm bg-dark-slate border border-outline text-muted-gray hover:text-forensic-white hover:bg-slate-elevated transition-colors"
            title="Refresh queue"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-md font-semibold hover:bg-amber-900/60 transition-colors"
          >
            <Flag className="w-4 h-4 text-warning-amber" />
            <span>Add Suspicion</span>
          </button>
        </div>
      </div>

      {/* Metrics Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Total Items</span>
          <span className="font-display text-display-md text-forensic-white tabular-nums">
            {totalCount}
          </span>
          <span className="text-[11px] text-muted-gray">All recorded hypotheses</span>
        </div>

        <div className="bg-midnight-navy border border-warning-amber rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-warning-amber uppercase">Needs Review</span>
          <span className="font-display text-display-md text-warning-amber tabular-nums">
            {needsReviewCount}
          </span>
          <span className="text-[11px] text-light-gray">Awaiting analyst assessment</span>
        </div>

        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">
            Under Investigation
          </span>
          <span className="font-display text-display-md text-cyan-accent tabular-nums">
            {underInvestCount}
          </span>
          <span className="text-[11px] text-light-gray">Active lead verification</span>
        </div>

        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">
            Converted to Finding
          </span>
          <span className="font-display text-display-md text-forensic-white tabular-nums">
            {convertedCount}
          </span>
          <span className="text-[11px] text-light-gray">Admitted to case register</span>
        </div>

        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-muted-gray uppercase">Resolved / Closed</span>
          <span className="font-display text-display-md text-success-green tabular-nums">
            {resolvedCount}
          </span>
          <span className="text-[11px] text-light-gray">Cleared / Disproven</span>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="bg-midnight-navy border border-outline rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search Input */}
          <div className="relative flex items-center flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-muted-gray absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Suspicion ID, Evidence ID, title, description..."
              className="w-full pl-9 pr-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
            />
          </div>

          {/* Case Filter */}
          <select
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            className="px-2.5 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
          >
            <option value="ALL">All Cases</option>
            {allCases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_number}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEEDS_REVIEW">Needs Review</option>
            <option value="UNDER_INVESTIGATION">Under Investigation</option>
            <option value="CONVERTED_TO_FINDING">Converted to Finding</option>
            <option value="RESOLVED">Resolved</option>
          </select>

          {/* Severity Filter */}
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <span className="font-mono text-muted-gray text-[11px]">
          Showing {filteredSuspicions.length} of {totalCount} items
        </span>
      </div>

      {/* Review Queue Forensic Table */}
      <section className="bg-midnight-navy border border-outline rounded overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-dark-slate border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Suspicion ID
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Related Evidence
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Type
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Title & Description
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Severity
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Status
              </th>
              <th scope="col" className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase">
                Flagged By
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-muted-gray uppercase text-right"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-gray">
                  Loading review queue records...
                </td>
              </tr>
            ) : filteredSuspicions.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-gray">
                  No suspicions found matching current filters.
                </td>
              </tr>
            ) : (
              filteredSuspicions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-elevated transition-colors">
                  <td className="px-4 py-3 font-mono text-mono-sm text-cyan-accent whitespace-nowrap font-medium">
                    {item.suspicion_id}
                  </td>
                  <td className="px-4 py-3 font-mono text-mono-sm text-forensic-white whitespace-nowrap">
                    {item.evidence_name ? (
                      <span title={item.evidence_name}>{item.evidence_name}</span>
                    ) : (
                      <span className="text-muted-gray">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-light-gray whitespace-nowrap">
                    {item.suspicion_type.replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-3 max-w-sm">
                    <p className="font-semibold text-forensic-white truncate">{item.title}</p>
                    <p className="text-muted-gray text-[11px] line-clamp-2 mt-0.5">
                      {item.description}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{getSeverityBadge(item.severity)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{getStatusBadge(item.status)}</td>
                  <td className="px-4 py-3 text-light-gray whitespace-nowrap">
                    <div>{item.flagged_by}</div>
                    <div className="font-mono text-[10px] text-muted-gray">
                      {new Date(item.flagged_at).toISOString().split('T')[0]}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSuspicion(item)}
                        className="text-cyan-accent hover:underline font-label text-label-md"
                      >
                        Review
                      </button>

                      {item.status !== 'CONVERTED_TO_FINDING' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Convert ${item.suspicion_id} to an authoritative forensic finding?`
                              )
                            ) {
                              convertMutation.mutate(item.id);
                            }
                          }}
                          className="text-light-gray hover:text-forensic-white hover:underline font-label text-label-md"
                          title="Convert to formal finding"
                        >
                          Convert
                        </button>
                      )}

                      {item.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateStatusMutation.mutate({
                              suspicionId: item.id,
                              status: 'RESOLVED',
                              notes: 'Resolved by examiner during review queue triage',
                            })
                          }
                          className="text-muted-gray hover:text-success-green hover:underline font-label text-label-md"
                          title="Mark resolved"
                        >
                          Resolve
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete suspicion ${item.suspicion_id}?`)) {
                            deleteMutation.mutate(item.id);
                          }
                        }}
                        className="text-muted-gray hover:text-critical-red p-1 rounded transition-colors"
                        title="Delete suspicion record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Suspicion Detail & Examiner Conversion Drawer */}
      {selectedSuspicion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-none">
          <div className="w-full max-w-2xl bg-midnight-navy border border-outline rounded shadow-2xl flex flex-col max-h-[90vh]">
            <div className="h-14 px-5 border-b border-outline flex items-center justify-between bg-dark-slate">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber flex items-center justify-center">
                  <Flag className="w-4 h-4 text-warning-amber" />
                </div>
                <div>
                  <h3 className="font-headline text-title-md text-forensic-white font-semibold">
                    {selectedSuspicion.suspicion_id} — Review & Triage
                  </h3>
                  <p className="text-[11px] text-muted-gray">Examiner verification workflow</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSuspicion(null)}
                className="p-1 rounded text-muted-gray hover:text-forensic-white"
              >
                ✕
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto flex flex-col gap-4 text-xs font-body">
              <div className="flex items-center gap-3">
                {getSeverityBadge(selectedSuspicion.severity)}
                {getStatusBadge(selectedSuspicion.status)}
                <span className="font-mono text-muted-gray text-[11px]">
                  Flagged {new Date(selectedSuspicion.flagged_at).toLocaleString()} by{' '}
                  {selectedSuspicion.flagged_by}
                </span>
              </div>

              <div>
                <h4 className="font-headline text-title-sm text-forensic-white">
                  {selectedSuspicion.title}
                </h4>
                <p className="text-light-gray mt-1 leading-relaxed bg-dark-slate p-3 rounded-sm border border-outline">
                  {selectedSuspicion.description}
                </p>
              </div>

              {selectedSuspicion.evidence_name && (
                <div className="p-3 rounded-sm bg-dark-slate border border-outline flex items-center justify-between">
                  <div>
                    <span className="font-label text-muted-gray block uppercase text-[10px]">
                      Linked Evidence File
                    </span>
                    <span className="font-mono text-forensic-white">
                      {selectedSuspicion.evidence_name}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-sm bg-midnight-navy border border-outline font-mono text-[10px] text-cyan-accent">
                    OBSERVED ARTIFACT
                  </span>
                </div>
              )}

              {/* Examiner Resolution Notes */}
              <div>
                <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                  Examiner Triage Notes & Verification Basis
                </label>
                <textarea
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Record observations, cross-validation references, or verification steps taken..."
                  className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none resize-none font-body text-body-sm"
                />
              </div>

              {/* Actions Footer */}
              <div className="pt-3 border-t border-outline flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedSuspicion(null)}
                  className="px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-light-gray hover:bg-slate-elevated font-label text-label-md"
                >
                  Close
                </button>

                {selectedSuspicion.status !== 'UNDER_INVESTIGATION' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        suspicionId: selectedSuspicion.id,
                        status: 'UNDER_INVESTIGATION',
                        notes: resolutionNotes || 'Assigned to active investigation queue',
                      })
                    }
                    className="px-3 py-1.5 rounded-sm bg-primary-container text-on-primary-container border border-secondary-blue font-label text-label-md font-semibold hover:bg-slate-elevated"
                  >
                    Set Under Investigation
                  </button>
                )}

                {selectedSuspicion.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        suspicionId: selectedSuspicion.id,
                        status: 'RESOLVED',
                        notes: resolutionNotes || 'Resolved by examiner during review',
                      })
                    }
                    className="px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-success-green hover:bg-slate-elevated font-label text-label-md font-semibold"
                  >
                    Mark Resolved
                  </button>
                )}

                {selectedSuspicion.status !== 'CONVERTED_TO_FINDING' && (
                  <button
                    type="button"
                    onClick={() => convertMutation.mutate(selectedSuspicion.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Convert to Official Finding</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Suspicion Modal */}
      <AddSuspicionModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
    </div>
  );
};
