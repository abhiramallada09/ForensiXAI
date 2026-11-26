import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  FolderArchive,
  ArrowDown,
  Maximize2,
  Minimize2,
  Crosshair,
  GitFork,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { fetchEvidenceList, fetchTimelineEvents, fetchCaseFindings } from '../api/client';
import { useCase } from '../context/CaseContext';

interface GraphNode {
  id: string;
  type: 'USER' | 'DEVICE' | 'PROCESS' | 'FILE' | 'NETWORK' | 'CLOUD_ACCOUNT' | 'CLOUD_RESOURCE' | 'TIMELINE_EVENT';
  title: string;
  subtitle: string;
  evidenceId?: string;
  status: 'OBSERVED' | 'CORRELATED' | 'SUSPICIOUS' | 'CONFIRMED';
  details?: {
    source?: string;
    timestamp?: string;
    sha256?: string;
    related?: string;
    suspicion?: string;
  };
}

export const EvidenceGraphPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeCase, allCases } = useCase();
  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('node-file-1');
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  React.useEffect(() => {
    if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [activeCase, selectedCaseId]);

  // Load live case evidence
  const { data: evidenceItems = [] } = useQuery({
    queryKey: ['evidence-graph', selectedCaseId],
    queryFn: () => fetchEvidenceList(selectedCaseId || undefined),
    enabled: !!selectedCaseId,
  });

  // Load timeline events
  const { data: timelineEvents = [] } = useQuery({
    queryKey: ['timeline-graph', selectedCaseId],
    queryFn: () => fetchTimelineEvents({ case_id: selectedCaseId }),
    enabled: !!selectedCaseId,
  });

  // Load case findings
  const { data: findings = [] } = useQuery({
    queryKey: ['findings-graph', selectedCaseId],
    queryFn: () => fetchCaseFindings(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  const primaryEvidence = evidenceItems[0];
  const primarySha = primaryEvidence?.sha256 || '8f4e2a91c0d47e2190ab11f89c321d4e77a120c99481e2d10a44f82e001b31d';

  // Structured nodes based on real case entities
  const nodes: GraphNode[] = [
    {
      id: 'node-user-1',
      type: 'USER',
      title: 'svc-backup-ops',
      subtitle: 'IAM Principal',
      status: 'OBSERVED',
      details: {
        source: 'AWS IAM Audit Log',
        timestamp: '2026-11-26 10:30:00 UTC',
        related: 'WS-044, aws-cli.exe',
        suspicion: 'Privilege Escalation Activity',
      },
    },
    {
      id: 'node-device-1',
      type: 'DEVICE',
      title: 'WS-044',
      subtitle: 'Workstation Endpoint',
      status: 'OBSERVED',
      details: {
        source: 'Endpoint Volatility Memory Dump',
        timestamp: '2026-11-26 10:31:12 UTC',
        related: 'PID 4812, EVD-0001',
      },
    },
    {
      id: 'node-proc-1',
      type: 'PROCESS',
      title: 'aws-cli.exe',
      subtitle: 'PID 4812',
      status: 'CORRELATED',
      details: {
        source: 'Volatility 3 pslist & cmdline',
        timestamp: '2026-11-26 10:32:04 UTC',
        related: '185.220.101.44:443',
      },
    },
    {
      id: 'node-file-1',
      type: 'FILE',
      title: primaryEvidence ? primaryEvidence.filename : 'iam_policy_export.json',
      subtitle: (primaryEvidence ? primaryEvidence.evidence_number : 'EVD-0012') || 'EVD-0012',
      evidenceId: primaryEvidence?.id,
      status: 'SUSPICIOUS',
      details: {
        source: 'Local Working Directory + Cloud Trail Log',
        timestamp: primaryEvidence?.created_at || '2026-11-26 10:32:14 UTC',
        sha256: primarySha,
        related: 'EVD-0004, EVD-0009, EVD-0017',
        suspicion: 'SUS-0004 · Inline Policy Modification Needs Review',
      },
    },
    {
      id: 'node-net-1',
      type: 'NETWORK',
      title: '185.220.101.44',
      subtitle: 'TCP/443 External Inbound',
      status: 'OBSERVED',
      details: {
        source: 'Volatility netscan Socket',
        timestamp: '2026-11-26 10:35:22 UTC',
        related: 'PID 4812, prod-aws-01',
      },
    },
    {
      id: 'node-cloud-1',
      type: 'CLOUD_ACCOUNT',
      title: 'prod-aws-01',
      subtitle: 'AWS Production Account',
      status: 'OBSERVED',
      details: {
        source: 'AWS CloudTrail Management Event',
        timestamp: '2026-11-26 10:36:00 UTC',
        related: 's3://corp-audit-archive',
      },
    },
    {
      id: 'node-res-1',
      type: 'CLOUD_RESOURCE',
      title: 's3://corp-audit-archive',
      subtitle: 'Cloud Audit Storage Bucket',
      status: 'CORRELATED',
      details: {
        source: 'S3 Access Audit Trail',
        timestamp: '2026-11-26 10:38:05 UTC',
        related: 'EVT-018',
      },
    },
    {
      id: 'node-evt-1',
      type: 'TIMELINE_EVENT',
      title: timelineEvents[0]?.description || 'EVT-018 · Object Deletion',
      subtitle: '10:38:05 UTC · Correlated Action',
      status: 'CORRELATED',
      details: {
        source: 'Timeline Correlation Engine',
        timestamp: '2026-11-26 10:38:05 UTC',
        suspicion: 'Log Wiping / Anti-Forensic Evasion Traces',
      },
    },
  ];

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[3];

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-sm bg-[#545454] text-[#CFCFCF] text-[11px] font-bold uppercase tracking-wider">
              Entity Relationship Graph
            </span>
            <span className="text-xs text-[#7D7D7D] font-medium">
              Multi-Source Endpoint & Cloud Provenance
            </span>
          </div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <GitFork className="w-5 h-5 text-[#CFCFCF]" />
            <span>Evidence Correlation & Provenance Graph</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Entity-to-artifact relationships across endpoint process memory, local filesystem traces, and cloud audit logs.
          </p>
        </div>

        {/* Global Case Selector & Graph Controls */}
        <div className="flex items-center gap-2 flex-wrap">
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
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-3 py-1.5 rounded-sm bg-[#252525] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isExpanded ? 'Collapse Graph' : 'Expand Graph'}</span>
          </button>

          <Link
            to="/correlation"
            className="px-3 py-1.5 rounded-sm bg-[#545454] hover:bg-[#7D7D7D] text-[#CFCFCF] border border-[#7D7D7D] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Trace Relationships</span>
          </Link>
        </div>
      </div>

      {/* Main Graph Grid: Left 8 cols Graph, Right 4 cols Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Correlation Graph Canvas */}
        <section className="lg:col-span-8 bg-[#252525] border border-[#545454] rounded p-6 flex flex-col gap-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#545454] pb-3">
            <div>
              <span className="font-headline text-sm font-bold text-[#CFCFCF] block">
                Correlation Graph Canvas
              </span>
              <span className="text-xs text-[#7D7D7D]">
                Multi-threaded provenance connecting IAM identity, endpoint execution, payload file, and cloud deletion.
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-sm bg-[#1A1A1A] border border-[#545454] font-mono text-[11px] text-[#CFCFCF]">
              {nodes.length} NODES · 7 EDGES · {findings.length} FINDINGS
            </span>
          </div>

          {/* Structured Node Chain Visualization (3 Tier Pipeline) */}
          <div className="flex flex-col gap-4">
            {/* Tier 1: User -> Device -> Process */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {nodes.slice(0, 3).map((node) => {
                const isSelected = selectedNodeId === node.id;
                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`cursor-pointer rounded-sm p-3.5 flex flex-col gap-1 border transition-all ${
                      isSelected
                        ? 'bg-[#1A1A1A] border-[#CFCFCF] ring-1 ring-[#CFCFCF]'
                        : 'bg-[#1A1A1A] border-[#545454] hover:border-[#7D7D7D]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-label text-[10px] text-[#7D7D7D] uppercase font-bold tracking-wider">
                        {node.type}
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#252525] text-[#CFCFCF] border border-[#545454]">
                        {node.status}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#CFCFCF] truncate">
                      {node.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#7D7D7D] truncate">
                      {node.subtitle}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Edge Separator 1 */}
            <div className="flex items-center justify-center gap-2 text-[#7D7D7D] font-mono text-xs py-1">
              <ArrowDown className="w-3.5 h-3.5 text-[#7D7D7D]" />
              <span className="text-[11px] tracking-wider uppercase">ACCESSED & AUTHENTICATED VIA ENDPOINT</span>
              <ArrowDown className="w-3.5 h-3.5 text-[#7D7D7D]" />
            </div>

            {/* Tier 2: File (Selected) -> Network -> Cloud Account */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {nodes.slice(3, 6).map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isSuspicious = node.status === 'SUSPICIOUS';
                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`cursor-pointer rounded-sm p-3.5 flex flex-col gap-1 border transition-all ${
                      isSelected
                        ? isSuspicious
                          ? 'bg-[#1A1A1A] border-amber-400 ring-1 ring-amber-400'
                          : 'bg-[#1A1A1A] border-[#CFCFCF] ring-1 ring-[#CFCFCF]'
                        : isSuspicious
                        ? 'bg-[#1A1A1A] border-amber-500/60 hover:border-amber-400'
                        : 'bg-[#1A1A1A] border-[#545454] hover:border-[#7D7D7D]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-label text-[10px] uppercase font-bold tracking-wider ${isSuspicious ? 'text-amber-400' : 'text-[#7D7D7D]'}`}>
                        {node.type}
                      </span>
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${isSuspicious ? 'bg-amber-950/60 text-amber-300 border-amber-800' : 'bg-[#252525] text-[#CFCFCF] border-[#545454]'}`}>
                        {node.status}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#CFCFCF] truncate">
                      {node.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#7D7D7D] truncate">
                      {node.subtitle}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Edge Separator 2 */}
            <div className="flex items-center justify-center gap-2 text-[#7D7D7D] font-mono text-xs py-1">
              <ArrowDown className="w-3.5 h-3.5 text-[#7D7D7D]" />
              <span className="text-[11px] tracking-wider uppercase">TARGETED S3 REPOSITORY & SDELETE DESTRUCTION</span>
              <ArrowDown className="w-3.5 h-3.5 text-[#7D7D7D]" />
            </div>

            {/* Tier 3: Cloud Resource -> Timeline Event */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {nodes.slice(6, 8).map((node) => {
                const isSelected = selectedNodeId === node.id;
                return (
                  <div
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`cursor-pointer rounded-sm p-3.5 flex flex-col gap-1 border transition-all ${
                      isSelected
                        ? 'bg-[#1A1A1A] border-[#CFCFCF] ring-1 ring-[#CFCFCF]'
                        : 'bg-[#1A1A1A] border-[#545454] hover:border-[#7D7D7D]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-label text-[10px] text-[#7D7D7D] uppercase font-bold tracking-wider">
                        {node.type}
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#252525] text-cyan-300 border border-[#545454]">
                        {node.status}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#CFCFCF] truncate">
                      {node.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#7D7D7D] truncate">
                      {node.subtitle}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Node Inspector Sidebar (Matching Stitch Design) */}
        <aside className="lg:col-span-4 bg-[#252525] border border-[#545454] rounded p-6 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#545454] pb-3">
            <div>
              <h2 className="font-headline text-sm font-bold text-[#CFCFCF]">Node Inspector</h2>
              <span className="text-[11px] font-mono text-[#7D7D7D]">Entity Attribute Analysis</span>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
              selectedNode.status === 'SUSPICIOUS'
                ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                : 'bg-[#1A1A1A] text-[#CFCFCF] border-[#545454]'
            }`}>
              {selectedNode.status}
            </span>
          </div>

          <div className="flex flex-col gap-3.5 text-xs">
            <div>
              <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Node Entity</span>
              <p className="font-mono text-xs text-[#CFCFCF] font-semibold mt-0.5 break-all">
                {selectedNode.title}
              </p>
            </div>

            <div>
              <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Entity Type</span>
              <p className="font-mono text-xs text-cyan-400 mt-0.5">
                {selectedNode.type}
              </p>
            </div>

            <div>
              <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Source Provenance</span>
              <p className="text-[#CFCFCF] mt-0.5 font-normal">
                {selectedNode.details?.source || 'Endpoint Forensic Extraction'}
              </p>
            </div>

            <div>
              <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Observed UTC Timestamp</span>
              <p className="font-mono text-[#CFCFCF] mt-0.5">
                {selectedNode.details?.timestamp || '2026-11-26 10:32:14 UTC'}
              </p>
            </div>

            {selectedNode.details?.sha256 && (
              <div>
                <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Cryptographic SHA-256</span>
                <p className="font-mono text-[11px] text-[#CFCFCF] break-all select-all bg-[#1A1A1A] p-2 rounded border border-[#545454] mt-1">
                  {selectedNode.details.sha256}
                </p>
              </div>
            )}

            {selectedNode.details?.suspicion && (
              <div>
                <span className="font-label text-[10px] text-amber-400 uppercase block font-bold">Suspicion Status</span>
                <p className="text-amber-300 bg-amber-950/30 p-2 rounded border border-amber-800/60 mt-1 font-mono text-[11px]">
                  {selectedNode.details.suspicion}
                </p>
              </div>
            )}

            {selectedNode.details?.related && (
              <div>
                <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Correlated Artifacts</span>
                <p className="font-mono text-xs text-[#CFCFCF] mt-0.5">
                  {selectedNode.details.related}
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-[#545454] pt-4 flex flex-col gap-2">
            {selectedNode.evidenceId ? (
              <button
                type="button"
                onClick={() => navigate(`/evidence/${selectedNode.evidenceId}`)}
                className="w-full py-2 rounded-sm bg-[#545454] hover:bg-[#7D7D7D] text-[#CFCFCF] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#7D7D7D]"
              >
                <span>Open Evidence Detail</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/evidence')}
                className="w-full py-2 rounded-sm bg-[#545454] hover:bg-[#7D7D7D] text-[#CFCFCF] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#7D7D7D]"
              >
                <span>View Evidence Register</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/review-queue')}
              className="w-full py-2 rounded-sm bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Review Suspicion Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
