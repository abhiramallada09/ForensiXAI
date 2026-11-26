import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Folder,
  Calendar,
  User,
  ArrowRight,
  X,
  Download,
  Archive,
  Trash2,
  Edit3,
} from 'lucide-react';
import {
  fetchCases,
  createCase,
  updateCase,
  archiveCase,
  deleteCase,
  exportCaseDossier,
} from '../api/client';
import { Case, CaseStatus, CaseCreatePayload } from '../types/forensics';
import { useCase } from '../context/CaseContext';

const STATUS_FILTERS = [
  'All',
  'New',
  'Evidence Collected',
  'Analyzing',
  'Analysis Complete',
  'Review Required',
  'Archived',
];

export const CasesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { setActiveCaseId, activeCaseId } = useCase();

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('All');

  // Create Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newCaseNumber, setNewCaseNumber] = useState('');
  const [newCaseName, setNewCaseName] = useState('');
  const [newCaseDesc, setNewCaseDesc] = useState('');
  const [newCaseInvestigator, setNewCaseInvestigator] = useState('A. Abhiram');

  // Edit / Rename Modal state
  const [editingCase, setEditingCase] = useState<Case | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editInvestigator, setEditInvestigator] = useState('');

  const { data: cases = [], isLoading } = useQuery({
    queryKey: ['cases', activeTab, searchTerm],
    queryFn: () => fetchCases(activeTab === 'All' ? undefined : activeTab, searchTerm || undefined),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CaseCreatePayload) => createCase(payload),
    onSuccess: (newCase) => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsCreateModalOpen(false);
      setNewCaseNumber('');
      setNewCaseName('');
      setNewCaseDesc('');
      setActiveCaseId(newCase.id);
      navigate(`/cases/${newCase.id}`);
    },
    onError: (err: any) => {
      alert(err.message || 'Failed to create case');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Case> }) =>
      updateCase(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setEditingCase(null);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveCase(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCase(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
  });

  const handleCreateCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaseName.trim()) return;
    const generatedCaseNumber =
      newCaseNumber.trim() || `CASE-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    createMutation.mutate({
      case_number: generatedCaseNumber,
      name: newCaseName.trim(),
      description: newCaseDesc.trim() || undefined,
      investigator: newCaseInvestigator.trim() || 'A. Abhiram',
    });
  };

  const handleOpenEditModal = (c: Case) => {
    setEditingCase(c);
    setEditName(c.name);
    setEditDesc(c.description || '');
    setEditInvestigator(c.investigator);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCase || !editName.trim()) return;
    updateMutation.mutate({
      id: editingCase.id,
      payload: {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        investigator: editInvestigator.trim() || 'A. Abhiram',
      },
    });
  };

  const handleExportDossier = async (c: Case) => {
    try {
      const data = await exportCaseDossier(c.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ForensiX_Case_${c.case_number}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export case JSON dossier.');
    }
  };

  const handleDeleteCase = (c: Case) => {
    if (
      window.confirm(
        `Are you sure you want to delete investigation "${c.name}" (${c.case_number})? Original forensic raw evidence files will remain preserved.`
      )
    ) {
      deleteMutation.mutate(c.id);
    }
  };

  const handleOpenCase = (c: Case) => {
    setActiveCaseId(c.id);
    navigate(`/cases/${c.id}`);
  };

  const getStatusBadge = (status: CaseStatus) => {
    const map: Record<CaseStatus, string> = {
      New: 'bg-secondary-container text-on-secondary-container border-cyan-accent',
      'Evidence Collected': 'bg-dark-slate text-forensic-white border-outline-strong',
      Analyzing: 'bg-warning-container text-on-warning-container border-warning-amber',
      'Analysis Complete': 'bg-success-container text-on-success-container border-success-green',
      'Review Required': 'bg-error-container text-on-error-container border-critical-red',
      Archived: 'bg-dark-slate text-muted-gray border-outline',
    };
    return (
      <span
        className={`px-2 py-0.5 rounded-sm text-xs font-semibold uppercase border font-label text-label-sm ${
          map[status] || map.New
        }`}
      >
        {status}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Banner & Primary Actions (Official Design) */}
      <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-forensic-white font-bold">
            Investigation Case Repository
          </h1>
          <p className="font-body text-body-sm text-light-gray mt-1">
            Create, track, review, and archive digital forensic dockets with cryptographic audit provenance.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => navigate('/cases/new')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container rounded-sm text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Investigation Case</span>
          </button>
        </div>
      </section>

      {/* Filter Tabs and Search Bar */}
      <div className="bg-midnight-navy border border-outline rounded p-4 flex flex-col gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
          {STATUS_FILTERS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-sm font-label text-label-sm font-semibold transition-colors shrink-0 ${
                activeTab === tab
                  ? 'bg-dark-slate text-cyan-accent border border-outline'
                  : 'text-light-gray hover:text-forensic-white hover:bg-dark-slate/50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Search Input & Counter */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-outline">
          <div className="relative w-full max-w-sm">
            <Search className="w-3.5 h-3.5 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by case title, case number, or investigator..."
              className="w-full pl-9 pr-4 py-1.5 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
            />
          </div>
          <div className="font-mono text-mono-sm text-muted-gray">
            Found <strong className="text-forensic-white">{cases.length}</strong> active investigation dockets
          </div>
        </div>
      </div>

      {/* Cases Table */}
      <section className="bg-midnight-navy border border-outline rounded overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-muted-gray font-mono">
            Loading investigation dockets and custody chains...
          </div>
        ) : cases.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <Folder className="w-10 h-10 text-muted-gray" />
            <p className="font-title text-title-md text-forensic-white">No Investigation Cases Found</p>
            <p className="font-body text-body-sm text-muted-gray max-w-md">
              {searchTerm || activeTab !== 'All'
                ? 'Try clearing the search filter or switching to &ldquo;All&rdquo; tab.'
                : 'Create a new investigation case to begin collecting evidence and analyzing volatile memory artifacts.'}
            </p>
            <button
              onClick={() => navigate('/cases/new')}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-on-primary text-xs font-semibold rounded-sm hover:bg-primary-container"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Case</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-dark-slate border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Case Identifier</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Investigation Title</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Lead Investigator</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Status</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Created Date</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline text-xs">
                {cases.map((c: Case) => {
                  const isActive = c.id === activeCaseId;
                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-elevated transition-colors ${
                        isActive ? 'bg-dark-slate/40' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono text-mono-sm text-cyan-accent font-semibold">
                        <div className="flex items-center gap-2">
                          <span>{c.case_number}</span>
                          {isActive && (
                            <span className="text-[10px] bg-primary text-on-primary font-mono px-1.5 py-0.5 rounded-sm font-bold uppercase">
                              Active
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className="font-title text-title-sm text-forensic-white hover:text-cyan-accent cursor-pointer"
                          onClick={() => handleOpenCase(c)}
                        >
                          {c.name}
                        </div>
                        {c.description && (
                          <div className="font-body text-body-sm text-muted-gray truncate max-w-sm mt-0.5">
                            {c.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-light-gray font-medium">
                          <User className="w-3.5 h-3.5 text-muted-gray" />
                          <span>{c.investigator}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(c.status)}</td>
                      <td className="px-4 py-3 text-muted-gray font-mono text-mono-sm">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-muted-gray" />
                          <span>{new Date(c.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenCase(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-dark-slate hover:bg-slate-elevated text-cyan-accent border border-outline rounded-sm font-label text-label-sm font-semibold transition-colors"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleExportDossier(c)}
                            className="p-1 text-light-gray hover:text-forensic-white hover:bg-dark-slate rounded-sm"
                            title="Export Dossier"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(c)}
                            className="p-1 text-light-gray hover:text-forensic-white hover:bg-dark-slate rounded-sm"
                            title="Edit Case"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => archiveMutation.mutate(c.id)}
                            className="p-1 text-warning-amber hover:bg-dark-slate rounded-sm"
                            title="Archive"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCase(c)}
                            className="p-1 text-critical-red hover:bg-dark-slate rounded-sm"
                            title="Delete"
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
          </div>
        )}
      </section>

      {/* Create Case Modal (Dark Theme) */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-midnight-navy border border-outline rounded max-w-lg w-full p-6 text-forensic-white relative shadow-2xl animate-in fade-in duration-150">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-4 right-4 text-muted-gray hover:text-forensic-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-headline text-title-md text-forensic-white mb-1">
              Initiate New Investigation Docket
            </h3>
            <p className="font-body text-body-sm text-muted-gray mb-4">
              Enter formal case parameters conforming to ISO/IEC 27037 standards.
            </p>

            <form onSubmit={handleCreateCase} className="flex flex-col gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Case Identifier (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. CASE-2026-0012"
                  value={newCaseNumber}
                  onChange={(e) => setNewCaseNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-mono text-mono-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Investigation Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Suspicious Cloud Account Activity"
                  value={newCaseName}
                  onChange={(e) => setNewCaseName(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Incident Briefing / Scope
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe initial detection indicators, affected hosts, cloud accounts..."
                  value={newCaseDesc}
                  onChange={(e) => setNewCaseDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Lead Forensic Examiner
                </label>
                <input
                  type="text"
                  value={newCaseInvestigator}
                  onChange={(e) => setNewCaseInvestigator(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-forensic-white font-body text-body-sm focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-dark-slate border border-outline text-light-gray rounded-sm text-xs font-semibold hover:text-forensic-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2 bg-primary text-on-primary rounded-sm text-xs font-semibold hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Initiating...' : 'Create Docket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Case Modal */}
      {editingCase && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-midnight-navy border border-outline rounded max-w-lg w-full p-6 text-forensic-white relative shadow-2xl animate-in fade-in duration-150">
            <button
              onClick={() => setEditingCase(null)}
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
                  onClick={() => setEditingCase(null)}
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
    </div>
  );
};
