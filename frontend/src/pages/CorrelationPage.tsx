import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  GitCompare,
  Play,
  Clock,
  Layers,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  FolderArchive,
  RefreshCw,
  Sparkles,
  Trash2,
  Sliders,
} from 'lucide-react';
import {
  fetchCaseCorrelations,
  runEvidenceCorrelation,
  fetchCaseFindings,
  deleteFinding,
} from '../api/client';
import { EvidenceBadge } from '../components/common/EvidenceBadge';
import { useCase } from '../context/CaseContext';

const TIME_WINDOWS = [
  { label: '15 sec', value: 15 },
  { label: '30 sec', value: 30 },
  { label: '60 sec', value: 60 },
  { label: '2 min', value: 120 },
  { label: '5 min', value: 300 },
];

export const CorrelationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [timeWindow, setTimeWindow] = useState<number>(60);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Sync selectedCaseId if activeCase changes
  React.useEffect(() => {
    if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [activeCase, selectedCaseId]);

  // Query Correlation Report
  const {
    data: correlationReport,
    isLoading: isCorrLoading,
    refetch: refetchCorrelations,
  } = useQuery({
    queryKey: ['correlations', selectedCaseId, timeWindow],
    queryFn: () => fetchCaseCorrelations(selectedCaseId, timeWindow),
    enabled: !!selectedCaseId,
  });

  // Query Key Findings
  const {
    data: findings = [],
    isLoading: isFindingsLoading,
    refetch: refetchFindings,
  } = useQuery({
    queryKey: ['findings', selectedCaseId],
    queryFn: () => fetchCaseFindings(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  // Run Correlation Mutation
  const runMutation = useMutation({
    mutationFn: () => runEvidenceCorrelation(selectedCaseId, { time_window_seconds: timeWindow }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['correlations', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['findings', selectedCaseId] });
      setActionSuccess(
        `Correlation synthesized: ${data.total_clusters} cluster(s) and ${data.findings_generated_count ?? 0} finding(s) discovered.`
      );
      setTimeout(() => setActionSuccess(null), 5000);
    },
  });

  // Delete Finding Mutation
  const deleteFindingMutation = useMutation({
    mutationFn: (fid: string) => deleteFinding(fid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['findings', selectedCaseId] });
    },
  });

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <GitCompare className="w-5 h-5 text-[#CFCFCF]" />
            <span>Cross-Evidence Correlation & Causality Graph</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Synthesize multi-source artifacts, discover causal event clusters, and generate corroborating forensic findings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-[#252525] border border-[#545454] rounded-sm px-3 py-1.5 text-xs text-[#CFCFCF]">
            <FolderArchive className="w-3.5 h-3.5 text-[#CFCFCF]" />
            <span className="font-label text-[#7D7D7D] uppercase text-[10px]">Case:</span>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="bg-transparent font-mono text-xs text-[#CFCFCF] focus:outline-none cursor-pointer"
            >
              {allCases.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#252525] text-[#CFCFCF]">
                  {c.case_number} - {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => runMutation.mutate()}
            disabled={!selectedCaseId || runMutation.isPending}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#545454] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] text-[#CFCFCF] border border-[#7D7D7D] rounded-sm font-label text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {runMutation.isPending ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#CFCFCF]" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current text-[#CFCFCF]" />
            )}
            <span>{runMutation.isPending ? 'Correlating...' : 'Execute Correlation'}</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="bg-[#252525] border border-[#22C55E] rounded-sm p-3 text-xs font-semibold text-[#22C55E] flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Temporal Window Filter Bar */}
      <div className="bg-[#252525] rounded-sm p-4 border border-[#545454] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#CFCFCF]">
          <Sliders className="w-4 h-4 text-[#CFCFCF]" />
          <span>Sliding Temporal Proximity Window (Δt):</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {TIME_WINDOWS.map((w) => (
            <button
              key={w.value}
              onClick={() => setTimeWindow(w.value)}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition-all cursor-pointer ${
                timeWindow === w.value
                  ? 'bg-[#545454] text-[#CFCFCF] border border-[#7D7D7D]'
                  : 'bg-[#1A1A1A] text-[#7D7D7D] border border-[#545454] hover:bg-[#252525]'
              }`}
            >
              {w.label}
            </button>
          ))}

          <button
            onClick={() => {
              refetchCorrelations();
              refetchFindings();
            }}
            title="Refresh Analysis"
            className="p-1.5 text-[#7D7D7D] hover:text-[#CFCFCF] rounded-sm hover:bg-[#1A1A1A] ml-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Telemetry Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#252525] rounded-sm p-4 border border-[#545454]">
          <div className="flex items-center justify-between text-[#7D7D7D] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Events In Scope</span>
            <Layers className="w-4 h-4 text-[#CFCFCF]" />
          </div>
          <p className="text-2xl font-bold text-[#CFCFCF] tabular-nums">
            {correlationReport?.total_events_analyzed ?? 0}
          </p>
          <span className="text-[11px] text-[#7D7D7D] font-medium">Timeline events scanned</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-4 border border-[#545454]">
          <div className="flex items-center justify-between text-[#7D7D7D] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Clusters Found</span>
            <Clock className="w-4 h-4 text-[#CFCFCF]" />
          </div>
          <p className="text-2xl font-bold text-[#CFCFCF] tabular-nums">
            {correlationReport?.total_clusters ?? 0}
          </p>
          <span className="text-[11px] text-[#7D7D7D] font-medium">Within ±{timeWindow}s windows</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-4 border border-[#545454]">
          <div className="flex items-center justify-between text-[#7D7D7D] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Multi-Source Chains</span>
            <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="text-2xl font-bold text-[#22C55E] tabular-nums">
            {correlationReport?.multi_source_correlations_count ?? 0}
          </p>
          <span className="text-[11px] text-[#7D7D7D] font-medium">Corroborated across files</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-4 border border-[#545454]">
          <div className="flex items-center justify-between text-[#7D7D7D] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Forensic Findings</span>
            <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <p className="text-2xl font-bold text-[#F59E0B] tabular-nums">
            {findings?.length ?? 0}
          </p>
          <span className="text-[11px] text-[#7D7D7D] font-medium">Verified by provenance rule</span>
        </div>
      </div>

      {/* Main Grid: Clusters (Left) & Findings (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Temporal Clusters & Chains */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#CFCFCF] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#CFCFCF]" />
              <span>Temporal Proximity Clusters ({correlationReport?.clusters?.length ?? 0})</span>
            </h3>
            <span className="text-xs text-[#7D7D7D]">Sorted chronologically</span>
          </div>

          {isCorrLoading ? (
            <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] text-center text-[#7D7D7D]">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#CFCFCF]" />
              <p className="text-xs font-semibold">Correlating evidence timestamps...</p>
            </div>
          ) : !selectedCaseId ? (
            <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] text-center text-[#7D7D7D]">
              <FolderArchive className="w-8 h-8 mx-auto mb-2 text-[#545454]" />
              <p className="text-xs font-semibold">Select a case above to inspect correlated clusters.</p>
            </div>
          ) : correlationReport?.clusters?.length === 0 ? (
            <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] text-center text-[#7D7D7D] space-y-3">
              <AlertTriangle className="w-8 h-8 text-[#F59E0B] mx-auto" />
              <p className="text-xs font-bold text-[#CFCFCF]">
                No temporal clusters found within ±{timeWindow} seconds.
              </p>
              <p className="text-[11px] text-[#7D7D7D] max-w-sm mx-auto">
                Try selecting a wider window (e.g. 2 min or 5 min), or add more evidence files and timeline events to the case.
              </p>
              <Link
                to="/evidence"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] border border-[#7D7D7D] font-bold text-xs"
              >
                <span>Upload More Evidence</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {correlationReport?.clusters?.map((cluster) => (
                <div
                  key={cluster.cluster_id}
                  className="bg-[#252525] rounded-sm p-5 border border-[#545454] shadow-sm space-y-4"
                >
                  {/* Cluster Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#545454] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#CFCFCF] bg-[#1A1A1A] border border-[#545454] px-2 py-0.5 rounded-sm">
                          {cluster.cluster_id}
                        </span>
                        <EvidenceBadge classification={cluster.cluster_classification} />
                        <span className="text-xs font-bold text-[#7D7D7D]">
                          {cluster.duration_seconds != null ? cluster.duration_seconds.toFixed(1) : '0.0'}s span
                        </span>
                      </div>
                      <p className="text-xs text-[#CFCFCF] font-medium mt-1">
                        {cluster.summary}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-bold text-[#CFCFCF]">
                        {Math.round((cluster.confidence || 0) * 100)}% Confidence
                      </div>
                      <div className="w-20 bg-[#1A1A1A] h-1.5 rounded-sm overflow-hidden mt-1 border border-[#545454]">
                        <div
                          className="bg-[#CFCFCF] h-full"
                          style={{ width: `${(cluster.confidence || 0) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Evidence Sources chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#7D7D7D] mr-1">Sources:</span>
                    {(cluster.evidence_filenames || []).map((fname, fidx) => (
                      <span
                        key={fidx}
                        className="px-2 py-0.5 bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454] rounded-sm text-[11px] font-mono"
                      >
                        {fname}
                      </span>
                    ))}
                  </div>

                  {/* Event Sequence Chain */}
                  <div className="space-y-2 bg-[#1A1A1A] rounded-sm p-3 border border-[#545454]">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#7D7D7D]">
                      Sequential Causality Chain
                    </span>
                    <div className="space-y-2">
                      {(cluster.events || []).map((ev, stepIdx) => (
                        <div
                          key={ev.id}
                          className="flex items-start gap-3 text-xs bg-[#252525] p-2.5 rounded-sm border border-[#545454]"
                        >
                          <div className="w-5 h-5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                            {stepIdx + 1}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold text-[#CFCFCF]">
                                {ev.event_type}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] font-bold text-[#CFCFCF]">
                                  +{ev.time_delta_seconds != null ? ev.time_delta_seconds.toFixed(1) : '0.0'}s
                                </span>
                                <span className="text-[11px] text-[#7D7D7D]">
                                  {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                  }) : 'N/A'}
                                </span>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#7D7D7D] mt-0.5 truncate">
                              {ev.description}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-[10px] text-[#7D7D7D] font-mono">
                              <span>{ev.timestamp_source}</span>
                              {ev.evidence_filename && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#CFCFCF] font-medium">
                                    {ev.evidence_filename}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Key Forensic Findings */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#CFCFCF] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              <span>Key Forensic Findings ({findings?.length ?? 0})</span>
            </h3>
            <span className="text-xs text-[#7D7D7D]">Corroborated causality</span>
          </div>

          {isFindingsLoading ? (
            <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] text-center text-[#7D7D7D]">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#CFCFCF]" />
              <p className="text-xs font-semibold">Loading findings...</p>
            </div>
          ) : !findings || findings.length === 0 ? (
            <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] text-center text-[#7D7D7D] space-y-3">
              <ShieldAlert className="w-8 h-8 text-[#545454] mx-auto" />
              <p className="text-xs font-bold text-[#CFCFCF]">No findings registered yet.</p>
              <p className="text-[11px] text-[#7D7D7D]">
                Click "Execute Correlation" to automatically synthesize corroborated findings from multi-source clusters.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {findings.map((f) => (
                <div
                  key={f.id}
                  className="bg-[#252525] rounded-sm p-5 border border-[#545454] shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                            f.severity === 'High' || f.severity === 'Critical'
                              ? 'bg-[#1A1A1A] text-[#EF4444] border-[#EF4444]'
                              : f.severity === 'Medium'
                                ? 'bg-[#1A1A1A] text-[#F59E0B] border-[#F59E0B]'
                                : 'bg-[#1A1A1A] text-[#CFCFCF] border-[#545454]'
                          }`}
                        >
                          {f.severity} Severity
                        </span>
                        <EvidenceBadge classification={f.classification} />
                      </div>
                      <h4 className="text-xs font-bold text-[#CFCFCF] mt-1.5 leading-snug">
                        {f.title}
                      </h4>
                    </div>

                    <button
                      onClick={() => deleteFindingMutation.mutate(f.id)}
                      title="Discard finding"
                      className="text-[#7D7D7D] hover:text-[#EF4444] p-1 rounded-sm transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Confidence Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#7D7D7D] font-medium">Confidence Score</span>
                      <span className="font-mono font-bold text-[#CFCFCF]">
                        {Math.round((f.confidence || 0) * 100)}%
                      </span>
                    </div>
                    <div className="w-full bg-[#1A1A1A] h-1.5 rounded-sm overflow-hidden border border-[#545454]">
                      <div
                        className="bg-[#CFCFCF] h-full"
                        style={{ width: `${(f.confidence || 0) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Reason & Explanation */}
                  <div className="text-xs text-[#7D7D7D] space-y-1 bg-[#1A1A1A] p-2.5 rounded-sm border border-[#545454]">
                    <p className="font-medium text-[#CFCFCF]">{f.reason}</p>
                    {f.explanation && (
                      <p className="text-[11px] text-[#7D7D7D] italic mt-1">
                        {f.explanation}
                      </p>
                    )}
                  </div>

                  {/* Supporting Artifacts */}
                  {f.supporting_artifacts && f.supporting_artifacts.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#7D7D7D] block mb-1">
                        Supporting Evidence Artifacts ({f.supporting_artifacts.length}):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {f.supporting_artifacts.map((art: any, aidx: number) => (
                          <span
                            key={aidx}
                            className="px-2 py-0.5 bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454] rounded-sm text-[10px] font-mono"
                          >
                            {art.event_type || 'Event'} (Δt={art.delta_s ?? 0}s)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendation */}
                  {f.recommendation && (
                    <div className="p-2.5 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[11px] text-[#CFCFCF]">
                      <span className="font-bold text-[#F59E0B]">Recommendation: </span>
                      <span>{f.recommendation}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
