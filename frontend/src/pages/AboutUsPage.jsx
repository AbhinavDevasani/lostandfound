import React from 'react';
import { BellRing, Eye, GitMerge, Handshake, Info, Lock } from 'lucide-react';

const AGENTS = [
  { name: 'Image Intelligence Agent', icon: Eye, desc: 'Extracts structured object attributes and visual markers from uploaded photos.' },
  { name: 'Intelligent Matching Agent', icon: GitMerge, desc: 'Finds category-filtered candidates using weighted visual, semantic, location, and time scoring.' },
  { name: 'Ownership Verification Agent', icon: Lock, desc: 'Generates non-leaking challenge questions from confidential finder records and evaluates answers.' },
  { name: 'Notification Agent', icon: BellRing, desc: 'Delivers real-time Socket.IO alerts for matches, verifications, and handover updates.' },
  { name: 'Recovery Coordination Agent', icon: Handshake, desc: 'Suggests safe campus handover hubs and manages administrator-approved returns.' },
];

export default function AboutUsPage() {
  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="saas-card p-6 sm:p-8 space-y-3">
        <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
          <Info className="w-6 h-6 text-[#FF6500]" />
          About Lost &amp; Found Detective
        </h1>
        <p className="text-sm text-[#64748B] leading-relaxed">
          Lost &amp; Found Detective is an AI-powered autonomous recovery platform built for campuses,
          institutions, and large events. By coordinating five specialized backend AI agents, it eliminates
          fragmented lost-and-found spreadsheets and ensures belongings return safely to their rightful owners.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {AGENTS.map((a) => {
          const Icon = a.icon;
          return (
            <div key={a.name} className="saas-card p-5 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-50 text-[#FF6500] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-[#1F2937]">{a.name}</h2>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">{a.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
