import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, X, Flag, CheckCircle2 } from 'lucide-react';
import { useCase } from '../../context/CaseContext';
import { useAuth } from '../../context/AuthContext';
import { createSuspicion, fetchEvidenceList } from '../../api/client';
import { SuspicionType, SuspicionSeverity } from '../../types/forensics';

interface AddSuspicionModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedEvidenceId?: string;
  defaultCaseId?: string;
}

export const AddSuspicionModal: React.FC<AddSuspicionModalProps> = ({
  isOpen,
  onClose,
  preselectedEvidenceId,
  defaultCaseId,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeCase, allCases, setActiveCaseId } = useCase();

  const [caseId, setCaseId] = useState<string>(defaultCaseId || activeCase?.id || (allCases[0]?.id ?? ''));
  const [title, setTitle] = useState('');
  const [suspicionType, setSuspicionType] = useState<SuspicionType>('TIMESTAMP_MANIPULATION');
  const [severity, setSeverity] = useState<SuspicionSeverity>('HIGH');
  const [evidenceId, setEvidenceId] = useState<string>(preselectedEvidenceId || '');
  const [description, setDescription] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch evidence for selected case
  const { data: evidenceItems = [] } = useQuery({
    queryKey: ['caseEvidence', caseId],
    queryFn: () => fetchEvidenceList(caseId),
    enabled: !!caseId,
  });

  const mutation = useMutation({
    mutationFn: () =>
      createSuspicion(caseId, {
        title: title.trim(),
        suspicion_type: suspicionType,
        severity,
        description: description.trim(),
        evidence_id: evidenceId || undefined,
        flagged_by: user?.full_name || user?.username || 'Lead Examiner',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
      queryClient.invalidateQueries({ queryKey: ['caseSuspicions', caseId] });
      queryClient.invalidateQueries({ queryKey: ['suspicionSummary'] });
      onClose();
      // Reset form
      setTitle('');
      setDescription('');
      setEvidenceId('');
      setErrorMessage(null);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Failed to record suspicion');
    },
  });

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseId) {
      setErrorMessage('Please select an active investigation case.');
      return;
    }
    if (!title.trim()) {
      setErrorMessage('Please provide a descriptive title for this suspicion.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Please provide the analytical reasoning and observed indicators.');
      return;
    }
    setErrorMessage(null);
    mutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-none">
      <div className="w-full max-w-xl bg-midnight-navy border border-outline rounded shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="h-14 px-5 border-b border-outline flex items-center justify-between bg-dark-slate">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-sm bg-warning-container text-on-warning-container border border-warning-amber flex items-center justify-center">
              <Flag className="w-4 h-4 text-warning-amber" />
            </div>
            <div>
              <h3 className="font-headline text-title-md text-forensic-white">Flag Suspicion for Review</h3>
              <p className="text-[11px] text-muted-gray">Classify hypothesis before establishing formal finding</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-sm text-muted-gray hover:text-forensic-white hover:bg-slate-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-5 flex-1 overflow-y-auto flex flex-col gap-4 text-xs font-body">
          {errorMessage && (
            <div className="p-3 rounded-sm bg-error-container text-on-error-container border border-critical-red flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-critical-red shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Case Selector */}
          <div>
            <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
              Target Investigation Case <span className="text-critical-red">*</span>
            </label>
            <select
              value={caseId}
              onChange={(e) => {
                setCaseId(e.target.value);
                if (activeCase?.id !== e.target.value) {
                  setActiveCaseId(e.target.value);
                }
              }}
              className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
            >
              {allCases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.case_number} — {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
              Suspicion Title <span className="text-critical-red">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Timestamp regression on critical DLL file"
              className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
            />
          </div>

          {/* Type & Severity Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                Suspicion Category
              </label>
              <select
                value={suspicionType}
                onChange={(e) => setSuspicionType(e.target.value as SuspicionType)}
                className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
              >
                <option value="TIMESTAMP_MANIPULATION">Timestamp Manipulation</option>
                <option value="UNUSUAL_PORT_ACTIVITY">Unusual Port Activity</option>
                <option value="DELETED_FILE_TRACE">Deleted File Trace</option>
                <option value="PROCESS_HOLLOWING">Process Hollowing / Injection</option>
                <option value="UNAUTHORIZED_LOGIN">Unauthorized Cloud Login</option>
                <option value="LATERAL_MOVEMENT">Lateral Movement</option>
                <option value="ANTI_FORENSIC_INDICATOR">Anti-Forensic Indicator</option>
                <option value="OTHER">Other Anomaly</option>
              </select>
            </div>

            <div>
              <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                Severity Assessment
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SuspicionSeverity)}
                className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
              >
                <option value="LOW">Low (Informational)</option>
                <option value="MEDIUM">Medium (Anomalous)</option>
                <option value="HIGH">High (Strong Suspicion)</option>
                <option value="CRITICAL">Critical (Urgent Review Required)</option>
              </select>
            </div>
          </div>

          {/* Related Evidence Item (Optional) */}
          <div>
            <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
              Related Evidence Item (Optional)
            </label>
            <select
              value={evidenceId}
              onChange={(e) => setEvidenceId(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none font-mono text-mono-sm"
            >
              <option value="">None / Multiple Evidence Sources</option>
              {evidenceItems.map((evi) => (
                <option key={evi.id} value={evi.id}>
                  {evi.evidence_number || evi.id.slice(0, 8)} — {evi.filename} ({evi.file_type})
                </option>
              ))}
            </select>
          </div>

          {/* Description & Analytical Rationale */}
          <div>
            <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
              Investigator Rationale & Indicators <span className="text-critical-red">*</span>
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe why this artifact appears suspicious, discrepancies between timestamps, or deviations from normal baseline behavior..."
              className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none font-body text-body-sm resize-none"
            />
          </div>

          {/* Scientific Disclaimer */}
          <div className="p-3 rounded-sm bg-dark-slate border border-outline flex items-start gap-2 text-muted-gray text-[11px] leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-cyan-accent shrink-0 mt-0.5" />
            <span>
              Flagging an item places it in the <strong>Review Queue</strong> under classification <span className="text-warning-amber font-mono font-semibold">SUSPICIOUS</span>. It will not be marked as an authoritative finding until verified and converted by the examiner.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 border-t border-outline flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm bg-dark-slate border border-outline text-light-gray hover:bg-slate-elevated hover:text-forensic-white font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-warning-amber text-black hover:bg-amber-400 font-label text-label-md font-semibold transition-colors disabled:opacity-50"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{mutation.isPending ? 'Flagging...' : 'Add to Review Queue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
