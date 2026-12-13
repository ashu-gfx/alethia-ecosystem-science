import React from 'react';

export interface ChapterItem {
  id: string;
  label: string;
  progress: number;
}

export const CHAPTERS: ChapterItem[] = [
  { id: 'hero', label: '01 Ecosystem', progress: 0.0 },
  { id: 'vision', label: '02 Our Vision', progress: 0.36 },
  { id: 'macro', label: '03 Field Telemetry', progress: 0.74 },
  { id: 'solutions', label: '04 Accounting', progress: 0.96 },
];

interface SectionRailProps {
  activeChapter: number;
  onJump: (progress: number) => void;
}

export const SectionRail: React.FC<SectionRailProps> = ({ activeChapter, onJump }) => {
  return (
    <aside
      className="fixed right-5 md:right-8 top-1/2 -translate-y-1/2 z-30 hidden sm:flex flex-col items-end gap-3.5"
      aria-label="Story chapters"
    >
      {CHAPTERS.map((ch, idx) => {
        const isActive = idx === activeChapter;
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => onJump(ch.progress)}
            className="group flex items-center gap-2.5 cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff] rounded-sm"
            aria-label={`Jump to ${ch.label}`}
            aria-current={isActive ? 'step' : undefined}
          >
            <span
              className={`text-[10px] font-mono-tech tracking-[0.14em] uppercase transition-all duration-200 ${
                isActive
                  ? 'text-white opacity-100 translate-x-0'
                  : 'text-slate-400 opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0'
              }`}
            >
              {ch.label}
            </span>
            <span
              className={`block h-[2px] transition-all duration-300 rounded-full ${
                isActive ? 'w-7 bg-[#1472ff]' : 'w-3 bg-white/30 group-hover:w-5 group-hover:bg-white/65'
              }`}
            />
          </button>
        );
      })}
    </aside>
  );
};
