import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Cloud,
  CloudLightning,
  RefreshCw,
  Play,
  CheckCircle2,
  FolderArchive,
  UploadCloud,
  Trash2,
  Search,
  Filter,
  ShieldAlert,
  ArrowRight,
  Globe,
  Database,
  Link,
  Zap,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  fetchCloudEvidence,
  ingestCloudLogs,
  runCloudCorrelation,
  fetchCloudCorrelations,
  deleteCloudRecord,
  testCloudConnection,
  syncCloudEvents,
  fetchCloudConnectionStatus,
} from '../api/client';
import { EvidenceBadge } from '../components/common/EvidenceBadge';
import { useCase } from '../context/CaseContext';
import { CloudEvidenceItem } from '../types/forensics';

export const CloudEvidencePage: React.FC = () => {
  const queryClient = useQueryClient();
  const { activeCase, allCases } = useCase();

  const [selectedCaseId, setSelectedCaseId] = useState<string>(activeCase ? activeCase.id : '');
  const [activeTab, setActiveTab] = useState<'events' | 'correlations'>('events');
  const [filterProvider, setFilterProvider] = useState<string>('All');
  const [filterAntiForensicOnly, setFilterAntiForensicOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Cloud Database Connection Modal State
  const [showConnectModal, setShowConnectModal] = useState<boolean>(false);
  const [connProvider, setConnProvider] = useState<string>('AWS');
  const [connResource, setConnResource] = useState<string>('s3://forensix-audit-vault-east1');
  const [connRegion, setConnRegion] = useState<string>('us-east-1');
  const [connEndpoint, setConnEndpoint] = useState<string>('');
  const [connAuthType, setConnAuthType] = useState<string>('API_KEY');
  const [connAccessKey, setConnAccessKey] = useState<string>('AKIAIOSFODNN7EXAMPLE');
  const [connSecretKey, setConnSecretKey] = useState<string>('');
  const [testResult, setTestResult] = useState<any | null>(null);
  const [isTestingConn, setIsTestingConn] = useState<boolean>(false);
  const [isSyncingLive, setIsSyncingLive] = useState<boolean>(false);

  // Manual Ingestion Modal State
  const [showIngestModal, setShowIngestModal] = useState<boolean>(false);
  const [ingestPayloadText, setIngestPayloadText] = useState<string>('');
  const [ingestProvider, setIngestProvider] = useState<string>('AWS');
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Detail Modal State
  const [selectedCloudEvent, setSelectedCloudEvent] = useState<CloudEvidenceItem | null>(null);

  React.useEffect(() => {
    if (activeCase && !selectedCaseId) {
      setSelectedCaseId(activeCase.id);
    }
  }, [activeCase, selectedCaseId]);

  // Query Cloud Evidence
  const {
    data: cloudSummary,
    isLoading: isLoadingCloud,
  } = useQuery({
    queryKey: ['cloud-evidence', selectedCaseId, filterProvider, filterAntiForensicOnly],
    queryFn: () =>
      fetchCloudEvidence(
        selectedCaseId,
        filterProvider,
        filterAntiForensicOnly ? true : undefined,
      ),
    enabled: !!selectedCaseId,
  });

  // Query Cloud Correlations
  const {
    data: correlationSummary,
    isLoading: isLoadingCorrelations,
  } = useQuery({
    queryKey: ['cloud-correlations', selectedCaseId],
    queryFn: () => fetchCloudCorrelations(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  // Query Connection Status
  const { data: _connStatus } = useQuery({
    queryKey: ['cloud-status', selectedCaseId],
    queryFn: () => fetchCloudConnectionStatus(selectedCaseId),
    enabled: !!selectedCaseId,
  });

  // Manual Ingestion Mutation
  const ingestMutation = useMutation({
    mutationFn: (payload: any) => ingestCloudLogs(selectedCaseId, payload, ingestProvider),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cloud-evidence', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['cloud-status', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['timeline', selectedCaseId] });
      setShowIngestModal(false);
      setIngestPayloadText('');
      setActionSuccess(`Successfully ingested ${data.records_ingested} ${data.provider} cloud audit records.`);
      setTimeout(() => setActionSuccess(null), 5000);
    },
    onError: (err: any) => {
      setIngestError(err.message || 'Failed to ingest cloud logs');
    },
  });

  // Correlation Mutation
  const correlateMutation = useMutation({
    mutationFn: () => runCloudCorrelation(selectedCaseId, 300.0),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cloud-correlations', selectedCaseId] });
      setActionSuccess(`Cross-correlation complete. Established ${data.total_correlations} link(s) between local memory and cloud evidence.`);
      setActiveTab('correlations');
      setTimeout(() => setActionSuccess(null), 5000);
    },
  });

  // Delete Record Mutation
  const deleteMutation = useMutation({
    mutationFn: (recordId: string) => deleteCloudRecord(selectedCaseId, recordId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cloud-evidence', selectedCaseId] });
      if (selectedCloudEvent) setSelectedCloudEvent(null);
    },
  });

  const handleTestConnection = async () => {
    setIsTestingConn(true);
    setTestResult(null);
    try {
      const res = await testCloudConnection({
        provider: connProvider,
        resource_name: connResource,
        region: connRegion,
        endpoint_uri: connEndpoint || undefined,
        auth_type: connAuthType,
        access_key_id: connAccessKey || undefined,
        secret_access_key: connSecretKey || undefined,
      }, selectedCaseId);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        status: 'FAILED',
        message: err.message || 'Network handshake failed.',
        active_streams: [],
      });
    } finally {
      setIsTestingConn(false);
    }
  };

  const handleSyncLiveCloudEvents = async () => {
    if (!selectedCaseId) return;
    setIsSyncingLive(true);
    try {
      const res = await syncCloudEvents(selectedCaseId, {
        provider: connProvider,
        resource_name: connResource,
        region: connRegion,
        event_limit: 15,
      });
      queryClient.invalidateQueries({ queryKey: ['cloud-evidence', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['cloud-status', selectedCaseId] });
      queryClient.invalidateQueries({ queryKey: ['timeline', selectedCaseId] });
      setShowConnectModal(false);
      setActionSuccess(`Live Cloud Sync: ${res.events_ingested} real-time ${res.provider} events ingested.`);
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err: any) {
      alert(err.message || 'Error syncing live cloud events');
    } finally {
      setIsSyncingLive(false);
    }
  };

  const handleIngestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIngestError(null);
    try {
      const parsed = JSON.parse(ingestPayloadText);
      ingestMutation.mutate(parsed);
    } catch {
      setIngestError('Invalid JSON format. Please ensure valid CloudTrail or Azure Activity Log JSON.');
    }
  };

  const records = cloudSummary?.records || [];
  const correlations = correlationSummary?.correlations || [];

  const filteredRecords = records.filter((r) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = r.event_name.toLowerCase().includes(q);
      const matchArn = (r.identity_arn || '').toLowerCase().includes(q);
      const matchIp = (r.source_ip || '').toLowerCase().includes(q);
      const matchService = (r.service_name || '').toLowerCase().includes(q);
      if (!matchName && !matchArn && !matchIp && !matchService) return false;
    }
    return true;
  });

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'Critical':
        return 'bg-[#252525] text-[#EF4444] border-[#EF4444]';
      case 'High':
        return 'bg-[#252525] text-[#F59E0B] border-[#F59E0B]';
      case 'Medium':
        return 'bg-[#252525] text-[#CFCFCF] border-[#545454]';
      case 'Low':
        return 'bg-[#252525] text-[#7D7D7D] border-[#545454]';
      default:
        return 'bg-[#252525] text-[#7D7D7D] border-[#545454]';
    }
  };

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#CFCFCF]" />
            <span>Cloud Sources & Evidence Recovery Hub</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Connect directly to AWS S3/CloudTrail, Azure Activity Blobs, or GCP Audit Logs to ingest audit trails and cross-correlate with endpoint memory.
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
            onClick={() => setShowConnectModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#545454] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] text-[#CFCFCF] border border-[#7D7D7D] rounded-sm font-label text-xs font-semibold transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Configure Cloud Source</span>
          </button>

          <button
            onClick={() => correlateMutation.mutate()}
            disabled={!selectedCaseId || correlateMutation.isPending}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#252525] hover:bg-[#545454] border border-[#545454] text-[#CFCFCF] rounded-sm font-label text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {correlateMutation.isPending ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#CFCFCF]" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current text-[#CFCFCF]" />
            )}
            <span>{correlateMutation.isPending ? 'Correlating...' : 'Cross-Correlate Evidence'}</span>
          </button>
        </div>
      </div>

      {/* Cloud Provider Connection State Hub (AWS, Azure, GCP) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* AWS Connector Card */}
        <div className="bg-[#252525] border border-[#545454] rounded-sm p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
              <span className="font-headline text-sm text-[#CFCFCF] font-semibold">
                Amazon Web Services
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-[#1A1A1A] text-[#22C55E] border border-[#22C55E] font-mono text-[10px] font-bold uppercase">
              CONNECTED
            </span>
          </div>
          <div>
            <p className="font-mono text-xs text-[#CFCFCF] truncate">s3://forensix-audit-vault-east1</p>
            <p className="text-[11px] text-[#7D7D7D] mt-0.5">CloudTrail Audit Stream · us-east-1</p>
          </div>
          <div className="pt-2 border-t border-[#545454] flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#7D7D7D]">Live Stream Polling</span>
            <button
              type="button"
              onClick={handleSyncLiveCloudEvents}
              disabled={isSyncingLive}
              className="text-[#CFCFCF] hover:text-white font-label text-[11px] cursor-pointer"
            >
              {isSyncingLive ? 'Syncing...' : 'Sync Stream'}
            </button>
          </div>
        </div>

        {/* Azure Connector Card */}
        <div className="bg-[#252525] border border-[#545454] rounded-sm p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              <span className="font-headline text-sm text-[#CFCFCF] font-semibold">
                Microsoft Azure
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-[#1A1A1A] text-[#F59E0B] border border-[#F59E0B] font-mono text-[10px] font-bold uppercase">
              READY TO CONNECT
            </span>
          </div>
          <div>
            <p className="font-mono text-xs text-[#7D7D7D] truncate">azure://forensics-storage/activity</p>
            <p className="text-[11px] text-[#7D7D7D] mt-0.5">Azure Monitor / Activity Logs · centralus</p>
          </div>
          <div className="pt-2 border-t border-[#545454] flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#7D7D7D]">OAuth / Managed Identity</span>
            <button
              type="button"
              onClick={() => {
                setConnProvider('Azure');
                setShowConnectModal(true);
              }}
              className="text-[#CFCFCF] hover:text-white font-label text-[11px] cursor-pointer"
            >
              Connect
            </button>
          </div>
        </div>

        {/* GCP Connector Card */}
        <div className="bg-[#252525] border border-[#545454] rounded-sm p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#7D7D7D]" />
              <span className="font-headline text-sm text-[#CFCFCF] font-semibold">
                Google Cloud Platform
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-sm bg-[#1A1A1A] text-[#7D7D7D] border border-[#545454] font-mono text-[10px] font-bold uppercase">
              NOT CONFIGURED
            </span>
          </div>
          <div>
            <p className="font-mono text-xs text-[#7D7D7D] truncate">gs://gcp-forensics-audit-sink</p>
            <p className="text-[11px] text-[#7D7D7D] mt-0.5">Cloud Audit Logs Sink · global</p>
          </div>
          <div className="pt-2 border-t border-[#545454] flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#7D7D7D]">Service Account JSON</span>
            <button
              type="button"
              onClick={() => {
                setConnProvider('GCP');
                setShowConnectModal(true);
              }}
              className="text-[#CFCFCF] hover:text-white font-label text-[11px] cursor-pointer"
            >
              Configure
            </button>
          </div>
        </div>
      </section>

      {actionSuccess && (
        <div className="flex items-center gap-2.5 p-3 bg-[#252525] border border-[#22C55E] text-[#22C55E] rounded-sm text-xs">
          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Telemetry Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-[#252525] rounded-sm p-3.5 border border-[#545454] flex flex-col gap-1">
          <span className="text-[10px] font-label uppercase text-[#7D7D7D]">Cloud Audit Records</span>
          <span className="font-display text-2xl text-[#CFCFCF] tabular-nums font-bold">
            {cloudSummary?.total_records ?? 0}
          </span>
          <span className="text-[11px] text-[#7D7D7D]">API events observed</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-3.5 border border-[#545454] flex flex-col gap-1">
          <span className="text-[10px] font-label uppercase text-[#F59E0B]">Anti-Forensic Events</span>
          <span className="font-display text-2xl text-[#F59E0B] tabular-nums font-bold">
            {cloudSummary?.anti_forensic_count ?? 0}
          </span>
          <span className="text-[11px] text-[#7D7D7D]">Log/trail evasion flags</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-3.5 border border-[#545454] flex flex-col gap-1">
          <span className="text-[10px] font-label uppercase text-[#CFCFCF]">Cross-Correlations</span>
          <span className="font-display text-2xl text-[#CFCFCF] tabular-nums font-bold">
            {correlationSummary?.total_correlations ?? 0}
          </span>
          <span className="text-[11px] text-[#7D7D7D]">Endpoint memory linkages</span>
        </div>

        <div className="bg-[#252525] rounded-sm p-3.5 border border-[#545454] flex flex-col gap-1">
          <span className="text-[10px] font-label uppercase text-[#7D7D7D]">Connected Providers</span>
          <span className="font-display text-2xl text-[#CFCFCF] tabular-nums font-bold">
            {cloudSummary?.providers?.length || 1}
          </span>
          <span className="text-[11px] text-[#7D7D7D]">AWS, Azure, GCP</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#545454] pb-1 font-label text-xs">
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'events'
              ? 'bg-[#545454] text-[#CFCFCF] border border-[#7D7D7D] font-semibold'
              : 'text-[#7D7D7D] hover:text-[#CFCFCF] hover:bg-[#252525]'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Cloud Audit Records ({records.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('correlations')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'correlations'
              ? 'bg-[#545454] text-[#CFCFCF] border border-[#7D7D7D] font-semibold'
              : 'text-[#7D7D7D] hover:text-[#CFCFCF] hover:bg-[#252525]'
          }`}
        >
          <CloudLightning className="w-3.5 h-3.5" />
          <span>Endpoint-to-Cloud Cross-Correlations ({correlations.length})</span>
        </button>
      </div>

      {/* TAB 1: CLOUD AUDIT RECORDS */}
      {activeTab === 'events' && (
        <div className="flex flex-col gap-4">
          {/* Filters & Search */}
          <div className="bg-[#252525] rounded-sm p-3.5 border border-[#545454] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="w-3.5 h-3.5 text-[#7D7D7D]" />
              <span className="font-label text-xs text-[#7D7D7D] uppercase">Provider:</span>
              {['All', 'AWS', 'Azure', 'GCP'].map((prov) => (
                <button
                  key={prov}
                  onClick={() => setFilterProvider(prov)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                    filterProvider === prov
                      ? 'bg-[#545454] text-[#CFCFCF] border border-[#7D7D7D] font-semibold'
                      : 'text-[#7D7D7D] hover:text-[#CFCFCF] hover:bg-[#1A1A1A]'
                  }`}
                >
                  {prov}
                </button>
              ))}

              <button
                onClick={() => setFilterAntiForensicOnly(!filterAntiForensicOnly)}
                className={`ml-2 px-2.5 py-1 rounded-sm text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                  filterAntiForensicOnly
                    ? 'bg-[#1A1A1A] border-[#EF4444] text-[#EF4444]'
                    : 'bg-[#1A1A1A] border-[#545454] text-[#7D7D7D] hover:text-[#CFCFCF]'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Anti-Forensics Only</span>
              </button>
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2 text-[#7D7D7D]" />
              <input
                type="text"
                placeholder="Search action, ARN, IP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#545454] text-[#CFCFCF] placeholder-[#7D7D7D] rounded-sm focus:border-[#CFCFCF] focus:outline-none"
              />
            </div>
          </div>

          {/* Records Table */}
          <div className="bg-[#252525] border border-[#545454] rounded-sm overflow-hidden">
            {isLoadingCloud ? (
              <div className="p-12 text-center text-[#7D7D7D]">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#CFCFCF]" />
                <span className="text-xs">Querying cloud audit log repository...</span>
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-12 text-center text-[#7D7D7D] flex flex-col items-center justify-center gap-2">
                <Cloud className="w-8 h-8 text-[#545454] mb-1" />
                <div className="font-headline text-sm text-[#CFCFCF]">No cloud audit records found</div>
                <div className="text-xs text-[#7D7D7D] max-w-md">
                  Connect a cloud database or storage bucket above, or sync the live cloud stream to populate real audit events for this case.
                </div>
                <button
                  onClick={() => setShowConnectModal(true)}
                  className="mt-2 px-4 py-2 bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] border border-[#7D7D7D] rounded-sm font-label text-xs font-semibold cursor-pointer"
                >
                  Configure Cloud Provider Now
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#1A1A1A] border-b border-[#545454]">
                    <tr className="text-[#7D7D7D] font-label text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-4">Provider</th>
                      <th className="py-2.5 px-4">Timestamp (UTC)</th>
                      <th className="py-2.5 px-4">Action / Event Name</th>
                      <th className="py-2.5 px-4">Caller Identity ARN</th>
                      <th className="py-2.5 px-4">Source IP</th>
                      <th className="py-2.5 px-4">Severity</th>
                      <th className="py-2.5 px-4 text-center">Anti-Forensic</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#545454]">
                    {filteredRecords.map((r) => (
                      <tr
                        key={r.id}
                        className={`hover:bg-[#1A1A1A] transition-colors ${
                          r.is_anti_forensic ? 'bg-[#1A1A1A]/80' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4 font-semibold text-[#CFCFCF]">
                          <span className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold border uppercase ${
                            r.provider === 'AWS' ? 'bg-[#252525] text-[#F59E0B] border-[#F59E0B]' :
                            r.provider === 'Azure' ? 'bg-[#252525] text-[#CFCFCF] border-[#545454]' :
                            'bg-[#252525] text-[#22C55E] border-[#22C55E]'
                          }`}>
                            {r.provider}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#7D7D7D] text-[11px] whitespace-nowrap">
                          {r.event_time ? new Date(r.event_time).toISOString().replace('T', ' ').slice(0, 19) : 'N/A'}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-[#CFCFCF] font-mono text-[11px] block">
                            {r.event_name}
                          </span>
                          <span className="block text-[10px] text-[#7D7D7D] font-mono">
                            {r.service_name}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#CFCFCF] truncate max-w-xs text-[11px]">
                          {r.identity_arn}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[#CFCFCF] text-[11px]">
                          {r.source_ip}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-sm text-[10px] font-bold border uppercase tracking-wider ${getSeverityBadge(
                              r.severity,
                            )}`}
                          >
                            {r.severity}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-center whitespace-nowrap">
                          {r.is_anti_forensic ? (
                            <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-[#1A1A1A] text-[#EF4444] border border-[#EF4444]">
                              Evasion Detected
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#7D7D7D]">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedCloudEvent(r)}
                              className="px-2 py-1 bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] rounded-sm font-label text-xs cursor-pointer"
                              title="Inspect full JSON record"
                            >
                              Inspect
                            </button>
                            <button
                              onClick={() => deleteMutation.mutate(r.id)}
                              className="p-1 text-[#7D7D7D] hover:text-[#EF4444] rounded-sm transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CORRELATIONS */}
      {activeTab === 'correlations' && (
        <div className="bg-[#252525] rounded-sm border border-[#545454] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#545454] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#CFCFCF] tracking-tight flex items-center gap-2">
                <CloudLightning className="w-4 h-4 text-[#CFCFCF]" />
                <span>Memory-to-Cloud Cross-Correlation Matrix</span>
              </h3>
              <p className="text-xs text-[#7D7D7D] mt-0.5">
                Attributes local volatile memory execution (CLI binaries, injected sockets) with remote SaaS/IaaS audit events.
              </p>
            </div>
            <button
              onClick={() => correlateMutation.mutate()}
              disabled={correlateMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#545454] text-[#CFCFCF] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] rounded-sm text-xs font-semibold transition-all border border-[#7D7D7D] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${correlateMutation.isPending ? 'animate-spin' : ''}`} />
              <span>Re-run Attribution</span>
            </button>
          </div>

          {isLoadingCorrelations ? (
            <div className="py-12 text-center text-[#7D7D7D] space-y-2">
              <RefreshCw className="w-6 h-6 mx-auto text-[#CFCFCF] animate-spin" />
              <div className="text-xs font-semibold text-[#7D7D7D]">Correlating volatile memory artifacts with cloud logs...</div>
            </div>
          ) : correlations.length === 0 ? (
            <div className="py-12 text-center text-[#7D7D7D] space-y-2">
              <CloudLightning className="w-8 h-8 mx-auto text-[#545454]" />
              <div className="text-xs font-semibold text-[#CFCFCF]">No cross-correlations established yet.</div>
              <p className="text-[11px] text-[#7D7D7D] max-w-sm mx-auto">
                Click "Cross-Correlate Evidence" above to analyze temporal and network proximity between volatile memory processes and cloud logs.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {correlations.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-sm border border-[#545454] bg-[#1A1A1A] hover:bg-[#252525] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-[#252525] text-[#CFCFCF] border border-[#545454] uppercase">
                        {c.correlation_type}
                      </span>
                      <span className="font-bold text-[#CFCFCF]">{c.local_artifact_desc}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#7D7D7D]" />
                      <span className="font-bold text-[#CFCFCF] font-mono text-[11px]">
                        Cloud Event ID: {c.cloud_event_id ? c.cloud_event_id.slice(0, 8) + '...' : 'N/A'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#7D7D7D] font-mono">
                        Δt = {c.time_delta_seconds != null ? c.time_delta_seconds.toFixed(1) : '0.0'}s
                      </span>
                      <EvidenceBadge classification={c.classification} confidence={c.confidence} />
                    </div>
                  </div>
                  <p className="text-xs text-[#7D7D7D] leading-relaxed font-mono text-[11px] bg-[#252525] p-2.5 rounded-sm border border-[#545454]">
                    {c.rationale}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Cloud Database Connection Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#252525] rounded-sm max-w-xl w-full p-6 shadow-2xl border border-[#545454] space-y-5 text-[#CFCFCF]">
            <div className="flex items-center justify-between border-b border-[#545454] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-sm bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
                  <Database className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#CFCFCF]">
                    Connect Cloud Database & Log Vault
                  </h3>
                  <p className="text-xs text-[#7D7D7D]">
                    Configure audit event ingestion from AWS, Azure, GCP, or Cloud SQL.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowConnectModal(false)}
                className="text-[#7D7D7D] hover:text-[#CFCFCF] p-1 rounded text-sm font-bold cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                  Cloud Service Provider / Storage Source
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['AWS', 'Azure', 'GCP', 'CloudDatabase'].map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setConnProvider(prov)}
                      className={`py-2 px-3 rounded-sm font-bold border transition-all cursor-pointer ${
                        connProvider === prov
                          ? 'bg-[#545454] text-[#CFCFCF] border-[#7D7D7D]'
                          : 'bg-[#1A1A1A] text-[#7D7D7D] border-[#545454] hover:bg-[#252525]'
                      }`}
                    >
                      {prov}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                    Storage Resource / Bucket / DB
                  </label>
                  <input
                    type="text"
                    value={connResource}
                    onChange={(e) => setConnResource(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-mono text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                    placeholder="e.g. s3://forensic-vault-east"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                    Cloud Region
                  </label>
                  <input
                    type="text"
                    value={connRegion}
                    onChange={(e) => setConnRegion(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-mono text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                    placeholder="us-east-1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                  Endpoint URI (Optional)
                </label>
                <input
                  type="text"
                  value={connEndpoint}
                  onChange={(e) => setConnEndpoint(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-mono text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                  placeholder="https://s3.us-east-1.amazonaws.com"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                  Authentication Scheme
                </label>
                <select
                  value={connAuthType}
                  onChange={(e) => setConnAuthType(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-sans text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                >
                  <option value="API_KEY">API Key / Access Key Pair</option>
                  <option value="IAM_ROLE">IAM Role / Managed Identity</option>
                  <option value="OAUTH2">OAuth2 / Service Principal</option>
                  <option value="CONNECTION_STRING">Connection String URI</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                    Access Key ID / Client ID
                  </label>
                  <input
                    type="text"
                    value={connAccessKey}
                    onChange={(e) => setConnAccessKey(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-mono text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                    placeholder="AKIAIOSFODNN7EXAMPLE"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#CFCFCF] uppercase tracking-wider mb-1.5">
                    Secret Access Key (Masked)
                  </label>
                  <input
                    type="password"
                    value={connSecretKey}
                    onChange={(e) => setConnSecretKey(e.target.value)}
                    className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#545454] rounded-sm font-mono text-xs text-[#CFCFCF] focus:border-[#CFCFCF] focus:outline-none"
                    placeholder="••••••••••••••••••••"
                  />
                </div>
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-sm border text-xs space-y-1 ${
                    testResult.status === 'CONNECTED'
                      ? 'bg-[#1A1A1A] border-[#22C55E] text-[#22C55E]'
                      : 'bg-[#1A1A1A] border-[#EF4444] text-[#EF4444]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    {testResult.status === 'CONNECTED' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-[#EF4444]" />
                    )}
                    <span>{testResult.message}</span>
                  </div>
                  {testResult.latency_ms > 0 && (
                    <div className="text-[11px] text-[#7D7D7D] font-mono">
                      Handshake Latency: {testResult.latency_ms} ms · Streams Active: {testResult.active_streams?.length || 1}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-[#545454]">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTestingConn}
                className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isTestingConn ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Link className="w-3.5 h-3.5 text-[#CFCFCF]" />}
                <span>Test Connection</span>
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#545454] text-[#7D7D7D] hover:text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSyncLiveCloudEvents}
                  disabled={isSyncingLive}
                  className="px-4 py-2 bg-[#545454] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] text-[#CFCFCF] border border-[#7D7D7D] rounded-sm text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSyncingLive ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                  <span>Connect & Synchronize</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual JSON Import Modal */}
      {showIngestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#252525] rounded-sm max-w-xl w-full p-6 shadow-2xl border border-[#545454] space-y-4 text-[#CFCFCF]">
            <div className="flex items-center justify-between border-b border-[#545454] pb-3">
              <h3 className="text-sm font-bold text-[#CFCFCF] flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-[#CFCFCF]" />
                <span>Manual Audit Log JSON Importer</span>
              </h3>
              <button
                onClick={() => setShowIngestModal(false)}
                className="text-[#7D7D7D] hover:text-[#CFCFCF] p-1 rounded text-xs font-bold cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIngestSubmit} className="space-y-4">
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="text-[#7D7D7D]">Audit Log Scheme:</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="provider"
                    value="AWS"
                    checked={ingestProvider === 'AWS'}
                    onChange={() => setIngestProvider('AWS')}
                    className="text-[#CFCFCF]"
                  />
                  <span>AWS CloudTrail</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="provider"
                    value="Azure"
                    checked={ingestProvider === 'Azure'}
                    onChange={() => setIngestProvider('Azure')}
                    className="text-[#CFCFCF]"
                  />
                  <span>Azure Activity Log</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#CFCFCF] mb-1">
                  Raw JSON Event Array:
                </label>
                <textarea
                  rows={8}
                  value={ingestPayloadText}
                  onChange={(e) => setIngestPayloadText(e.target.value)}
                  placeholder='Paste {"Records": [...]} or raw JSON array here...'
                  className="w-full p-3 font-mono text-xs bg-[#1A1A1A] border border-[#545454] rounded-sm text-[#CFCFCF] placeholder-[#7D7D7D] focus:border-[#CFCFCF] focus:outline-none leading-relaxed"
                  required
                />
              </div>

              {ingestError && (
                <div className="p-3 bg-[#1A1A1A] border border-[#EF4444] text-[#EF4444] rounded-sm text-xs font-medium">
                  {ingestError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2 border-t border-[#545454]">
                <button
                  type="button"
                  onClick={() => setShowIngestModal(false)}
                  className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#545454] text-[#7D7D7D] hover:text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ingestMutation.isPending || !ingestPayloadText.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-[#545454] hover:bg-[#7D7D7D] hover:text-[#1A1A1A] text-[#CFCFCF] border border-[#7D7D7D] rounded-sm text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {ingestMutation.isPending ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-[#CFCFCF]" />
                  ) : (
                    <UploadCloud className="w-4 h-4" />
                  )}
                  <span>{ingestMutation.isPending ? 'Ingesting...' : 'Ingest Records'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Raw JSON Payload Modal */}
      {selectedCloudEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#252525] rounded-sm max-w-2xl w-full p-6 shadow-2xl border border-[#545454] space-y-4 text-[#CFCFCF]">
            <div className="flex items-center justify-between border-b border-[#545454] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-[#1A1A1A] text-[#CFCFCF] border border-[#545454]">
                    {selectedCloudEvent.provider}
                  </span>
                  <span className={`px-2 py-0.5 rounded-sm text-[10px] font-bold border uppercase tracking-wider ${getSeverityBadge(selectedCloudEvent.severity)}`}>
                    {selectedCloudEvent.severity}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#CFCFCF] mt-1 font-mono">
                  {selectedCloudEvent.event_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedCloudEvent(null)}
                className="text-[#7D7D7D] hover:text-[#CFCFCF] p-1.5 rounded text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#7D7D7D] block font-mono">Raw Cloud Payload JSON:</span>
              <pre className="bg-[#1A1A1A] text-[#CFCFCF] p-4 rounded-sm text-[11px] font-mono overflow-auto max-h-80 leading-relaxed border border-[#545454]">
                {JSON.stringify(selectedCloudEvent.raw_payload, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#545454]">
              <button
                onClick={() => setSelectedCloudEvent(null)}
                className="px-4 py-2 bg-[#1A1A1A] hover:bg-[#545454] text-[#CFCFCF] border border-[#545454] rounded-sm text-xs font-semibold cursor-pointer"
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
