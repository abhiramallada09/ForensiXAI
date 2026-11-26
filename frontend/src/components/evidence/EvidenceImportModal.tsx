import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  X,
  Upload,
  Files,
  FolderUp,
  Disc,
  FileCode,
  Cpu,
  Cloud,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCase } from '../../context/CaseContext';
import { uploadEvidenceFile, uploadEvidenceBatch } from '../../api/client';
import { EvidenceItem } from '../../types/forensics';

interface EvidenceImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'individual' | 'multiple' | 'folder' | 'forensic_image' | 'logs' | 'memory' | 'cloud';
  caseId?: string;
  onUploadComplete?: () => void;
}

type TabType = 'individual' | 'multiple' | 'folder' | 'forensic_image' | 'logs' | 'memory' | 'cloud';

export const EvidenceImportModal: React.FC<EvidenceImportModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'individual',
  caseId: initialCaseId,
  onUploadComplete,
}) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { activeCase, allCases, setActiveCaseId } = useCase();

  const [activeTab, setActiveTab] = useState<TabType>(defaultTab);
  const [caseId, setCaseId] = useState<string>(initialCaseId || activeCase?.id || (allCases[0]?.id ?? ''));
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [filePaths, setFilePaths] = useState<Record<string, string>>({});
  const [fileType, setFileType] = useState<string>('Disk and Storage');
  const [notes, setNotes] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'hashing' | 'success' | 'error'>('idle');
  const [uploadResults, setUploadResults] = useState<EvidenceItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSelectedFiles([]);
    setFilePaths({});
    setErrorMessage(null);
    setUploadStatus('idle');

    switch (tab) {
      case 'individual':
      case 'multiple':
        setFileType('Disk and Storage');
        break;
      case 'folder':
        setFileType('Auto');
        break;
      case 'forensic_image':
        setFileType('Forensic Image');
        break;
      case 'logs':
        setFileType('System Log');
        break;
      case 'memory':
        setFileType('Memory Image');
        break;
      default:
        setFileType('File');
    }
  };

  const handleFilesSelected = (files: FileList | null, isFolder = false) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    setSelectedFiles(fileArray);

    if (isFolder) {
      const paths: Record<string, string> = {};
      fileArray.forEach((f, idx) => {
        const relPath = (f as any).webkitRelativePath || f.name;
        paths[String(idx)] = relPath;
      });
      setFilePaths(paths);
    } else {
      setFilePaths({});
    }
    setUploadStatus('idle');
    setErrorMessage(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files, false);
    }
  };

  const handleUpload = async () => {
    if (!caseId) {
      setErrorMessage('Please select an active target case.');
      return;
    }
    if (selectedFiles.length === 0) {
      setErrorMessage('Please select one or more evidence files to ingest.');
      return;
    }

    try {
      setUploadStatus('uploading');
      setErrorMessage(null);

      let results: EvidenceItem[] = [];

      if (selectedFiles.length === 1 && Object.keys(filePaths).length === 0) {
        setUploadStatus('hashing');
        const single = await uploadEvidenceFile(caseId, selectedFiles[0], fileType, notes);
        results = [single];
      } else {
        setUploadStatus('hashing');
        const pathsJson = Object.keys(filePaths).length > 0 ? JSON.stringify(filePaths) : undefined;
        results = await uploadEvidenceBatch(caseId, selectedFiles, fileType, pathsJson, notes);
      }

      setUploadResults(results);
      setUploadStatus('success');
      if (onUploadComplete) onUploadComplete();
      queryClient.invalidateQueries({ queryKey: ['evidence'] });
      queryClient.invalidateQueries({ queryKey: ['caseEvidence', caseId] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      queryClient.invalidateQueries({ queryKey: ['systemStatus'] });
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    } catch (err: any) {
      setUploadStatus('error');
      setErrorMessage(err.message || 'Evidence ingestion failed');
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-none">
      <div className="w-full max-w-4xl bg-midnight-navy border border-outline rounded shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="h-14 px-6 border-b border-outline flex items-center justify-between bg-dark-slate">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-sm bg-primary-container border border-secondary-blue flex items-center justify-center text-cyan-accent">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-headline text-title-md text-forensic-white">Evidence Ingestion Workspace</h3>
              <p className="text-[11px] text-muted-gray">Secure, read-only evidence preservation (FRE 901/902)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-sm text-muted-gray hover:text-forensic-white hover:bg-slate-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ingestion Mode Tabs */}
        <div className="flex border-b border-outline bg-midnight-navy px-4 overflow-x-auto text-xs font-label">
          <button
            type="button"
            onClick={() => handleTabChange('individual')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'individual'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Single File</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('multiple')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'multiple'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <Files className="w-3.5 h-3.5" />
            <span>Multiple Files</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('folder')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'folder'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <FolderUp className="w-3.5 h-3.5" />
            <span>Folder Preservation</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('forensic_image')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'forensic_image'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <Disc className="w-3.5 h-3.5" />
            <span>Forensic Image (.raw/.E01)</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('logs')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'logs'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>Log Files (.evtx/.log)</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('memory')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'memory'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Memory Capture (.dmp/.vmem)</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('cloud')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              activeTab === 'cloud'
                ? 'border-cyan-accent text-forensic-white bg-dark-slate/40'
                : 'border-transparent text-muted-gray hover:text-forensic-white'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Cloud Evidence</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex-1 overflow-y-auto flex flex-col gap-5 text-xs font-body">
          {activeTab === 'cloud' ? (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-sm bg-dark-slate border border-outline flex items-center justify-center text-cyan-accent">
                <Cloud className="w-6 h-6" />
              </div>
              <h4 className="font-headline text-headline-md text-forensic-white">Cloud Evidence Acquisition</h4>
              <p className="text-muted-gray max-w-md text-center text-xs">
                To ingest real-time audit trails, storage buckets, or cloud virtual machine snapshots from AWS, Microsoft Azure, or Google Cloud Platform, use the Cloud Sources integration hub.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/cloud');
                }}
                className="mt-2 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold transition-colors"
              >
                Go to Cloud Sources Console →
              </button>
            </div>
          ) : uploadStatus === 'success' ? (
            /* Success Summary View */
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-sm bg-success-container/30 border border-success-green flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-success-green shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-title text-title-sm text-forensic-white font-semibold">
                    Successfully Ingested {uploadResults.length} Evidence {uploadResults.length === 1 ? 'Item' : 'Items'}
                  </h4>
                  <p className="text-muted-gray text-xs mt-0.5">
                    Files streamed directly into cryptographic isolation vault. Cryptographic hashes registered and Chain of Custody ledger appended.
                  </p>
                </div>
              </div>

              {/* Ingested Items Table */}
              <div className="border border-outline rounded overflow-x-auto bg-dark-slate">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-midnight-navy border-b border-outline">
                    <tr>
                      <th className="px-3 py-2 font-label text-label-sm text-muted-gray uppercase">Evidence #</th>
                      <th className="px-3 py-2 font-label text-label-sm text-muted-gray uppercase">Filename</th>
                      <th className="px-3 py-2 font-label text-label-sm text-muted-gray uppercase">Type</th>
                      <th className="px-3 py-2 font-label text-label-sm text-muted-gray uppercase">Size</th>
                      <th className="px-3 py-2 font-label text-label-sm text-muted-gray uppercase">SHA-256 Digest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline">
                    {uploadResults.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-elevated">
                        <td className="px-3 py-2 font-mono text-cyan-accent whitespace-nowrap">{item.evidence_number}</td>
                        <td className="px-3 py-2 text-forensic-white max-w-xs truncate">{item.filename}</td>
                        <td className="px-3 py-2 text-light-gray whitespace-nowrap">{item.file_type}</td>
                        <td className="px-3 py-2 font-mono text-muted-gray whitespace-nowrap">{item.readable_size}</td>
                        <td className="px-3 py-2 font-mono text-muted-gray text-[11px] truncate max-w-[180px]">{item.sha256}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFiles([]);
                    setUploadResults([]);
                    setUploadStatus('idle');
                  }}
                  className="px-4 py-2 rounded-sm bg-dark-slate border border-outline text-light-gray hover:bg-slate-elevated font-label text-label-md"
                >
                  Ingest More Evidence
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* Upload Configuration Form */
            <>
              {errorMessage && (
                <div className="p-3 rounded-sm bg-error-container text-on-error-container border border-critical-red flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-critical-red shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Case & Category Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                    Target Case <span className="text-critical-red">*</span>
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

                <div>
                  <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                    Forensic Evidence Category
                  </label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white focus:border-cyan-accent focus:outline-none"
                  >
                    <option value="Auto">Auto-Detect from File Header & Extension</option>
                    <option value="Disk and Storage">Disk and Storage (Image / Volume)</option>
                    <option value="Forensic Image">Forensic Image (.raw, .dd, .img, .E01)</option>
                    <option value="Memory Image">Memory Image (RAM Dump, .vmem, .dmp)</option>
                    <option value="System Log">System Log (.evtx, Syslog, Auth logs)</option>
                    <option value="Application Log">Application Log (Web / Database)</option>
                    <option value="Cloud Log">Cloud Log (CloudTrail, Azure Activity, GCP)</option>
                    <option value="Network Evidence">Network Evidence (PCAP, NetFlow)</option>
                    <option value="File">General File</option>
                    <option value="Other">Other Artifact</option>
                  </select>
                </div>
              </div>

              {/* Drag and Drop Upload Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded p-6 text-center flex flex-col items-center justify-center gap-3 transition-colors ${
                  isDragging
                    ? 'border-cyan-accent bg-dark-slate'
                    : 'border-outline hover:border-muted-gray bg-midnight-navy'
                }`}
              >
                <div className="w-10 h-10 rounded-sm bg-dark-slate border border-outline flex items-center justify-center text-cyan-accent">
                  {activeTab === 'folder' ? <FolderUp className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
                </div>

                <div className="flex flex-col gap-1 text-center">
                  <p className="font-title text-title-sm text-forensic-white">
                    {activeTab === 'folder'
                      ? 'Select an entire evidence directory to preserve file tree'
                      : 'Drag & drop forensic evidence files here, or browse local disk'}
                  </p>
                  <p className="text-muted-gray text-xs">
                    {activeTab === 'folder'
                      ? 'Directory hierarchy, filenames, and relative paths will be preserved in evidence metadata'
                      : 'Accepted: .raw, .dd, .E01, .mem, .dmp, .vmem, .evtx, .log, .json, .csv, .pcap (Max 1000MB)'}
                  </p>
                </div>

                <div className="flex items-center gap-2 mt-1">
                  {activeTab === 'folder' ? (
                    <button
                      type="button"
                      onClick={() => folderInputRef.current?.click()}
                      className="px-4 py-2 rounded-sm bg-dark-slate border border-outline-strong text-forensic-white hover:bg-slate-elevated font-label text-label-md"
                    >
                      Browse Directory...
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-sm bg-dark-slate border border-outline-strong text-forensic-white hover:bg-slate-elevated font-label text-label-md"
                    >
                      Browse Files...
                    </button>
                  )}
                </div>

                {/* Hidden File Inputs */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple={activeTab !== 'individual'}
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files, false)}
                />

                <input
                  ref={folderInputRef}
                  type="file"
                  // @ts-ignore - webkitdirectory is standard in Chromium/Firefox/Safari
                  webkitdirectory=""
                  directory=""
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files, true)}
                />
              </div>

              {/* Selected Files Staging List */}
              {selectedFiles.length > 0 && (
                <div className="border border-outline rounded bg-dark-slate p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-label text-label-sm text-muted-gray uppercase pb-1 border-b border-outline">
                    <span>Staged Evidence Files ({selectedFiles.length})</span>
                    <span>Total Size: {formatBytes(selectedFiles.reduce((acc, f) => acc + f.size, 0))}</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-outline">
                    {selectedFiles.map((file, idx) => (
                      <div key={idx} className="py-1.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 truncate pr-2">
                          <FileText className="w-3.5 h-3.5 text-cyan-accent shrink-0" />
                          <span className="text-forensic-white truncate">
                            {filePaths[String(idx)] || file.name}
                          </span>
                        </div>
                        <span className="font-mono text-muted-gray shrink-0">{formatBytes(file.size)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Investigator Acquisition Notes */}
              <div>
                <label className="block font-label text-label-sm text-muted-gray uppercase mb-1.5">
                  Investigator Acquisition Notes & Custody Description
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Acquired from server DC-01 volume shadow copy during incident triage"
                  className="w-full px-3 py-2 rounded-sm bg-dark-slate border border-outline text-forensic-white placeholder-muted-gray focus:border-cyan-accent focus:outline-none"
                />
              </div>

              {/* Legal Admissibility Notice */}
              <div className="p-3 rounded-sm bg-midnight-navy border border-outline flex items-start gap-2.5 text-muted-gray text-[11px] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-cyan-accent shrink-0 mt-0.5" />
                <span>
                  <strong>Federal Rules of Evidence 901/902 Compliance:</strong> Evidence files are streamed to an isolated, read-only physical vault with write-protection enabled. SHA-256 and MD5 hashes are automatically calculated at ingress, cryptographically sealed, and registered in the Chain of Custody ledger.
                </span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-outline flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-sm bg-dark-slate border border-outline text-light-gray hover:bg-slate-elevated hover:text-forensic-white font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={selectedFiles.length === 0 || uploadStatus === 'uploading' || uploadStatus === 'hashing'}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-container font-label text-label-md font-semibold transition-colors disabled:opacity-50"
                >
                  {uploadStatus === 'uploading' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Streaming Files...</span>
                    </>
                  ) : uploadStatus === 'hashing' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Computing SHA-256 Hashes...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Ingest Evidence ({selectedFiles.length})</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
