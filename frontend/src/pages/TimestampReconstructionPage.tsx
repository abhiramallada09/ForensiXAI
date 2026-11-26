import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  RefreshCw,
  Play,
  CheckCircle2,
  FolderArchive,
  Calendar,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Timer,
  Trash2,
  Sliders,
} from 'lucide-react';
import {
  fetchTimestampWindows,
  runTimestampReconstruction,
  deleteTimestampWindow,
} from '../api/client';
import { EvidenceBadge } from '../components/common/EvidenceBadge';
import { useCase } from '../context/CaseContext';
import { TimestampReconstructionItem } from '../types/forensics';

export const TimestampReconstructionPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [windowThreshold, setWindowThreshold] = useState<number>(120);
  const [filterConsistency, setFilterConsistency] = useState<string>('All');
  const [selectedWindow, setSelectedWindow] = useState<TimestampReconstructionItem | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  React.useEffect(() => {
    if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [activeCase, selectedCaseId]);

  // Query timestamp windows for selected case
  const {
    data: summaryData,
    isLoading,
  } = useQuery({
    queryKey: ['timestamp-windows', selectedCaseId],
    queryFn: () => fetchTimestampWindows(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  // Reconstruct mutation
  const reconstructMutation = useMutation({
    mutationFn: () => runTimestampReconstruction(selectedCaseId, windowThreshold),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['timestamp-windows', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['timeline', selectedCaseId] });
      setActionSuccess(
        `Reconstruction complete: Evaluated ${data.total_windows_evaluated ?? 0} timestamp window(s) across multi-source clocks.`
      );
      setTimeout(() => setActionSuccess(null), 5000);
    },
  });

  // Delete window mutation
  const deleteMutation = useMutation({
    mutationFn: (winId: string) => deleteTimestampWindow(selectedCaseId, winId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timestamp-windows', selectedCaseId] });
      setSelectedWindow(null);
    },
  });

  const windows: TimestampReconstructionItem[] = summaryData?.reconstructed_windows || [];

  const filteredWindows = windows.filter((w) => {
    if (filterConsistency !== 'All' && w.consistency_status !== filterConsistency) {
      return false;
    }
    return true;
  });

  const formatIsoTime = (isoString?: string) => {
    if (!isoString) return 'N/A';
    try {
      return new Date(isoString).toISOString().replace('T', ' ').slice(0, 19);
    } catch {
      return isoString;
    }
  };

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#CFCFCF]" />
            <span>Timestamp Reconstruction & Event Windows</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Compares File MACB, Volatility Process CreateTime, Network Sockets, and Security Logs to establish probable event windows.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#252525] border border-[#545454] rounded-sm px-3 py-1.5 text-xs text-[#CFCFCF]">
            <Sliders className="w-3.5 h-3.5 text-[#7D7D7D]" />
            <span className="font-semibold text-[#7D7D7D]">Threshold:</span>
            <select
              value={windowThreshold}
              onChange={(e) => setWindowThreshold(Number(e.target.value))}
              className="bg-transparent font-bold text-[#CFCFCF] focus:outline-none cursor-pointer"
            >
              <option value={30} className="bg-[#252525] text-[#CFCFCF]">30s Window</option>
              <option value={60} className="bg-[#252525] text-[#CFCFCF]">60s Window</option>
              <option value={120} className="bg-[#252525] text-[#CFCFCF]">120s Window</option>
              <option value={300} className="bg-[#252525] text-[#CFCFCF]">300s Window</option>
            </select>
          </div>

          <button
            onClick={() => reconstructMutation.mutate()}
            disabled={reconstructMutation.isPending || !selectedCaseId}
            className="flex items-center gap-2 px-4 py-2 bg-[#545454] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] disabled:opacity-50 text-[#CFCFCF] border border-[#7D7D7D] rounded-sm text-xs font-semibold transition-colors cursor-pointer"
          >
            {reconstructMutation.isPending ? (
              <RefreshCw className="w-4 h-4 animate-spin text-[#CFCFCF]" />
            ) : (
              <Play className="w-4 h-4 fill-current text-[#CFCFCF]" />
            )}
            <span>{reconstructMutation.isPending ? 'Calculating Windows...' : 'Reconstruct Windows'}</span>
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="bg-[#252525] border border-[#22C55E] rounded-sm p-3 text-xs font-semibold text-[#22C55E] flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Forensic Safety Notice */}
      <div className="bg-[#252525] border border-[#545454] rounded-sm p-4 text-xs text-[#CFCFCF] flex items-start gap-3">
        <Timer className="w-4 h-4 text-[#CFCFCF] mt-0.5 shrink-0" />
        <div className="space-y-1">
          <strong className="font-bold text-[#CFCFCF]">Forensic Safety Rule Notice (Timestamp Correlation):</strong>
          <p className="text-[#7D7D7D] leading-relaxed text-[11px]">
            The system determines a <em className="text-[#CFCFCF]">probable event time window</em> through multi-source correlation (e.g. 10:03:18–10:03:27 UTC). The engine never claims an exact original timestamp unless directly recorded by a synchronized clock source.
          </p>
        </div>
      </div>

      {/* 4 Telemetry Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#252525] p-5 rounded-sm border border-[#545454] flex items-center gap-4">
          <div className="w-10 h-10 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#7D7D7D] uppercase">Windows Evaluated</span>
            <p className="text-2xl font-bold text-[#CFCFCF] tabular-nums">{summaryData?.total_windows_evaluated ?? 0}</p>
          </div>
        </div>

        <div className="bg-[#252525] p-5 rounded-sm border border-[#545454] flex items-center gap-4">
          <div className="w-10 h-10 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#22C55E] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#7D7D7D] uppercase">Consistent Sequences</span>
            <p className="text-2xl font-bold text-[#22C55E] tabular-nums">{summaryData?.consistent_count ?? 0}</p>
          </div>
        </div>

        <div className="bg-[#252525] p-5 rounded-sm border border-[#545454] flex items-center gap-4">
          <div className="w-10 h-10 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#F59E0B] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#7D7D7D] uppercase">Inconsistent / Anomalies</span>
            <p className="text-2xl font-bold text-[#F59E0B] tabular-nums">{summaryData?.inconsistent_count ?? 0}</p>
          </div>
        </div>

        <div className="bg-[#252525] p-5 rounded-sm border border-[#545454] flex items-center gap-4">
          <div className="w-10 h-10 rounded-sm bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] flex items-center justify-center shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#7D7D7D] uppercase">Average Confidence</span>
            <p className="text-2xl font-bold text-[#CFCFCF] tabular-nums">
              {summaryData ? `${((summaryData.average_confidence || 0) * 100).toFixed(0)}%` : '85%'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-[#252525] rounded-sm p-6 border border-[#545454] space-y-6">
        {/* Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderArchive className="w-4 h-4 text-[#7D7D7D]" />
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="px-2.5 py-1.5 bg-[#1A1A1A] border border-[#545454] rounded-sm text-xs font-semibold text-[#CFCFCF] cursor-pointer"
            >
              {allCases?.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#252525] text-[#CFCFCF]">
                  {c.case_number} - {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#7D7D7D] font-medium">Filter Status:</span>
            <select
              value={filterConsistency}
              onChange={(e) => setFilterConsistency(e.target.value)}
              className="px-2.5 py-1.5 bg-[#1A1A1A] border border-[#545454] rounded-sm text-xs font-semibold text-[#CFCFCF] cursor-pointer"
            >
              <option value="All">All Sequences</option>
              <option value="CONSISTENT">CONSISTENT Only</option>
              <option value="INCONSISTENT">INCONSISTENT (Timestomped)</option>
              <option value="MISSING">MISSING Step Traces</option>
            </select>
          </div>
        </div>

        {/* Windows Cards Grid */}
        {isLoading ? (
          <div className="py-12 text-center text-[#7D7D7D] text-xs">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#CFCFCF]" />
            Reconstructing multi-source timestamp intervals...
          </div>
        ) : filteredWindows.length > 0 ? (
          <div className="space-y-4">
            {filteredWindows.map((win) => (
              <div
                key={win.id}
                className="p-5 rounded-sm border border-[#545454] bg-[#1A1A1A] hover:bg-[#252525] transition-all space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#545454] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        win.consistency_status === 'CONSISTENT'
                          ? 'bg-[#22C55E]'
                          : win.consistency_status === 'INCONSISTENT'
                          ? 'bg-[#EF4444] animate-pulse'
                          : 'bg-[#F59E0B]'
                      }`}
                    />
                    <h4 className="font-bold text-[#CFCFCF] text-sm">{win.event_title}</h4>
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase tracking-wider border ${
                        win.consistency_status === 'CONSISTENT'
                          ? 'bg-[#252525] text-[#22C55E] border-[#22C55E]'
                          : win.consistency_status === 'INCONSISTENT'
                          ? 'bg-[#252525] text-[#EF4444] border-[#EF4444]'
                          : 'bg-[#252525] text-[#F59E0B] border-[#F59E0B]'
                      }`}
                    >
                      {win.consistency_status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <EvidenceBadge classification={win.classification} />
                    <span className="font-mono text-xs font-bold text-[#CFCFCF] bg-[#252525] px-2 py-0.5 rounded-sm border border-[#545454]">
                      {((win.confidence || 0) * 100).toFixed(0)}% Conf
                    </span>
                  </div>
                </div>

                {/* Timeline Window Visualizer Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-[11px] font-mono text-[#7D7D7D]">
                    <span>Window Start: <strong className="text-[#CFCFCF]">{formatIsoTime(win.probable_window_start)}</strong></span>
                    <span className="font-bold text-[#CFCFCF]">Span: {win.window_duration_seconds != null ? win.window_duration_seconds.toFixed(1) : '0.0'}s</span>
                    <span>Window End: <strong className="text-[#CFCFCF]">{formatIsoTime(win.probable_window_end)}</strong></span>
                  </div>

                  {/* Visual Bar with Multi-Source Ticks */}
                  <div className="relative w-full h-7 bg-[#252525] rounded-sm border border-[#545454] overflow-hidden flex items-center px-4">
                    <div
                      className={`absolute inset-0 opacity-20 ${
                        win.consistency_status === 'CONSISTENT' ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                      }`}
                    />
                    <div className="relative w-full flex items-center justify-between">
                      {(win.sources_compared || []).map((src, i) => (
                        <div
                          key={i}
                          className="flex flex-col items-center group relative cursor-pointer"
                          title={`${src.source}: ${src.formatted_time || ''}`}
                        >
                          <div className="w-2.5 h-2.5 rounded-full bg-[#CFCFCF] border border-[#545454]" />
                          <span className="text-[9px] font-mono font-bold text-[#7D7D7D] mt-0.5">
                            {src.formatted_time?.split(' ')[0] || ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Scientific Provenance Summary */}
                <p className="text-xs text-[#7D7D7D] bg-[#252525] p-3 rounded-sm border border-[#545454] leading-relaxed">
                  {win.reconstruction_reason}
                </p>

                {/* Footer action */}
                <div className="flex justify-between items-center pt-1 text-xs">
                  <span className="text-[#7D7D7D] font-medium text-[11px]">
                    Observed Anchor: {formatIsoTime(win.observed_timestamp)} ({(win.sources_compared || []).length} Sources Compared)
                  </span>

                  <button
                    onClick={() => setSelectedWindow(win)}
                    className="px-3 py-1.5 bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>Examine Multi-Source Traces</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center text-[#7D7D7D] text-xs">
            No reconstructed timestamp windows found. Click "Reconstruct Windows" above to analyze events.
          </div>
        )}
      </div>

      {/* Drill-down Modal */}
      {selectedWindow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#252525] rounded-sm max-w-2xl w-full p-6 shadow-2xl border border-[#545454] space-y-4 max-h-[90vh] overflow-y-auto text-[#CFCFCF]">
            <div className="flex items-center justify-between border-b border-[#545454] pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#CFCFCF]" />
                <h3 className="font-bold text-[#CFCFCF] text-base">{selectedWindow.event_title}</h3>
              </div>
              <EvidenceBadge classification={selectedWindow.classification} />
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-[#1A1A1A] rounded-sm border border-[#545454] space-y-1">
                <span className="text-[#7D7D7D] font-medium">Consistency Diagnostics</span>
                <p className="font-bold text-[#CFCFCF]">{selectedWindow.consistency_status}</p>
              </div>
              <div className="p-3 bg-[#1A1A1A] rounded-sm border border-[#545454] space-y-1">
                <span className="text-[#7D7D7D] font-medium">Probable Event Window</span>
                <p className="font-bold text-[#CFCFCF]">
                  {formatIsoTime(selectedWindow.probable_window_start)} – {formatIsoTime(selectedWindow.probable_window_end)}
                </p>
              </div>
              <div className="p-3 bg-[#1A1A1A] rounded-sm border border-[#545454] space-y-1 col-span-2">
                <span className="text-[#7D7D7D] font-medium">Confidence & Duration</span>
                <p className="font-bold text-[#CFCFCF]">
                  {((selectedWindow.confidence || 0) * 100).toFixed(0)}% calibrated confidence across {selectedWindow.window_duration_seconds != null ? selectedWindow.window_duration_seconds.toFixed(1) : '0.0'}s span
                </p>
              </div>
            </div>

            {/* Compared Sources List */}
            <div className="space-y-2 text-xs">
              <span className="font-bold text-[#CFCFCF]">Multi-Source Timestamps Compared:</span>
              <div className="space-y-2">
                {(selectedWindow.sources_compared || []).map((src, i) => (
                  <div
                    key={i}
                    className="p-3 bg-[#1A1A1A] rounded-sm border border-[#545454] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#CFCFCF]">{src.source}</p>
                      <p className="text-[11px] text-[#7D7D7D]">{src.description}</p>
                    </div>
                    <span className="font-mono font-bold text-[#CFCFCF] bg-[#252525] border border-[#545454] px-2 py-1 rounded-sm">
                      {src.formatted_time || formatIsoTime(src.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-[#545454]">
              <button
                onClick={() => deleteMutation.mutate(selectedWindow.id)}
                disabled={deleteMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1A1A1A] hover:bg-[#EF4444] text-[#EF4444] hover:text-white border border-[#545454] rounded-sm text-xs font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dismiss Window</span>
              </button>

              <button
                onClick={() => setSelectedWindow(null)}
                className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
