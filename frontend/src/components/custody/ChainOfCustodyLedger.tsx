import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  RefreshCw,
  Hash,
  Clock,
  User,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Stamp,
  Copy,
  Check,
} from 'lucide-react';
import { fetchCustodyLogs, verifyCustodyChain } from '../../api/client';
import type { CustodyLogItem, CustodyVerificationResult } from '../../types/forensics';

interface Props {
  caseId: string;
}

export const ChainOfCustodyLedger: React.FC<Props> = ({ caseId }) => {
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data: logs = [], isLoading, error } = useQuery<CustodyLogItem[]>({
    queryKey: ['custody-logs', caseId],
    queryFn: () => fetchCustodyLogs(caseId),
    enabled: !!caseId,
  });

  const verifyMutation = useMutation<CustodyVerificationResult>({
    mutationFn: () => verifyCustodyChain(caseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custody-logs', caseId] });
    },
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CASE_INITIALIZATION':
        return 'bg-dark-slate text-cyan-accent border-outline';
      case 'EVIDENCE_INGESTION':
        return 'bg-primary-container text-on-primary-container border-secondary-blue';
      case 'INTEGRITY_VERIFICATION':
        return 'bg-success-container text-on-success-container border-success-green';
      case 'CLOUD_AUDIT_STREAM_SYNC':
        return 'bg-dark-slate text-cyan-accent border-cyan-accent';
      case 'REPORT_GENERATION':
      case 'REPORT_EXPORT':
        return 'bg-warning-container text-on-warning-container border-warning-amber';
      default:
        return 'bg-dark-slate text-muted-gray border-outline';
    }
  };

  return (
    <div className="bg-midnight-navy rounded border border-outline overflow-hidden text-forensic-white font-body">
      {/* Header Banner */}
      <div className="p-5 bg-dark-slate flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <Stamp className="w-5 h-5 text-success-green" />
            <h2 className="text-base font-headline font-semibold text-forensic-white">
              Cryptographic Chain of Custody Ledger
            </h2>
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-midnight-navy text-success-green border border-success-green font-mono">
              FRE 902(11) / 902(14)
            </span>
          </div>
          <p className="text-xs text-muted-gray max-w-2xl leading-relaxed">
            Immutable evidentiary audit trail complying with Federal Rules of Evidence and NIST SP 800-86.
            Every custody action, file ingestion, and report export is sealed with an HMAC-SHA256 cryptographic signature.
          </p>
        </div>

        <button
          onClick={() => verifyMutation.mutate()}
          disabled={verifyMutation.isPending || logs.length === 0}
          className="flex items-center gap-2 px-3.5 py-2 bg-primary text-on-primary hover:bg-primary-container rounded-sm text-xs font-label font-semibold transition-colors disabled:opacity-50 whitespace-nowrap self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${verifyMutation.isPending ? 'animate-spin' : ''}`} />
          <span>Verify Tamper Seals</span>
        </button>
      </div>

      {/* Verification Result Banner */}
      {verifyMutation.data && (
        <div
          className={`px-5 py-3 border-b text-xs flex items-center justify-between transition-all ${
            verifyMutation.data.is_intact
              ? 'bg-success-container/30 border-success-green text-forensic-white'
              : 'bg-error-container border-critical-red text-on-error-container'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {verifyMutation.data.is_intact ? (
              <ShieldCheck className="w-4 h-4 text-success-green shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-critical-red shrink-0" />
            )}
            <div>
              <span className="font-semibold">
                {verifyMutation.data.is_intact
                  ? 'EVIDENTIARY INTEGRITY CERTIFIED: All Cryptographic Tamper Seals Intact'
                  : 'INTEGRITY ALERT: Tamper Seal Discrepancy Detected'}
              </span>
              <span className="ml-2 text-muted-gray text-[11px]">
                ({verifyMutation.data.verified_count}/{verifyMutation.data.total_records} seals verified against vault key)
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-midnight-navy border border-outline text-light-gray">
            {verifyMutation.data.fre_rule}
          </span>
        </div>
      )}

      {/* Content */}
      <div className="p-5">
        {isLoading ? (
          <div className="py-12 text-center text-muted-gray space-y-2">
            <RefreshCw className="w-6 h-6 mx-auto text-cyan-accent animate-spin" />
            <div className="text-xs">Verifying and loading custody records...</div>
          </div>
        ) : error ? (
          <div className="p-3 bg-error-container text-on-error-container rounded-sm text-xs border border-critical-red flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-critical-red" />
            <span>Failed to load Chain of Custody records for this investigation.</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-muted-gray space-y-2">
            <FileCheck2 className="w-8 h-8 mx-auto text-muted-gray/50" />
            <div className="text-xs font-semibold text-light-gray">No Chain of Custody entries recorded yet.</div>
            <p className="text-[11px] text-muted-gray max-w-sm mx-auto">
              Uploading evidence, running cloud sync, or compiling reports automatically creates tamper-sealed audit records.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-outline rounded-sm bg-dark-slate">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-outline text-[10px] uppercase font-label font-semibold text-muted-gray tracking-wider bg-midnight-navy">
                  <th className="py-2.5 px-3.5">Timestamp (UTC)</th>
                  <th className="py-2.5 px-3.5">Custody Action</th>
                  <th className="py-2.5 px-3.5">Examiner</th>
                  <th className="py-2.5 px-3.5">Evidence SHA-256</th>
                  <th className="py-2.5 px-3.5">Details & Scope</th>
                  <th className="py-2.5 px-3.5 text-right">HMAC Tamper Seal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-elevated transition-colors group">
                    <td className="py-2.5 px-3.5 text-light-gray font-mono text-[11px] whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-muted-gray" />
                        <span>{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold border uppercase tracking-wider ${getActionBadge(log.action)}`}>
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </td>

                    <td className="py-2.5 px-3.5 font-medium text-forensic-white whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-muted-gray" />
                        <span>{log.performed_by}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3.5 font-mono text-[11px] text-cyan-accent whitespace-nowrap">
                      {log.evidence_hash ? (
                        <div className="flex items-center gap-1.5">
                          <Hash className="w-3 h-3 text-muted-gray" />
                          <span>{log.evidence_hash.slice(0, 12)}...{log.evidence_hash.slice(-6)}</span>
                          <button
                            onClick={() => handleCopy(log.evidence_hash!, log.id)}
                            className="opacity-0 group-hover:opacity-100 text-muted-gray hover:text-cyan-accent transition-opacity p-0.5"
                            title="Copy full SHA-256"
                          >
                            {copiedId === log.id ? <Check className="w-3 h-3 text-success-green" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted-gray italic">N/A</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3.5 text-light-gray max-w-xs truncate text-[11px]">
                      {log.details || 'Standard forensic event logged.'}
                    </td>

                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-midnight-navy text-success-green rounded-sm font-mono text-[10px] border border-outline">
                        <Lock className="w-2.5 h-2.5 text-success-green" />
                        <span>{log.tamper_seal_signature.slice(0, 8)}...</span>
                        <CheckCircle2 className="w-3 h-3 text-success-green" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Legal Footer Note */}
      <div className="p-3.5 bg-dark-slate border-t border-outline flex items-center justify-between text-[11px] text-muted-gray">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-success-green" />
          <span>Compliant with NIST SP 800-86 Guide to Integrating Forensic Techniques into Incident Response</span>
        </div>
        <span className="font-mono text-muted-gray">Total Custody Records: {logs.length}</span>
      </div>
    </div>
  );
};
