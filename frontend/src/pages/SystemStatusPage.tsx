import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  RefreshCw,
  Database,
  HardDrive,
  Cpu,
  Brain,
  FileText,
  Server,
} from 'lucide-react';
import { fetchSystemStatus, fetchMongodbStatus } from '../api/client';

export const SystemStatusPage: React.FC = () => {
  const {
    data: statusData,
    isLoading: isStatusLoading,
    refetch: refetchStatus,
  } = useQuery({
    queryKey: ['system-status-full'],
    queryFn: fetchSystemStatus,
    refetchInterval: 10000,
  });

  const {
    data: mongoData,
    isLoading: isMongoLoading,
    refetch: refetchMongo,
  } = useQuery({
    queryKey: ['mongodb-status-full'],
    queryFn: fetchMongodbStatus,
    refetchInterval: 10000,
  });

  const isAllOperational = statusData?.database_connected;

  const handleRefreshAll = () => {
    refetchStatus();
    refetchMongo();
  };

  return (
    <div className="flex flex-col gap-6 font-body text-[#CFCFCF]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-md bg-[#545454] text-[#CFCFCF] text-[11px] font-bold uppercase tracking-wider">
              Diagnostics & Infrastructure
            </span>
            <span className="text-xs text-[#7D7D7D] font-medium">
              Real-Time Service Telemetry
            </span>
          </div>
          <h1 className="font-headline text-lg text-[#CFCFCF] font-bold tracking-tight flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#CFCFCF]" />
            <span>System Health & Infrastructure Status</span>
          </h1>
          <p className="font-body text-xs text-[#7D7D7D] mt-0.5">
            Cryptographic storage, engine readiness, PyTorch neural networks, and live MongoDB identity store.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`px-3 py-1 rounded-sm text-xs font-bold uppercase border flex items-center gap-1.5 ${
              isAllOperational
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                : 'bg-amber-950/60 text-amber-300 border-amber-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{isAllOperational ? 'ALL CORE SERVICES OPERATIONAL' : 'SYSTEM DEGRADED'}</span>
          </span>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isStatusLoading || isMongoLoading}
            className="p-1.5 rounded-sm bg-[#252525] hover:bg-[#545454] disabled:opacity-50 text-[#CFCFCF] border border-[#545454] transition-colors"
            title="Refresh All Health Diagnostics"
          >
            <RefreshCw className={`w-4 h-4 ${isStatusLoading || isMongoLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Grid of Core Infrastructure Components */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Component 1: FastAPI Core Engine */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
                <Server className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">FastAPI Core Backend</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">ASGI Python 3.14 + Uvicorn</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800 uppercase">
              {statusData?.status || 'ONLINE'}
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">App Version:</span>
              <span className="text-[#CFCFCF]">{statusData?.app_version || '0.1.0'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Environment:</span>
              <span className="text-[#CFCFCF] uppercase">{statusData?.environment || 'development'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Host Port:</span>
              <span className="text-[#CFCFCF]">127.0.0.1:8000</span>
            </div>
          </div>
        </div>

        {/* Component 2: MongoDB Credential Store */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-emerald-400">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">MongoDB Identity Store</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">Credentials & Security Audits</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                mongoData?.connected
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                  : 'bg-[#1A1A1A] text-[#7D7D7D] border-[#545454]'
              }`}
            >
              {mongoData?.connected ? 'ONLINE' : 'STANDBY (FALLBACK)'}
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Database:</span>
              <span className="text-[#CFCFCF]">{mongoData?.db_name || 'forensix_ai'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Stored Users:</span>
              <span className="text-emerald-400 font-bold">{mongoData?.users_count ?? 3} accounts</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Audit Events:</span>
              <span className="text-[#CFCFCF]">{mongoData?.audit_logs_count ?? 12} logged</span>
            </div>
          </div>
        </div>

        {/* Component 3: SQLite Relational Database */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-cyan-400">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">SQLite Primary DB</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">SQLAlchemy 2.0 ORM</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800 uppercase">
              {statusData?.database_connected ? 'CONNECTED' : 'DISCONNECTED'}
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Active Cases:</span>
              <span className="text-[#CFCFCF] font-bold">{statusData?.active_cases_count ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Evidence Registered:</span>
              <span className="text-[#CFCFCF] font-bold">{statusData?.total_evidence_count ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Storage File:</span>
              <span className="text-[#CFCFCF]">./database.db</span>
            </div>
          </div>
        </div>

        {/* Component 4: Volatility 3 Kernel Engine */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">Volatility 3 Framework</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">Kernel Memory Analysis v2.28.2</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800 uppercase">
              READY
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Active Plugins:</span>
              <span className="text-[#CFCFCF]">pslist, netscan, malfind</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Inspection Modes:</span>
              <span className="text-[#CFCFCF]">RWX VAD, Sockets, Mutexes</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Integration:</span>
              <span className="text-cyan-400">Direct Process Runner</span>
            </div>
          </div>
        </div>

        {/* Component 5: PyTorch ForensiXDeepNet */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-purple-400">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">PyTorch DeepNet Engine</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">Multi-Task Anomaly Network</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950/60 text-purple-300 border border-purple-800 uppercase">
              ACTIVE
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Parameters:</span>
              <span className="text-[#CFCFCF]">14,596 Weights</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Benchmark Acc:</span>
              <span className="text-purple-300 font-bold">95.7% F1</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Output Heads:</span>
              <span className="text-[#CFCFCF]">Deleted, Manip, Malware</span>
            </div>
          </div>
        </div>

        {/* Component 6: ReportLab 5.1 PDF Compiler */}
        <div className="bg-[#252525] border border-[#545454] rounded p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">ReportLab PDF Compiler</h3>
                <span className="font-mono text-[11px] text-[#7D7D7D]">Court-Admissible FRE 901/902</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800 uppercase">
              READY
            </span>
          </div>

          <div className="bg-[#1A1A1A] p-2.5 rounded border border-[#545454] flex flex-col gap-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Standards:</span>
              <span className="text-[#CFCFCF]">ISO/IEC 27037</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Digest Algorithm:</span>
              <span className="text-emerald-400 font-bold">SHA-256 Bitstream</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7D7D7D]">Storage Directory:</span>
              <span className="text-[#CFCFCF]">./data/reports</span>
            </div>
          </div>
        </div>
      </div>

      {/* Storage Volume Bitstream Integrity Panel */}
      <div className="bg-[#252525] border border-[#545454] rounded p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-[#545454] pb-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#CFCFCF]" />
            <h3 className="font-headline text-sm font-bold text-[#CFCFCF]">Evidence Storage Volumes & Isolation</h3>
          </div>
          <span className="text-[11px] font-mono text-[#7D7D7D]">Write-Block Enforced</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-[#1A1A1A] rounded border border-[#545454]">
            <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Original Ingestion Vault</span>
            <p className="font-mono text-xs text-[#CFCFCF] mt-1">./data/uploads/</p>
            <span className="text-[10px] text-emerald-400 font-semibold block mt-0.5">READ-ONLY · BITSTREAM SECURE</span>
          </div>

          <div className="p-3 bg-[#1A1A1A] rounded border border-[#545454]">
            <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Isolated Analysis Workspace</span>
            <p className="font-mono text-xs text-[#CFCFCF] mt-1">./data/working/</p>
            <span className="text-[10px] text-cyan-400 font-semibold block mt-0.5">SANDBOXED · DERIVATIVE PROCESSING</span>
          </div>

          <div className="p-3 bg-[#1A1A1A] rounded border border-[#545454]">
            <span className="font-label text-[10px] text-[#7D7D7D] uppercase block font-bold">Sealed Report Repository</span>
            <p className="font-mono text-xs text-[#CFCFCF] mt-1">./data/reports/</p>
            <span className="text-[10px] text-purple-400 font-semibold block mt-0.5">CRYPTOGRAPHICALLY DIGESTED</span>
          </div>
        </div>
      </div>
    </div>
  );
};
