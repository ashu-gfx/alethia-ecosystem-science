import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';

export interface NavJumpTarget {
  label: string;
  description: string;
  progress: number;
}

interface DropdownGroup {
  id: 'solutions' | 'tech' | 'resources';
  label: string;
  items: NavJumpTarget[];
}

const NAV_DROPDOWNS: DropdownGroup[] = [
  {
    id: 'solutions',
    label: 'SOLUTIONS',
    items: [
      {
        label: 'Ecosystem-Level Accounting',
        description: 'Translate ecological telemetry into audit-ready corporate metrics.',
        progress: 0.74,
      },
      {
        label: 'Biodiversity Baseline & Monitoring',
        description: 'High-resolution species density and habitat health quantification.',
        progress: 0.12,
      },
      {
        label: 'Soil & Biomass Carbon Ledger',
        description: 'Direct physical verification backed by longitudinal core models.',
        progress: 0.94,
      },
    ],
  },
  {
    id: 'tech',
    label: 'OUR TECH',
    items: [
      {
        label: 'Multi-Spectral Field Telemetry',
        description: 'Fusing satellite, drone LiDAR, and ground sensor arrays.',
        progress: 0.36,
      },
      {
        label: 'Cryptographic Provenance',
        description: 'Immutable blockchain audit trails from biosphere to balance sheet.',
        progress: 0.74,
      },
    ],
  },
  {
    id: 'resources',
    label: 'RESOURCES',
    items: [
      {
        label: 'CSRD & TNFD Framework Brief',
        description: 'Compliance architecture for enterprise sustainability teams.',
        progress: 0.94,
      },
      {
        label: 'Scientific Methodology',
        description: 'Peer-reviewed protocols behind Alethia environmental intelligence.',
        progress: 0.36,
      },
    ],
  },
];

interface NavbarProps {
  onJumpToProgress: (progress: number) => void;
  onOpenContact: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onJumpToProgress, onOpenContact }) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleSelectItem = (progress: number) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onJumpToProgress(progress);
  };

  return (
    <header
      ref={navRef}
      className="fixed top-0 left-0 right-0 z-40 px-6 md:px-10 py-5 flex items-center justify-between gap-8 bg-gradient-to-b from-[#03060f]/90 via-[#03060f]/45 to-transparent"
    >
      {/* Zone 1: Brand Wordmark */}
      <button
        type="button"
        onClick={() => handleSelectItem(0)}
        className="flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff] rounded-sm"
        aria-label="Alethia Home"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M14 2L24.5 8V20L14 26L3.5 20V8L14 2Z"
            stroke="white"
            strokeWidth="1.6"
            fill="rgba(20, 114, 255, 0.14)"
          />
          <path d="M14 2V14M14 14L24.5 8M14 14L3.5 8M14 14V26" stroke="white" strokeWidth="1.3" />
          <path d="M14 7.5L19.5 10.7V17.3L14 20.5L8.5 17.3V10.7L14 7.5Z" fill="white" fillOpacity="0.88" />
        </svg>
        <span className="text-[21px] font-semibold tracking-[-0.03em] leading-none">alethia</span>
      </button>

      {/* Zone 2: Primary Single-Line Navigation */}
      <nav className="hidden lg:flex items-center gap-8 relative" aria-label="Main navigation">
        {NAV_DROPDOWNS.slice(0, 2).map((group) => {
          const isOpen = openMenu === group.id;
          return (
            <div key={group.id} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : group.id)}
                className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] uppercase text-white/85 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff] rounded-sm"
                aria-expanded={isOpen}
              >
                <span>{group.label}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#3b8cff]' : 'opacity-70'}`}
                />
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full mt-3 w-80 bg-[#070d1c] border border-white/12 rounded-md p-2 shadow-2xl">
                  {group.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleSelectItem(item.progress)}
                      className="w-full text-left px-3.5 py-2.5 rounded hover:bg-white/6 transition-colors cursor-pointer group"
                    >
                      <div className="text-xs font-semibold text-white group-hover:text-[#5ca2ff] transition-colors">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {item.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => handleSelectItem(0.36)}
          className="text-[11px] font-medium tracking-[0.14em] uppercase text-white/85 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff] rounded-sm"
        >
          COMPANY
        </button>

        {NAV_DROPDOWNS.slice(2).map((group) => {
          const isOpen = openMenu === group.id;
          return (
            <div key={group.id} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : group.id)}
                className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] uppercase text-white/85 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff] rounded-sm"
                aria-expanded={isOpen}
              >
                <span>{group.label}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#3b8cff]' : 'opacity-70'}`}
                />
              </button>

              {isOpen && (
                <div className="absolute right-0 top-full mt-3 w-80 bg-[#070d1c] border border-white/12 rounded-md p-2 shadow-2xl">
                  {group.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleSelectItem(item.progress)}
                      className="w-full text-left px-3.5 py-2.5 rounded hover:bg-white/6 transition-colors cursor-pointer group"
                    >
                      <div className="text-xs font-semibold text-white group-hover:text-[#5ca2ff] transition-colors">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {item.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Zone 3: Primary CTA Button (matches video's LET'S TALK + blue square arrow badge) */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenContact}
          className="inline-flex items-center gap-3 pl-4 pr-2 py-2 bg-[#070d1c]/95 hover:bg-[#0d162d] border border-white/14 hover:border-[#1472ff]/70 rounded text-[11px] font-semibold tracking-[0.12em] uppercase text-white transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff]"
        >
          <span>LET&apos;S TALK</span>
          <span className="w-5 h-5 rounded-[3px] bg-[#1472ff] flex items-center justify-center">
            <ChevronRight className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="lg:hidden p-2 text-white/85 hover:text-white border border-white/14 rounded bg-[#070d1c]/95 cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-4 top-[72px] bg-[#070d1c] border border-white/15 rounded-md p-4 shadow-2xl space-y-3">
          <button
            type="button"
            onClick={() => handleSelectItem(0)}
            className="block w-full text-left px-3 py-2 text-xs font-medium tracking-wider uppercase text-white/90 hover:bg-white/6 rounded"
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => handleSelectItem(0.36)}
            className="block w-full text-left px-3 py-2 text-xs font-medium tracking-wider uppercase text-white/90 hover:bg-white/6 rounded"
          >
            Our Vision &amp; Tech
          </button>
          <button
            type="button"
            onClick={() => handleSelectItem(0.74)}
            className="block w-full text-left px-3 py-2 text-xs font-medium tracking-wider uppercase text-white/90 hover:bg-white/6 rounded"
          >
            Ecosystem Accounting
          </button>
          <button
            type="button"
            onClick={() => handleSelectItem(0.94)}
            className="block w-full text-left px-3 py-2 text-xs font-medium tracking-wider uppercase text-white/90 hover:bg-white/6 rounded"
          >
            Solutions &amp; Contact
          </button>
        </div>
      )}
    </header>
  );
};
