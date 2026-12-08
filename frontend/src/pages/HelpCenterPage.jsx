import React from 'react';
import { Headphones, Lock, MapPin, ShieldCheck } from 'lucide-react';

const FAQS = [
  {
    q: 'How does Lost & Found Detective match lost and found items?',
    a: 'When you submit a report, our Image Intelligence Agent analyzes photos via Gemini Vision and our Matching Agent computes a weighted confidence score using visual attributes (30%), semantic description (25%), item characteristics (20%), campus location proximity (15%), and timestamp compatibility (10%).',
  },
  {
    q: 'Why do found item reports require confidential details?',
    a: 'Private identifying details (such as items inside a wallet, lockscreen wallpapers, or hidden engravings) are never displayed publicly. Only our Ownership Verification Agent uses them to generate challenge questions that verify the true owner.',
  },
  {
    q: 'How do safe campus handovers work?',
    a: 'After ownership verification passes, the Recovery Coordination Agent recommends a safe campus handover desk (e.g., Central Library Front Desk or Campus Security Office). Contact details are only released after administrator approval.',
  },
  {
    q: 'What happens if verification answers are uncertain?',
    a: 'Partial matches are automatically routed to Admin Review so a campus security administrator can inspect the evidence and approve or reject the claim.',
  },
];

export default function HelpCenterPage() {
  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
          <Headphones className="w-6 h-6 text-[#FF6500]" />
          Help Center
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Guidance on reporting lost or found items, ownership verification, and safe handovers.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { icon: Lock, title: 'Private Verification', desc: 'Confidential finder clues stay hidden from public listings.' },
          { icon: MapPin, title: 'Safe Campus Hubs', desc: 'Handovers are scheduled at staffed security or library desks.' },
          { icon: ShieldCheck, title: 'Admin Oversight', desc: 'Disputed claims and handovers are reviewed by campus admins.' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="saas-card p-5 space-y-2">
              <div className="w-9 h-9 rounded-lg bg-orange-50 text-[#FF6500] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-[#1F2937]">{card.title}</h2>
              <p className="text-xs text-[#64748B]">{card.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        {FAQS.map((item) => (
          <div key={item.q} className="saas-card p-5 space-y-1.5">
            <h3 className="text-sm font-bold text-[#1F2937]">{item.q}</h3>
            <p className="text-xs text-[#64748B] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
