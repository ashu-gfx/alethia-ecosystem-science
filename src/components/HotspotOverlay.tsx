import React, { useState, useRef, useImperativeHandle, forwardRef } from 'react';
import { X, ArrowUpRight } from 'lucide-react';
import type { ProjectedHotspot } from '../three/AlethiaSceneManager';

export interface HotspotOverlayHandle {
  updatePositions: (hotspots: ProjectedHotspot[]) => void;
}

interface HotspotOverlayProps {
  onOpenContact: () => void;
}

interface StaticPinMeta {
  id: string;
  scene: 'hero' | 'macro';
  code?: string;
  title: string;
  subtitle?: string;
  metric: string;
  detail: string;
}

const PIN_METADATA: StaticPinMeta[] = [
  {
    id: 'impact',
    scene: 'hero',
    title: 'IMPACT',
    subtitle: 'Ecosystem Baseline',
    metric: '98.4% Verification Confidence',
    detail:
      'High-resolution biodiversity and soil carbon baselines verified against peer-reviewed ecological models.',
  },
  {
    id: 'experience',
    scene: 'hero',
    title: 'EXPERIENCE',
    subtitle: 'Field-to-Ledger Telemetry',
    metric: '14.2M Data Points / km²',
    detail:
      'Continuous multi-spectral remote sensing fused with in-situ botanical sampling and immutable audit trails.',
  },
  {
    id: 'provenance',
    scene: 'hero',
    title: 'PROVENANCE',
    subtitle: 'On-Chain Integrity',
    metric: 'ISO 14064 Compliant',
    detail:
      'Cryptographic provenance links raw ecological field observations directly to enterprise compliance reporting.',
  },
  {
    id: 'biodiversity',
    scene: 'macro',
    code: '01',
    title: 'BIODIVERSITY INDEX',
    metric: '94.2 Species Richness Score',
    detail:
      'Canopy structure, vascular fern density, and micro-habitat health quantified via multispectral telemetry.',
  },
  {
    id: 'carbon',
    scene: 'macro',
    code: '02',
    title: 'SOIL & MOSS CARBON',
    metric: '18.6 tCO₂e / ha / yr',
    detail:
      'Direct bryophyte biomass & mineral soil carbon flux verified against longitudinal core samples.',
  },
  {
    id: 'ledger',
    scene: 'macro',
    code: '03',
    title: 'VERIFIABLE LEDGER',
    metric: 'Audit-Ready Assurance',
    detail:
      'Cryptographically signed ecological measurements anchored on-chain for CSRD, TNFD, and ESG disclosure.',
  },
];

export const HotspotOverlay = forwardRef<HotspotOverlayHandle, HotspotOverlayProps>(
  ({ onOpenContact }, ref) => {
    const pinRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const [activePinId, setActivePinId] = useState<string | null>(null);

    useImperativeHandle(ref, () => ({
      updatePositions: (hotspots: ProjectedHotspot[]) => {
        const seen = new Set<string>();
        for (const h of hotspots) {
          seen.add(h.id);
          const el = pinRefs.current[h.id];
          if (!el) continue;
          if (h.visible) {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px, 0)`;
          } else {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          }
        }
        for (const meta of PIN_METADATA) {
          if (!seen.has(meta.id)) {
            const el = pinRefs.current[meta.id];
            if (el) {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            }
          }
        }
      },
    }));

    const activePin = PIN_METADATA.find((p) => p.id === activePinId) || null;

    return (
      <>
        <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden" aria-hidden="false">
          {PIN_METADATA.map((pin) => {
            const isSelected = activePinId === pin.id;
            return (
              <div
                key={pin.id}
                ref={(el) => {
                  pinRefs.current[pin.id] = el;
                }}
                style={{ opacity: 0, pointerEvents: 'none', transform: 'translate3d(-999px, -999px, 0)' }}
                className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300"
              >
                <button
                  type="button"
                  onClick={() => setActivePinId(isSelected ? null : pin.id)}
                  className="group flex items-center gap-2.5 cursor-pointer focus-visible:outline-none"
                  aria-label={`Inspect ${pin.title}`}
                >
                  {/* Crisp spatial anchor node (no pulsing dots) */}
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center border transition-transform duration-200 group-hover:scale-110 ${
                      isSelected
                        ? 'bg-[#1472ff] border-white'
                        : 'bg-[#050a18]/90 border-white/75 group-hover:border-[#3b8cff]'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white" />
                  </span>

                  {/* Floating dark callout tag matching video 00:01 & 00:06 */}
                  <span className="px-2.5 py-1 rounded bg-[#050b1a]/92 border border-white/15 text-left shadow-lg group-hover:border-[#3b8cff]/65 transition-colors whitespace-nowrap">
                    <span className="block text-[10px] font-semibold tracking-[0.14em] uppercase text-white leading-tight">
                      {pin.code ? `${pin.code} / ${pin.title}` : pin.title}
                    </span>
                    <span className="block text-[10px] text-[#7bb7ff] leading-tight mt-0.5">
                      {pin.subtitle || pin.metric}
                    </span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Selected Hotspot Inspection Card */}
        {activePin && (
          <div className="fixed bottom-6 left-6 md:left-10 z-30 w-[min(360px,calc(100vw-3rem))] bg-[#060c1d]/96 border border-white/16 rounded-md p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] font-mono-tech tracking-[0.14em] uppercase text-[#5ea4ff]">
                  {activePin.code ? `Telemetry Node ${activePin.code}` : 'Spatial Telemetry Node'}
                </div>
                <h4 className="text-base font-semibold text-white mt-1">{activePin.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setActivePinId(null)}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                aria-label="Close telemetry card"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 text-sm font-semibold font-mono-tech text-[#7ec0ff]">
              {activePin.metric}
            </div>
            <p className="mt-2 text-xs text-slate-300 leading-relaxed">{activePin.detail}</p>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setActivePinId(null);
                  onOpenContact();
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase text-[#6eb2ff] hover:text-white transition-colors cursor-pointer"
              >
                <span>Request Sample Dataset</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </>
    );
  }
);

HotspotOverlay.displayName = 'HotspotOverlay';
