import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Layers,
  Upload,
  ShieldCheck,
  Database,
  HardDrive,
  Search,
  CheckCircle2,
  Trash2,
  ArrowRight,
  FileText,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import {
  fetchEvidenceList,
  verifyEvidenceIntegrity,
  deleteEvidenceItem,
} from '../api/client';
import { EvidenceItem } from '../types/forensics';
import { EvidenceBadge } from '../components/common/EvidenceBadge';
import { useCase } from '../context/CaseContext';
import { EvidenceImportModal } from '../components/evidence/EvidenceImportModal';

const CATEGORY_TABS = [
  'All',
  'Disk and Storage',
  'Forensic Image',
  'Memory Image',
  'System Log',
  'Cloud Log',
  'Network Evidence',
  'File',
  'Other',
];

export const EvidencePage: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { allCases } = useCase();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [filterCaseId, setFilterCaseId] = useState<string>('ALL');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);

  // Inline verification notification
  const [verifyStatus, setVerifyStatus] = useState<{ id: string; status: 'MATCH' | 'TAMPERED' } | null>(null);

  const { data: evidenceItems = [], isLoading } = useQuery({
    queryKey: ['evidence', filterCaseId, selectedCategory, searchTerm],
    queryFn: () =>
      fetchEvidenceList(
        filterCaseId === 'ALL' ? undefined : filterCaseId,
        selectedCategory === 'All' ? undefined : selectedCategory,
        searchTerm
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvidenceItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evidence'] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      queryClient.invalidateQueries({ queryKey: ['systemStatus'] });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: (id: string) => verifyEvidenceIntegrity(id),
    onSuccess: (data) => {
      setVerifyStatus({ id: data.evidence_id, status: data.status });
      setTimeout(() => setVerifyStatus(null), 4000);
    },
  });

  const handleCopyHash = (hash: string, id: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHashId(id);
    setTimeout(() => setCopiedHashId(null), 2000);
  };

  const handleDeleteItem = (e: EvidenceItem) => {
    if (
      window.confirm(
        `Remove "${e.filename}" (${e.evidence_number}) from active case register? Original file in data/uploads/ is maintained for chain of custody.`
      )
    ) {
      deleteMutation.mutate(e.id);
    }
  };

  return (
    <div className="flex flex-col gap-6 font-body text-forensic-white">
      {/* Top Banner & Upload Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-forensic-white tracking-tight">
            Evidence Vault & Integrity Management
          </h1>
          <p className="font-body text-body-sm text-muted-gray mt-0.5">
            Read-only storage with automatic SHA-256 calculation, MACB filesystem timestamps, and strict{' '}
            <span className="text-cyan-accent font-mono font-semibold">OBSERVED</span> evidence classification.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsImportModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container rounded-sm font-label text-label-md font-semibold transition-colors"
        >
          <Upload className="w-4 h-4" />
          <span>Ingest Evidence</span>
        </button>
      </div>

      {/* Storage Architecture Overview Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-dark-slate border border-outline text-cyan-accent flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-label uppercase text-muted-gray">Original Evidence Storage</p>
            <p className="text-xs font-mono font-medium text-forensic-white">./data/uploads/ (Read-Only)</p>
          </div>
        </div>

        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-dark-slate border border-outline text-success-green flex items-center justify-center shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-label uppercase text-muted-gray">Analysis Workspaces</p>
            <p className="text-xs font-mono font-medium text-forensic-white">./data/working/ (Isolated)</p>
          </div>
        </div>

        <div className="bg-midnight-navy border border-outline rounded p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-dark-slate border border-outline text-cyan-accent flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-label uppercase text-muted-gray">Cryptographic Standard</p>
            <p className="text-xs font-mono font-medium text-forensic-white">SHA-256 + HMAC FRE 902</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-midnight-navy border border-outline rounded p-3.5 flex flex-col gap-3">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-label">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-sm font-medium transition-colors shrink-0 ${
                selectedCategory === cat
                  ? 'bg-dark-slate text-cyan-accent border border-outline font-semibold'
                  : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search, Case Filter & Item Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-outline text-xs">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            {/* Search Input */}
            <div className="relative flex items-center flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-muted-gray absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by filename, relative path, or SHA-256..."
                className="w-full pl-9 pr-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
              />
            </div>

            {/* Case Filter Selector */}
            <select
              value={filterCaseId}
              onChange={(e) => setFilterCaseId(e.target.value)}
              className="px-3 py-1.5 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none shrink-0"
            >
              <option value="ALL">All Investigation Cases</option>
              {allCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.case_number}: {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="font-mono text-muted-gray text-[11px]">
            Registered Artifacts: <strong className="text-forensic-white">{evidenceItems.length}</strong>
          </div>
        </div>
      </div>

      {/* Evidence Table */}
      <section className="bg-midnight-navy border border-outline rounded overflow-x-auto">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-muted-gray">
            Loading evidence vault...
          </div>
        ) : evidenceItems.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-2">
            <Layers className="w-8 h-8 text-muted-gray mb-1" />
            <p className="font-headline text-title-sm text-forensic-white">No Forensic Evidence Registered</p>
            <p className="text-xs text-muted-gray max-w-md">
              Ingest forensic disk images, Volatility memory dumps, logs, or directory trees to compute cryptographic hashes and begin analysis.
            </p>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary hover:bg-primary-container rounded-sm font-label text-label-md font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Ingest First Evidence Item</span>
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-dark-slate border-b border-outline">
              <tr>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Evidence ID & Filename</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Case</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Artifact Category</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">File Size</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Cryptographic SHA-256</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Classification</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase">Acquisition UTC</th>
                <th className="py-2.5 px-4 font-label text-label-sm text-muted-gray uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {evidenceItems.map((e: EvidenceItem) => {
                const isVerified = verifyStatus?.id === e.id;
                const isMatch = verifyStatus?.status === 'MATCH';
                const relativePath = e.metadata_json?.relative_path;

                return (
                  <tr key={e.id} className="hover:bg-slate-elevated transition-colors group">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-cyan-accent shrink-0" />
                        <div>
                          <div
                            onClick={() => navigate(`/evidence/${e.id}`)}
                            className="font-semibold text-forensic-white hover:text-cyan-accent cursor-pointer truncate max-w-xs"
                            title={e.filename}
                          >
                            {e.filename}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-[10px] text-cyan-accent font-medium">
                              {e.evidence_number}
                            </span>
                            {relativePath && (
                              <span className="font-mono text-[10px] text-muted-gray truncate max-w-[180px]" title={relativePath}>
                                · {relativePath}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                      {e.case_number ? (
                        <Link to={`/cases/${e.case_id}`} className="hover:underline text-cyan-accent">
                          {e.case_number}
                        </Link>
                      ) : (
                        <span className="text-muted-gray">Unassigned</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-light-gray whitespace-nowrap">
                      {e.file_type}
                    </td>

                    <td className="py-3 px-4 font-mono text-muted-gray whitespace-nowrap">
                      {e.readable_size || `${e.file_size_bytes} B`}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-muted-gray whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{e.sha256.slice(0, 12)}...{e.sha256.slice(-6)}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyHash(e.sha256, e.id)}
                          className="opacity-0 group-hover:opacity-100 text-muted-gray hover:text-cyan-accent transition-opacity p-0.5"
                          title="Copy full SHA-256"
                        >
                          {copiedHashId === e.id ? (
                            <Check className="w-3 h-3 text-success-green" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <EvidenceBadge classification={e.classification} />
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-muted-gray whitespace-nowrap">
                      {new Date(e.created_at).toISOString().split('T')[0]}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {isVerified ? (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-sm ${
                            isMatch
                              ? 'bg-success-container text-on-success-container border border-success-green'
                              : 'bg-error-container text-on-error-container border border-critical-red'
                          }`}>
                            <CheckCircle2 className="w-3 h-3" />
                            {isMatch ? 'SHA MATCH' : 'TAMPERED'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => verifyMutation.mutate(e.id)}
                            disabled={verifyMutation.isPending}
                            title="Verify On-Disk Cryptographic SHA-256"
                            className="p-1 rounded-sm text-muted-gray hover:text-success-green hover:bg-dark-slate transition-colors"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => navigate(`/evidence/${e.id}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-dark-slate text-forensic-white hover:bg-slate-elevated border border-outline rounded-sm font-label text-label-md"
                        >
                          <span>Inspect</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteItem(e)}
                          className="p-1 text-muted-gray hover:text-critical-red rounded-sm transition-colors"
                          title="Remove from case register"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* Advanced Ingestion Modal */}
      <EvidenceImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  );
};
