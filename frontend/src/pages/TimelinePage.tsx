import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  History,
  Plus,
  Search,
  ArrowUpDown,
  RefreshCw,
  FileText,
  Terminal,
  Wifi,
  LogIn,
  Cloud,
  Layers,
  Trash2,
  X,
  GitCompare,
} from 'lucide-react';
import {
  fetchTimelineEvents,
  createTimelineEvent,
  rebuildCaseTimeline,
  deleteTimelineEvent,
  fetchEvidenceList,
} from '../api/client';
import {
  TimelineEvent,
  TimelineEventCreatePayload,
  EvidenceClassification,
} from '../types/forensics';
import { useCase } from '../context/CaseContext';

const EVENT_TYPE_FILTERS = [
  'All',
  'File Created',
  'File Modified',
  'File Accessed',
  'File Deleted',
  'Process Started',
  'Network Activity',
  'Login',
  'Cloud Activity',
  'Other',
];

const CLASSIFICATION_FILTERS: Array<'All' | EvidenceClassification> = [
  'All',
  'OBSERVED',
  'CORRELATED',
  'RECONSTRUCTED',
  'SUSPICIOUS',
  'UNKNOWN',
];

export const TimelinePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : 'ALL');
  const [selectedEventType, setSelectedEventType] = useState('All');
  const [selectedClassification, setSelectedClassification] = useState<'All' | EvidenceClassification>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');

  // Add Event Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [targetCaseId, setTargetCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [eventTimestamp, setEventTimestamp] = useState<string>(
    new Date().toISOString().slice(0, 16)
  );
  const [eventTimestampEnd, setEventTimestampEnd] = useState<string>('');
  const [eventSource, setEventSource] = useState<string>('Volatility 3 (windows.pslist)');
  const [eventType, setEventType] = useState<string>('Process Started');
  const [eventDescription, setEventDescription] = useState<string>('');
  const [eventConfidence] = useState<number>(0.9);
  const [eventClassification, setEventClassification] = useState<EvidenceClassification>('CORRELATED');
  const [linkedEvidenceId, setLinkedEvidenceId] = useState<string>('');

  const { data: timelineEvents = [], isLoading } = useQuery({
    queryKey: ['timeline', selectedCaseId, selectedEventType, selectedClassification, searchTerm, sortOrder],
    queryFn: () =>
      fetchTimelineEvents({
        case_id: selectedCaseId,
        event_type: selectedEventType,
        classification: selectedClassification,
        search: searchTerm,
        order: sortOrder,
      }),
  });

  const { data: availableEvidence = [] } = useQuery({
    queryKey: ['evidence', targetCaseId],
    queryFn: () => fetchEvidenceList(targetCaseId || undefined),
    enabled: isAddModalOpen,
  });

  const createEventMutation = useMutation({
    mutationFn: (payload: TimelineEventCreatePayload) => createTimelineEvent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
      setIsAddModalOpen(false);
      setEventDescription('');
      setEventTimestampEnd('');
    },
    onError: (err: any) => {
      alert(err.message || 'Error creating timeline event');
    },
  });

  const rebuildMutation = useMutation({
    mutationFn: (cid: string) => rebuildCaseTimeline(cid),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      alert(data.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTimelineEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDescription.trim()) return;
    const cid = targetCaseId || (activeCase ? activeCase.id : allCases[0]?.id);
    if (!cid) {
      alert('Please select or create an investigation case first');
      return;
    }

    createEventMutation.mutate({
      case_id: cid,
      evidence_id: linkedEvidenceId || undefined,
      timestamp: new Date(eventTimestamp).toISOString(),
      timestamp_end: eventTimestampEnd ? new Date(eventTimestampEnd).toISOString() : undefined,
      timestamp_source: eventSource,
      event_type: eventType,
      artifact_category: 'Correlated Evidence',
      description: eventDescription.trim(),
      confidence: eventConfidence,
      classification: eventClassification,
    });
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'File Created':
      case 'File Modified':
      case 'File Accessed':
      case 'File Deleted':
        return <FileText className="w-3.5 h-3.5 text-cyan-accent" />;
      case 'Process Started':
        return <Terminal className="w-3.5 h-3.5 text-success-green" />;
      case 'Network Activity':
        return <Wifi className="w-3.5 h-3.5 text-critical-red" />;
      case 'Login':
        return <LogIn className="w-3.5 h-3.5 text-warning-amber" />;
      case 'Cloud Activity':
        return <Cloud className="w-3.5 h-3.5 text-cyan-accent" />;
      default:
        return <History className="w-3.5 h-3.5 text-light-gray" />;
    }
  };

  const getClassificationBadge = (classification: EvidenceClassification) => {
    switch (classification) {
      case 'OBSERVED':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-secondary-container text-on-secondary-container border border-cyan-accent font-label text-label-sm uppercase font-semibold">
            OBSERVED
          </span>
        );
      case 'CORRELATED':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-primary-container text-on-primary-container border border-secondary-blue font-label text-label-sm uppercase font-semibold">
            CORRELATED
          </span>
        );
      case 'RECONSTRUCTED':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber font-label text-label-sm uppercase font-semibold">
            RECONSTRUCTED
          </span>
        );
      case 'SUSPICIOUS':
        return (
          <span className="px-2 py-0.5 rounded-sm bg-error-container text-on-error-container border border-critical-red font-label text-label-sm uppercase font-semibold">
            SUSPICIOUS
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-sm bg-dark-slate text-light-gray border border-outline font-label text-label-sm uppercase font-semibold">
            {classification}
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Banner (Official Design Reference) */}
      <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-forensic-white font-bold">
            Forensic Timeline &amp; Event Reconstruction
          </h1>
          <p className="font-body text-body-sm text-muted-gray mt-0.5">
            Chronological correlation across workstation and cloud sources.{' '}
            <span className="text-warning-amber font-semibold">RECONSTRUCTED</span> events are mathematically inferred and never presented as raw unverified evidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 bg-dark-slate p-0.5 rounded-sm border border-outline text-xs">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1 rounded-sm font-label text-label-sm font-semibold transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted-gray hover:text-forensic-white'
              }`}
            >
              Timeline View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-sm font-label text-label-sm font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted-gray hover:text-forensic-white'
              }`}
            >
              Table View
            </button>
          </div>

          <Link
            to="/correlation"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-slate hover:bg-slate-elevated text-cyan-accent border border-outline font-label text-label-sm font-semibold transition-colors"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Correlate</span>
          </Link>

          {activeCase && (
            <button
              onClick={() => rebuildMutation.mutate(activeCase.id)}
              disabled={rebuildMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-slate hover:bg-slate-elevated text-light-gray border border-outline font-label text-label-sm font-semibold transition-colors disabled:opacity-50"
              title="Extract all evidence MACB timestamps into timeline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rebuildMutation.isPending ? 'animate-spin text-cyan-accent' : ''}`} />
              <span>Sync MACB</span>
            </button>
          )}

          <button
            onClick={() => {
              if (activeCase) setTargetCaseId(activeCase.id);
              else if (allCases.length > 0) setTargetCaseId(allCases[0].id);
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container rounded-sm font-label text-label-sm font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Event</span>
          </button>
        </div>
      </section>

      {/* Filter and Control Bar (Official Design Reference) */}
      <section className="bg-midnight-navy border border-outline rounded p-4 flex flex-col gap-3">
        {/* Classification Quick Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <span className="font-label text-label-sm text-muted-gray uppercase mr-1">
            Classification:
          </span>
          {CLASSIFICATION_FILTERS.map((cls) => (
            <button
              key={cls}
              onClick={() => setSelectedClassification(cls)}
              className={`px-2.5 py-1 rounded-sm font-label text-label-sm font-semibold transition-colors shrink-0 ${
                selectedClassification === cls
                  ? 'bg-dark-slate text-cyan-accent border border-outline'
                  : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/50'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>

        {/* Event Type Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs border-t border-outline pt-2">
          <span className="font-label text-label-sm text-muted-gray uppercase mr-1">
            Event Type:
          </span>
          {EVENT_TYPE_FILTERS.map((type) => (
            <button
              key={type}
              onClick={() => setSelectedEventType(type)}
              className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors shrink-0 ${
                selectedEventType === type
                  ? 'bg-dark-slate text-forensic-white border border-outline font-semibold'
                  : 'text-muted-gray hover:text-forensic-white hover:bg-dark-slate/40'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Search, Case Selector & Chronological Sort Toggle */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-outline">
          <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search event descriptions..."
                className="w-full pl-9 pr-3 py-1.5 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
              />
            </div>

            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="px-3 py-1.5 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
            >
              <option value="ALL">All Investigation Cases</option>
              {allCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.case_number}: {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-dark-slate hover:bg-slate-elevated text-light-gray border border-outline rounded-sm text-xs font-semibold transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortOrder === 'asc' ? 'Oldest First' : 'Newest First'}</span>
            </button>
            <span className="font-mono text-mono-sm text-muted-gray">
              <strong className="text-forensic-white">{timelineEvents.length}</strong> indexed events
            </span>
          </div>
        </div>
      </section>

      {/* Main Interactive Timeline Stream */}
      <section className="bg-midnight-navy border border-outline rounded p-5 flex flex-col gap-3">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-muted-gray font-mono">
            Loading chronological timeline events and MACB indices...
          </div>
        ) : timelineEvents.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <History className="w-10 h-10 text-muted-gray" />
            <p className="font-title text-title-md text-forensic-white">No Timeline Events Found</p>
            <p className="font-body text-body-sm text-muted-gray max-w-md">
              Upload evidence files or click &ldquo;Sync MACB&rdquo; to populate filesystem and cloud timeline events.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-on-primary text-xs font-semibold rounded-sm hover:bg-primary-container"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Correlated Event</span>
            </button>
          </div>
        ) : viewMode === 'timeline' ? (
          /* Stream Cards (Matching Reference HTML) */
          <div className="flex flex-col gap-3">
            {timelineEvents.map((ev: TimelineEvent) => {
              const eventDate = new Date(ev.timestamp);
              const isReconstructed = ev.classification === 'RECONSTRUCTED';
              const isSuspicious = ev.classification === 'SUSPICIOUS';

              return (
                <div
                  key={ev.id}
                  className={`grid grid-cols-1 md:grid-cols-12 gap-4 rounded-sm p-4 items-start transition-colors ${
                    isReconstructed
                      ? 'bg-midnight-navy border border-dashed border-warning-amber'
                      : isSuspicious
                      ? 'bg-midnight-navy border border-critical-red'
                      : 'bg-dark-slate border border-outline hover:border-outline-strong'
                  }`}
                >
                  {/* Col 2: Timestamp */}
                  <div className="md:col-span-2 flex flex-col">
                    <span className="font-mono text-mono-md text-forensic-white tabular-nums font-semibold">
                      {isReconstructed ? '~' : ''}{eventDate.toTimeString().slice(0, 8)} UTC
                    </span>
                    <span className="font-mono text-mono-sm text-muted-gray">
                      {eventDate.toLocaleDateString()}
                    </span>
                  </div>

                  {/* Col 7: Details */}
                  <div className="md:col-span-7 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {getClassificationBadge(ev.classification)}
                      <span className="font-mono text-mono-sm text-cyan-accent font-semibold">
                        EVT-{ev.id.slice(0, 4).toUpperCase()}
                      </span>
                      <span className="flex items-center gap-1 font-label text-label-sm text-muted-gray uppercase">
                        {getEventIcon(ev.event_type)}
                        <span>{ev.event_type}</span>
                      </span>
                    </div>

                    <p className="font-body text-body-md text-forensic-white font-medium leading-relaxed">
                      {ev.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-light-gray pt-0.5">
                      {ev.source_evidence_filename && (
                        <Link
                          to={`/evidence/${ev.evidence_id}`}
                          className="font-mono text-cyan-accent hover:underline flex items-center gap-1"
                        >
                          <Layers className="w-3 h-3" />
                          <span>{ev.source_evidence_filename}</span>
                        </Link>
                      )}
                      {ev.timestamp_end && (
                        <span className="text-warning-amber font-mono text-[11px]">
                          Interval: {new Date(ev.timestamp).toLocaleTimeString()} – {new Date(ev.timestamp_end).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Col 3: Confidence & Provenance */}
                  <div className="md:col-span-3 flex flex-col md:items-end justify-between h-full gap-2 text-xs">
                    <div className="flex flex-col md:items-end">
                      <span className="font-mono text-mono-sm text-success-green tabular-nums font-semibold">
                        Confidence: {(ev.confidence * 100).toFixed(0)}%
                      </span>
                      <span className="font-body text-label-md text-muted-gray text-right">
                        {ev.timestamp_source}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        if (window.confirm('Delete this timeline event?')) {
                          deleteMutation.mutate(ev.id);
                        }
                      }}
                      className="text-muted-gray hover:text-critical-red p-1 rounded-sm"
                      title="Remove Event"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table View */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-dark-slate border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Timestamp</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Event ID</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Classification</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Event Type</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Description</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase">Source</th>
                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-muted-gray uppercase text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline text-xs">
                {timelineEvents.map((ev: TimelineEvent) => (
                  <tr key={ev.id} className="hover:bg-slate-elevated transition-colors">
                    <td className="px-4 py-3 font-mono text-mono-sm text-forensic-white whitespace-nowrap">
                      {new Date(ev.timestamp).toUTCString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-cyan-accent font-semibold">
                      EVT-{ev.id.slice(0, 4).toUpperCase()}
                    </td>
                    <td className="px-4 py-3">{getClassificationBadge(ev.classification)}</td>
                    <td className="px-4 py-3 font-body text-light-gray">{ev.event_type}</td>
                    <td className="px-4 py-3 font-body text-forensic-white max-w-md truncate">{ev.description}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-muted-gray">{ev.timestamp_source}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-success-green text-right">
                      {(ev.confidence * 100).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Correlated Event Modal (Dark Theme) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-midnight-navy border border-outline rounded max-w-xl w-full p-6 text-forensic-white relative shadow-2xl animate-in fade-in duration-150">
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 text-muted-gray hover:text-forensic-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-headline text-title-md text-forensic-white mb-1">
              Add Correlated Forensic Timeline Event
            </h3>
            <p className="font-body text-body-sm text-muted-gray mb-4">
              Bind verified host artifacts or inferred cloud intervals into the case master ledger.
            </p>

            <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Investigation Docket *
                </label>
                <select
                  value={targetCaseId}
                  onChange={(e) => setTargetCaseId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                >
                  {allCases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_number}: {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Event Start (UTC) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventTimestamp}
                    onChange={(e) => setEventTimestamp(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Event End (Optional Window)
                  </label>
                  <input
                    type="datetime-local"
                    value={eventTimestampEnd}
                    onChange={(e) => setEventTimestampEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Event Classification *
                  </label>
                  <select
                    value={eventClassification}
                    onChange={(e) => setEventClassification(e.target.value as EvidenceClassification)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  >
                    <option value="OBSERVED">OBSERVED (Raw Host Verification)</option>
                    <option value="CORRELATED">CORRELATED (Multi-Source Matched)</option>
                    <option value="RECONSTRUCTED">RECONSTRUCTED (Inferred Probable Event)</option>
                    <option value="SUSPICIOUS">SUSPICIOUS (Hostile Indicator)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Event Category *
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  >
                    <option value="Process Started">Process Started</option>
                    <option value="File Created">File Created</option>
                    <option value="File Modified">File Modified</option>
                    <option value="File Accessed">File Accessed</option>
                    <option value="File Deleted">File Deleted</option>
                    <option value="Network Activity">Network Activity</option>
                    <option value="Login">Login Event</option>
                    <option value="Cloud Activity">Cloud Activity</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                  Event Description *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. S3 object deletion command executed on s3://corp-audit-archive"
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Source Provenance
                  </label>
                  <input
                    type="text"
                    value={eventSource}
                    onChange={(e) => setEventSource(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-gray uppercase mb-1">
                    Linked Evidence Artifact
                  </label>
                  <select
                    value={linkedEvidenceId}
                    onChange={(e) => setLinkedEvidenceId(e.target.value)}
                    className="w-full px-3 py-2 bg-dark-slate border border-outline-strong rounded-sm text-xs text-forensic-white focus:border-cyan-accent focus:outline-none"
                  >
                    <option value="">No Direct File Binding</option>
                    {availableEvidence.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.evidence_number || 'EVD'}: {e.filename}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-dark-slate border border-outline text-light-gray rounded-sm text-xs font-semibold hover:text-forensic-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createEventMutation.isPending}
                  className="px-5 py-2 bg-primary text-on-primary rounded-sm text-xs font-semibold hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50"
                >
                  {createEventMutation.isPending ? 'Indexing...' : 'Index Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
