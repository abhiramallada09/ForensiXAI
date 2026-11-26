import React from 'react';
import { EvidenceClassification } from '../../types/forensics';

interface EvidenceBadgeProps {
  classification: EvidenceClassification;
  confidence?: number;
  className?: string;
}

export const EvidenceBadge: React.FC<EvidenceBadgeProps> = ({
  classification,
  confidence,
  className = '',
}) => {
  const config = {
    OBSERVED: {
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-400',
      border: 'border-emerald-500/30',
      dot: 'bg-emerald-400',
      label: 'Observed Evidence',
    },
    CORRELATED: {
      bg: 'bg-cyan-500/10',
      text: 'text-cyan-300',
      border: 'border-cyan-500/30',
      dot: 'bg-cyan-400',
      label: 'Correlated Evidence',
    },
    RECONSTRUCTED: {
      bg: 'bg-purple-500/10',
      text: 'text-purple-300',
      border: 'border-purple-500/30',
      dot: 'bg-purple-400',
      label: 'Reconstructed Artifact',
    },
    SUSPICIOUS: {
      bg: 'bg-rose-500/10',
      text: 'text-rose-400',
      border: 'border-rose-500/30',
      dot: 'bg-rose-400',
      label: 'Suspicious Anomaly',
    },
    UNKNOWN: {
      bg: 'bg-[#545454]/20',
      text: 'text-[#CFCFCF]',
      border: 'border-[#545454]',
      dot: 'bg-[#7D7D7D]',
      label: 'Unknown / Inconclusive',
    },
  }[classification] || {
    bg: 'bg-[#545454]/20',
    text: 'text-[#CFCFCF]',
    border: 'border-[#545454]',
    dot: 'bg-[#7D7D7D]',
    label: 'Standard Classification',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.bg} ${config.text} ${config.border} ${className}`}
      title={`${config.label} - Forensic standard categorization`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      <span>{classification}</span>
      {confidence !== undefined && (
        <span className="opacity-75 font-mono ml-0.5">({Math.round(confidence)}%)</span>
      )}
    </span>
  );
};
