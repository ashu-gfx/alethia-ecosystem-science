import React, { useState } from 'react';
import { X, CheckCircle2, ChevronRight } from 'lucide-react';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
}

const FOCUS_OPTIONS = [
  'Ecosystem-Level Accounting',
  'Biodiversity Baseline & Monitoring',
  'Soil Carbon & Biomass Verification',
  'CSRD / TNFD Enterprise Reporting',
];

export const ContactModal: React.FC<ContactModalProps> = ({ open, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [focus, setFocus] = useState(FOCUS_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    if (!name.trim() || !company.trim() || !emailValid) {
      setError('Please enter your full name, organization, and a valid work email address.');
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setError(null);
    setName('');
    setEmail('');
    setCompany('');
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#02050c]/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alethia-contact-title"
    >
      <div className="relative w-full max-w-lg bg-[#070d1d] border border-white/15 rounded-md p-6 md:p-8 shadow-2xl">
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-white rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff]"
          aria-label="Close contact dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {!submitted ? (
          <>
            <div className="inline-block px-2 py-0.5 rounded-[3px] bg-[#1472ff] text-[10px] font-semibold tracking-[0.14em] uppercase text-white">
              Enterprise Inquiry
            </div>
            <h2 id="alethia-contact-title" className="text-2xl font-medium tracking-tight text-white mt-3">
              Connect with Alethia Science &amp; Strategy
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              Schedule a briefing with our ecological measurement and compliance engineering team.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dr. Elena Vance"
                    className="w-full px-3.5 py-2.5 bg-[#030712] border border-white/14 rounded text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1472ff]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="contact-org" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Organization
                  </label>
                  <input
                    id="contact-org"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Meridian Timber Group"
                    className="w-full px-3.5 py-2.5 bg-[#030712] border border-white/14 rounded text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1472ff]"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Work Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elena.vance@organization.com"
                  className="w-full px-3.5 py-2.5 bg-[#030712] border border-white/14 rounded text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1472ff]"
                  required
                />
              </div>

              <div>
                <label htmlFor="contact-focus" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Primary Focus
                </label>
                <select
                  id="contact-focus"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#030712] border border-white/14 rounded text-sm text-white focus:outline-none focus:border-[#1472ff]"
                >
                  {FOCUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="contact-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Land Area or Reporting Scope (Optional)
                </label>
                <textarea
                  id="contact-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share target biomes, acreage, or audit timeline..."
                  className="w-full px-3.5 py-2.5 bg-[#030712] border border-white/14 rounded text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1472ff]"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-400" role="alert">
                  {error}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2.5 pl-4 pr-2.5 py-2.5 bg-[#1472ff] hover:bg-[#247fff] rounded text-xs font-semibold tracking-[0.12em] uppercase text-white transition-colors cursor-pointer"
                >
                  <span>Request Briefing</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="py-6 text-center">
            <CheckCircle2 className="w-11 h-11 text-[#3b8cff] mx-auto" />
            <h3 className="text-xl font-medium text-white mt-4">Briefing Request Received</h3>
            <p className="text-sm text-slate-300 mt-2 max-w-sm mx-auto leading-relaxed">
              Thank you, {name}. Our environmental intelligence specialists will reach out to{' '}
              <span className="text-white font-medium">{email}</span> regarding{' '}
              <span className="text-white font-medium">{focus}</span>.
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="mt-6 px-5 py-2.5 bg-[#1472ff] hover:bg-[#247fff] rounded text-xs font-semibold tracking-[0.12em] uppercase text-white transition-colors cursor-pointer"
            >
              Return to Experience
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
