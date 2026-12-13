/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ChevronRight, ArrowUpRight, ShieldCheck, Layers, Database } from 'lucide-react';
import { AlethiaSceneManager } from './three/AlethiaSceneManager';
import { Navbar } from './components/Navbar';
import { HotspotOverlay, type HotspotOverlayHandle } from './components/HotspotOverlay';
import { ContactModal } from './components/ContactModal';
import { SectionRail } from './components/SectionRail';

gsap.registerPlugin(ScrollTrigger);

export function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const hotspotOverlayRef = useRef<HotspotOverlayHandle>(null);

  const chapter1Ref = useRef<HTMLDivElement>(null);
  const chapter2Ref = useRef<HTMLDivElement>(null);
  const chapter3Ref = useRef<HTMLDivElement>(null);
  const chapter4Ref = useRef<HTMLDivElement>(null);
  const scrollPromptRef = useRef<HTMLDivElement>(null);

  const sceneManagerRef = useRef<AlethiaSceneManager | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [contactOpen, setContactOpen] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [webglLost, setWebglLost] = useState(false);

  const jumpToProgress = useCallback((targetProgress: number) => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const targetY = maxScroll * Math.min(1, Math.max(0, targetProgress));

    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.4 });
    } else {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const trackEl = scrollTrackRef.current;
    if (!mountEl || !trackEl) return;

    // 1. Initialize Three.js Scene Manager once inside isolated ref container
    const manager = new AlethiaSceneManager({
      container: mountEl,
      onHotspotsUpdate: (projected) => {
        hotspotOverlayRef.current?.updatePositions(projected);
      },
      onContextStatus: (lost) => {
        setWebglLost(lost);
      },
    });
    sceneManagerRef.current = manager;

    // 2. Initialize Lenis smooth scroll synced with GSAP ScrollTrigger
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0.1 : 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !prefersReducedMotion,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const lenisTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(lenisTick);
    gsap.ticker.lagSmoothing(0);

    // 3. GSAP ScrollTrigger Master Choreography
    const ctx = gsap.context(() => {
      // Master Scroll Progress -> Three.js Scene & Active Chapter Rail
      ScrollTrigger.create({
        trigger: trackEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          manager.setScrollProgress(p);

          if (p < 0.24) setActiveChapter(0);
          else if (p < 0.57) setActiveChapter(1);
          else if (p < 0.87) setActiveChapter(2);
          else setActiveChapter(3);
        },
      });

      // Chapter 1 (Hero): Visible on load, fades & drifts upward cleanly on scroll
      if (chapter1Ref.current) {
        gsap.fromTo(
          chapter1Ref.current,
          { opacity: 1, y: 0 },
          {
            opacity: 0,
            y: -48,
            ease: 'power2.in',
            scrollTrigger: {
              trigger: trackEl,
              start: '4% top',
              end: '19% top',
              scrub: true,
            },
          }
        );
      }

      if (scrollPromptRef.current) {
        gsap.fromTo(
          scrollPromptRef.current,
          { opacity: 1 },
          {
            opacity: 0,
            scrollTrigger: {
              trigger: trackEl,
              start: '1% top',
              end: '8% top',
              scrub: true,
            },
          }
        );
      }

      // Chapter 2 ("OUR VISION — From Data Chaos..."): Enters centered over rotating rock, fades out into portal dive
      if (chapter2Ref.current) {
        const tl2 = gsap.timeline({
          scrollTrigger: {
            trigger: trackEl,
            start: '23% top',
            end: '54% top',
            scrub: true,
          },
        });
        tl2
          .fromTo(
            chapter2Ref.current,
            { opacity: 0, y: 36, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power2.out' }
          )
          .to(chapter2Ref.current, { opacity: 1, y: 0, scale: 1, duration: 0.36 })
          .to(chapter2Ref.current, {
            opacity: 0,
            y: -28,
            scale: 1.06,
            duration: 0.32,
            ease: 'power2.in',
          });
      }

      // Chapter 3 (Macro Ecosystem): Enters smoothly after portal handoff
      if (chapter3Ref.current) {
        const tl3 = gsap.timeline({
          scrollTrigger: {
            trigger: trackEl,
            start: '60% top',
            end: '89% top',
            scrub: true,
          },
        });
        tl3
          .fromTo(
            chapter3Ref.current,
            { opacity: 0, y: 28 },
            { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
          )
          .to(chapter3Ref.current, { opacity: 1, y: 0, duration: 0.5 })
          .to(chapter3Ref.current, { opacity: 0, y: -32, duration: 0.25, ease: 'power2.in' });
      }

      // Chapter 4 (Final Platform Summary & Footer): Rises cleanly into view at bottom
      if (chapter4Ref.current) {
        gsap.fromTo(
          chapter4Ref.current,
          { opacity: 0, y: 56 },
          {
            opacity: 1,
            y: 0,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: trackEl,
              start: '86% top',
              end: '97% top',
              scrub: true,
            },
          }
        );
      }
    });

    return () => {
      ctx.revert();
      gsap.ticker.remove(lenisTick);
      lenis.destroy();
      lenisRef.current = null;
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  return (
    <div className="relative bg-[#03060f] text-white min-h-screen">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Graceful WebGL Fallback Backdrop */}
      {webglLost && (
        <div className="fixed inset-0 z-0 bg-gradient-to-b from-[#04091a] via-[#06122e] to-[#03060f] flex items-center justify-center pointer-events-none">
          <div className="text-center px-6">
            <p className="text-sm font-mono-tech uppercase tracking-widest text-[#63a6ff]">
              3D Renderer Paused
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Content remains fully accessible while graphics context restores.
            </p>
          </div>
        </div>
      )}

      {/* Top Navigation Contract */}
      <Navbar
        onJumpToProgress={jumpToProgress}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Live 3D-Projected Spatial Hotspot Pins */}
      <HotspotOverlay
        ref={hotspotOverlayRef}
        onOpenContact={() => setContactOpen(true)}
      />

      {/* Right-Edge Chapter Navigation Rail */}
      <SectionRail activeChapter={activeChapter} onJump={jumpToProgress} />

      {/* Pinned Semantic Story Layers Synchronized with ScrollTrigger */}
      <div className="fixed inset-0 z-10 pointer-events-none">
        {/* CHAPTER 1: Hero (00:00 - 00:01) */}
        <section
          ref={chapter1Ref}
          className="absolute inset-0 flex flex-col justify-between px-6 md:px-12 lg:px-16 pt-28 pb-10 md:pb-12"
          aria-label="Hero"
        >
          <div className="my-auto max-w-2xl pointer-events-auto">
            <h1 className="text-[clamp(2.35rem,5.2vw,4.35rem)] font-medium leading-[1.03] tracking-[-0.03em] text-white text-balance">
              Where Ecosystem Science and Enterprise Strategy Meet
            </h1>

            <div className="mt-7">
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center gap-3.5 pl-5 pr-2.5 py-2.5 bg-[#050a18]/92 hover:bg-[#0d1832] border border-white/18 hover:border-[#1472ff] rounded text-[11px] font-semibold tracking-[0.14em] uppercase text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1472ff]"
              >
                <span>LET&apos;S TALK</span>
                <span className="w-6 h-6 rounded-[3px] bg-[#1472ff] flex items-center justify-center">
                  <ChevronRight className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-end justify-between gap-6">
            <div className="max-w-sm pointer-events-auto">
              <p className="text-sm md:text-[15px] font-medium text-white leading-snug">
                Know your impact—precisely.
              </p>
              <p className="text-sm md:text-[15px] text-slate-300/90 leading-relaxed mt-1">
                End-to-end environmental intelligence powered by science, blockchain, and transparent data you can trust.
              </p>
            </div>

            <div
              ref={scrollPromptRef}
              className="hidden sm:flex items-center gap-2.5 text-xs text-slate-300/85 pointer-events-auto"
            >
              <span className="w-4 h-6 rounded-full border border-white/35 flex items-start justify-center pt-1">
                <span className="w-0.5 h-1.5 rounded-full bg-white/80" />
              </span>
              <span className="tracking-wide">Scroll to discover</span>
            </div>
          </div>
        </section>

        {/* CHAPTER 2: Our Vision Centered Over Rotating Boulder (00:03) */}
        <section
          ref={chapter2Ref}
          style={{ opacity: 0 }}
          className="absolute inset-0 flex items-center justify-center px-6 text-center"
          aria-label="Our Vision"
        >
          <div className="max-w-2xl">
            <span className="inline-block px-2.5 py-1 rounded-[3px] bg-[#1472ff] text-[10px] font-semibold tracking-[0.16em] uppercase text-white shadow-lg">
              OUR VISION
            </span>
            <h2 className="mt-4 text-[clamp(2.1rem,4.5vw,3.65rem)] font-medium leading-[1.06] tracking-[-0.025em] text-white text-balance drop-shadow-[0_4px_24px_rgba(3,6,15,0.85)]">
              From Data Chaos to Science-Backed, Actionable Insights
            </h2>
            <p className="mt-4 text-sm md:text-base text-slate-200/95 max-w-md mx-auto leading-relaxed drop-shadow-[0_2px_12px_rgba(3,6,15,0.9)]">
              A Breakthrough in Environmental Measurement, Built for Commercial Use.
            </p>
          </div>
        </section>

        {/* CHAPTER 3: Macro Cobalt Fern & Moss Ecosystem (00:05 - 00:06) */}
        <section
          ref={chapter3Ref}
          style={{ opacity: 0 }}
          className="absolute inset-0 flex flex-col justify-between px-6 md:px-12 lg:px-16 pt-24 md:pt-28 pb-12"
          aria-label="Ecosystem-Level Accounting"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-3">
              <p className="text-[11px] font-medium tracking-[0.06em] text-slate-300 leading-relaxed">
                Real data.
                <br />
                Real ecosystems.
                <br />
                <span className="text-white font-semibold">Actionable Intelligence.</span>
              </p>
            </div>
            <div className="lg:col-span-8 lg:col-start-5">
              <h2 className="text-[clamp(1.35rem,2.5vw,2.15rem)] font-normal leading-[1.24] tracking-[-0.02em] text-white text-balance drop-shadow-[0_2px_18px_rgba(3,6,15,0.9)]">
                Our Ecosystem-Level Accounting Solutions translate complex scientific data into verifiable, compliance-ready metrics—so you can drive measurable results, not just reports.
              </h2>
            </div>
          </div>

          <div className="text-[11px] font-mono-tech tracking-[0.12em] uppercase text-slate-400/90">
            Select any spatial node to inspect verified field telemetry
          </div>
        </section>

        {/* CHAPTER 4: Solutions Summary & Conversion Footer */}
        <section
          ref={chapter4Ref}
          style={{ opacity: 0 }}
          className="absolute inset-x-0 bottom-0 px-6 md:px-12 lg:px-16 pb-8 pt-24 bg-gradient-to-t from-[#03060f] via-[#03060f]/92 to-transparent pointer-events-auto"
          aria-label="Solutions Overview"
        >
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
              <div className="bg-[#070d1c]/95 border border-white/12 rounded-md p-5 hover:border-[#1472ff]/60 transition-colors">
                <Layers className="w-4 h-4 text-[#4a96ff]" />
                <h3 className="text-sm font-semibold text-white mt-3">
                  01. Ecosystem-Level Accounting
                </h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Unified carbon, water, and biodiversity ledgers structured for enterprise balance sheets and CSRD/TNFD audits.
                </p>
              </div>

              <div className="bg-[#070d1c]/95 border border-white/12 rounded-md p-5 hover:border-[#1472ff]/60 transition-colors">
                <Database className="w-4 h-4 text-[#4a96ff]" />
                <h3 className="text-sm font-semibold text-white mt-3">
                  02. Multi-Spectral Field Telemetry
                </h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Continuous remote sensing calibrated with physical soil cores, LiDAR canopy scans, and ground sensor arrays.
                </p>
              </div>

              <div className="bg-[#070d1c]/95 border border-white/12 rounded-md p-5 hover:border-[#1472ff]/60 transition-colors">
                <ShieldCheck className="w-4 h-4 text-[#4a96ff]" />
                <h3 className="text-sm font-semibold text-white mt-3">
                  03. Immutable Audit Provenance
                </h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Cryptographic attestation links every reported metric back to timestamped primary scientific evidence.
                </p>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
                <span className="font-semibold text-white">alethia</span>
                <span aria-hidden="true">·</span>
                <span>Environmental Intelligence &amp; Enterprise Strategy</span>
                <span aria-hidden="true">·</span>
                <span>© 2026 Alethia Inc.</span>
              </div>

              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center gap-2.5 pl-4 pr-2.5 py-2 bg-[#1472ff] hover:bg-[#257fff] rounded text-[11px] font-semibold tracking-[0.12em] uppercase text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Schedule Enterprise Briefing</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Scroll Track Spacer Driving GSAP ScrollTrigger */}
      <div ref={scrollTrackRef} className="relative z-0 h-[520vh] w-full pointer-events-none" />

      {/* Enterprise Contact Modal */}
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}

export default App;
