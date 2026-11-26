import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileCheck2,
  FolderArchive,
  Plus,
  Search,
  Filter,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { fetchCaseFindings, createCaseFinding, deleteFinding } from '../api/client';
import { useCase } from '../context/CaseContext';
import { EvidenceBadge } from '../components/common/EvidenceBadge';
import { ForensicFinding } from '../types/forensics';

export const FindingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [filterSeverity, setFilterSeverity] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // New Finding Form State
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDescription, setNewDescription] = useState<string>('');
  const [newSeverity, setNewSeverity] = useState<string>('HIGH');
  const [newClassification, setNewClassification] = useState<string>('CORRELATED');
  const [newConfidence, setNewConfidence] = useState<number>(95);

  React.useEffect(() => {
    if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [activeCase, selectedCaseId]);

  // Query findings
  const { data: findings = [], isLoading } = useQuery({
    queryKey: ['case-findings', selectedCaseId],
    queryFn: () => fetchCaseFindings(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  // Create finding mutation
  const createMutation = useMutation({
    mutationFn: () =>
      createCaseFinding(selectedCaseId, {
        title: newTitle,
        reason: newDescription,
        explanation: newDescription,
        severity: newSeverity,
        classification: newClassification,
        confidence: newConfidence / 100,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-findings', selectedCaseId] });
      setIsCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setActionSuccess('Forensic finding confirmed and cataloged successfully.');
      setTimeout(() => setActionSuccess(null), 5000);
    },
  });

  // Delete finding mutation
  const deleteMutation = useMutation({
    mutationFn: (findingId: string) => deleteFinding(findingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-findings', selectedCaseId] });
    },
  });

  const filteredFindings = findings.filter((f) => {
    if (filterSeverity !== 'All' && f.severity?.toUpperCase() !== filterSeverity.toUpperCase()) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTitle = f.title?.toLowerCase().includes(q) ?? false;
      const matchDesc = (f.reason || f.explanation || '').toLowerCase().includes(q);
      const matchFindingNum = f.id?.toLowerCase().includes(q) ?? false;
      if (!matchTitle && !matchDesc && !matchFindingNum) return false;
    }
    return true;
  });

  const getSeverityBadge = (severity: string) => {
    const s = (severity || '').toUpperCase();
    switch (s) {
      case 'CRITICAL':
        return 'bg-rose-950/60 text-rose-300 border-rose-800';
      case 'HIGH':
        return 'bg-amber-950/60 text-amber-300 border-amber-800';
      case 'MEDIUM':
        return 'bg-[#545454]/40 text-[#CFCFCF] border-[#545454]';
      default:
        return 'bg-[#1A1A1A] text-[#7D7D7D] border-[#545454]';
    }
  };

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-md bg-[#545454] text-[#CFCFCF] text-[11px] font-bold uppercase tracking-wider">
              Forensic Evidence Conclusions
            </span>
            <span className="text-xs text-[#7D7D7D] font-medium">
              Confirmed & Correlated Findings
            </span>
          </div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <FileCheck2 className="w-5 h-5 text-[#CFCFCF]" />
            <span>Confirmed & Correlated Case Findings</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Evidence-backed conclusions with supporting artifacts, timeline references, and confidence levels.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#252525] border border-[#545454] rounded px-3 py-1.5 text-xs">
            <FolderArchive className="w-3.5 h-3.5 text-[#7D7D7D]" />
            <span className="font-semibold text-[#7D7D7D]">Case:</span>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="bg-transparent font-bold text-[#CFCFCF] focus:outline-none"
            >
              {allCases.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#252525] text-[#CFCFCF]">
                  {c.case_number} - {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#CFCFCF] hover:bg-white text-[#252525] font-label text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4 text-[#252525]" />
            <span>Create Finding</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="flex items-center gap-3 p-4 bg-[#252525] border border-emerald-500/40 text-emerald-400 rounded-sm text-xs font-semibold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-[#252525] border border-[#545454] rounded p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#7D7D7D]" />
          <span className="font-bold text-[#CFCFCF]">Severity Filter:</span>
          {['All', 'CRITICAL', 'HIGH', 'MEDIUM'].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setFilterSeverity(sev)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all ${
                filterSeverity.toUpperCase() === sev.toUpperCase()
                  ? 'bg-[#545454] text-[#CFCFCF] border border-[#7D7D7D]'
                  : 'bg-[#1A1A1A] text-[#7D7D7D] hover:text-[#CFCFCF]'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#7D7D7D]" />
          <input
            type="text"
            placeholder="Search findings, artifacts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] placeholder-[#7D7D7D] focus:outline-none focus:border-[#7D7D7D]"
          />
        </div>
      </div>

      {/* Findings List */}
      <section className="flex flex-col gap-4">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-[#7D7D7D] bg-[#252525] border border-[#545454] rounded">
            Loading confirmed findings...
          </div>
        ) : filteredFindings.length === 0 ? (
          <div className="p-12 text-center bg-[#252525] border border-[#545454] rounded flex flex-col items-center gap-3">
            <FileCheck2 className="w-10 h-10 text-[#545454]" />
            <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">No Confirmed Findings Recorded</h3>
            <p className="text-xs text-[#7D7D7D] max-w-md">
              Correlate suspicious artifacts or create formal findings to document evidence-backed conclusions for final case reporting.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#545454] hover:bg-[#7D7D7D] text-[#CFCFCF] rounded text-xs font-bold border border-[#7D7D7D]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record First Case Finding</span>
            </button>
          </div>
        ) : (
          filteredFindings.map((f: ForensicFinding) => (
            <article
              key={f.id}
              className="bg-[#252525] border border-[#545454] rounded p-5 flex flex-col gap-4 hover:border-[#7D7D7D] transition-colors"
            >
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#545454] pb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-cyan-400 bg-[#1A1A1A] px-2 py-0.5 rounded border border-[#545454]">
                    FND-{f.id.slice(0, 6).toUpperCase()}
                  </span>
                  <h2 className="font-headline text-sm font-bold text-[#CFCFCF]">{f.title}</h2>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${getSeverityBadge(
                      f.severity
                    )}`}
                  >
                    {f.severity} SEVERITY
                  </span>
                  <EvidenceBadge classification={f.classification as any} />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1A1A1A] text-emerald-400 border border-emerald-900 uppercase">
                    INCLUDED IN REPORT
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(f.id)}
                    className="p-1 text-[#7D7D7D] hover:text-rose-400 rounded hover:bg-[#1A1A1A] ml-1"
                    title="Dismiss Finding"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>

              <p className="font-body text-xs text-[#CFCFCF] leading-relaxed">
                {f.reason || f.explanation || 'No detailed rationale recorded.'}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#1A1A1A] border border-[#545454] rounded p-3 text-xs">
                <div>
                  <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Supporting Evidence</span>
                  <span className="font-mono text-xs text-cyan-400 mt-0.5 block truncate">
                    {f.supporting_artifacts && f.supporting_artifacts.length > 0
                      ? f.supporting_artifacts.map((a) => a.evidence_id || a.event_id || 'ART').filter(Boolean).join(', ')
                      : 'Direct Observation'}
                  </span>
                </div>
                <div>
                  <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Related Timeline Event</span>
                  <span className="font-mono text-xs text-[#CFCFCF] mt-0.5 block truncate">
                    {f.supporting_artifacts?.find((a) => a.event_id)?.event_id || 'EVT-CORRELATED'}
                  </span>
                </div>
                <div>
                  <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Confidence</span>
                  <span className="font-mono text-xs text-emerald-400 font-bold mt-0.5 block">
                    {f.confidence != null ? Math.round(f.confidence * 100) : 96}%
                  </span>
                </div>
                <div>
                  <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Analyst</span>
                  <span className="font-body text-xs text-[#CFCFCF] mt-0.5 block">
                    Lead Forensic Examiner
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Create Finding Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#252525] border border-[#545454] rounded max-w-lg w-full p-6 shadow-2xl flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#545454] pb-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-cyan-400" />
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">Confirm Forensic Finding</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-[#7D7D7D] hover:text-[#CFCFCF] p-1 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="font-bold text-[#CFCFCF] block mb-1">Finding Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Suspicious Cloud Object Deletion"
                  className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#7D7D7D]"
                />
              </div>

              <div>
                <label className="font-bold text-[#CFCFCF] block mb-1">Evidentiary Summary</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe the observable facts and forensic corroboration..."
                  className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none focus:border-[#7D7D7D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#CFCFCF] block mb-1">Severity</label>
                  <select
                    value={newSeverity}
                    onChange={(e) => setNewSeverity(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#CFCFCF] block mb-1">Classification</label>
                  <select
                    value={newClassification}
                    onChange={(e) => setNewClassification(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#1A1A1A] border border-[#545454] rounded text-[#CFCFCF] focus:outline-none"
                  >
                    <option value="CORRELATED">CORRELATED</option>
                    <option value="OBSERVED">OBSERVED</option>
                    <option value="RECONSTRUCTED">RECONSTRUCTED</option>
                    <option value="SUSPICIOUS">SUSPICIOUS</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-[#CFCFCF]">Analyst Confidence</span>
                  <span className="font-mono text-emerald-400 font-bold">{newConfidence}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="100"
                  value={newConfidence}
                  onChange={(e) => setNewConfidence(parseInt(e.target.value))}
                  className="w-full accent-[#545454]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#545454]">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-3 py-1.5 rounded bg-[#1A1A1A] text-[#7D7D7D] hover:text-[#CFCFCF] border border-[#545454]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => createMutation.mutate()}
                disabled={!newTitle.trim() || createMutation.isPending}
                className="px-4 py-1.5 rounded bg-[#545454] hover:bg-[#7D7D7D] disabled:opacity-50 text-[#CFCFCF] font-bold border border-[#7D7D7D]"
              >
                {createMutation.isPending ? 'Confirming...' : 'Save Confirmed Finding'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
