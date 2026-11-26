import React from 'react';
import { Shield, BookOpen, Cpu, Award } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl text-[#CFCFCF]">
      <div className="bg-[#252525] rounded-sm p-8 border border-[#545454] shadow-2xl space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-sm bg-[#1A1A1A] border border-[#545454] flex items-center justify-center text-[#CFCFCF]">
            <Shield className="w-5 h-5 text-[#CFCFCF]" />
          </div>
          <div>
            <h2 className="text-xl font-headline font-bold text-[#CFCFCF] tracking-tight">ForensiX AI</h2>
            <p className="text-xs text-[#7D7D7D] font-mono uppercase tracking-wider">
              AI-Assisted Memory Forensics and Evidence Reconstruction Platform
            </p>
          </div>
        </div>

        <div className="border-t border-[#545454] pt-4 space-y-2.5">
          <h3 className="text-xs font-mono font-bold text-[#7D7D7D] uppercase tracking-wider">
            Official Academic Research Title
          </h3>
          <p className="text-xs font-mono text-[#CFCFCF] leading-relaxed bg-[#1A1A1A] p-4 rounded-sm border border-[#545454]">
            Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="bg-[#1A1A1A] p-4 rounded-sm border border-[#545454] space-y-2">
            <BookOpen className="w-4 h-4 text-[#CFCFCF]" />
            <h4 className="text-xs font-bold text-[#CFCFCF]">Academic Objective</h4>
            <p className="text-[11px] text-[#7D7D7D] leading-relaxed">
              Advancing DFIR methodology through verifiable deep learning, volatile artifact carving, and multi-source timestamp correlation.
            </p>
          </div>

          <div className="bg-[#1A1A1A] p-4 rounded-sm border border-[#545454] space-y-2">
            <Cpu className="w-4 h-4 text-[#CFCFCF]" />
            <h4 className="text-xs font-bold text-[#CFCFCF]">Forensic Integrity</h4>
            <p className="text-[11px] text-[#7D7D7D] leading-relaxed">
              Cryptographically verified SHA-256 evidence vaults with strict distinction between observed artifacts and probabilistic reconstructions.
            </p>
          </div>

          <div className="bg-[#1A1A1A] p-4 rounded-sm border border-[#545454] space-y-2">
            <Award className="w-4 h-4 text-[#CFCFCF]" />
            <h4 className="text-xs font-bold text-[#CFCFCF]">Lead Investigator</h4>
            <p className="text-[11px] text-[#7D7D7D] leading-relaxed">
              A. Abhiram — Final Year Digital Forensics Research Project.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
