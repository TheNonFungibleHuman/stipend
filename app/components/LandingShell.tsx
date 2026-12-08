'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

/**
 * Motion engine for the landing page only. Lenis and ScrollTrigger are never
 * mounted on /app or /start — those routes keep native scrolling.
 */
export function LandingShell({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
        const tick = (time: number) => lenis.raf(time * 1000);
        let alive = true;

        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);

        document.fonts.ready.then(() => {
          if (alive) ScrollTrigger.refresh();
        });

        // Hero backdrop parallax inside the 114% overscan wrapper.
        gsap.fromTo(
          '.hero-backdrop-img',
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: '.hero-section',
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          },
        );

        // Non-blocking intro: never locks the hero behind opacity.
        gsap.fromTo('.hero-intro', { y: 12 }, { y: 0, duration: 0.5, ease: 'power2.out' });

        // Tagline word-by-word scrub. Never dims below AA-large contrast
        // (≈3.4:1 on the stone ground), so mid-scrub words stay legible.
        gsap.fromTo(
          '.tagline-word',
          { opacity: 0.5 },
          {
            opacity: 1,
            stagger: 0.08,
            ease: 'none',
            scrollTrigger: {
              trigger: '.tagline-section',
              start: 'top 75%',
              end: 'bottom 55%',
              scrub: 0.4,
            },
          },
        );

        // Four-vendor receipt enters once, never pins.
        gsap.from('.receipt-row', {
          y: 16,
          opacity: 0,
          duration: 0.55,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.receipt-ledger',
            start: 'top 72%',
            once: true,
          },
        });

        return () => {
          alive = false;
          gsap.ticker.remove(tick);
          lenis.destroy();
          gsap.ticker.lagSmoothing(500, 33);

          // Lenis strips its own classes on destroy; sweep anyway so an
          // interrupted remount can never leave <html> classed as smooth.
          for (const className of Array.from(document.documentElement.classList)) {
            if (className === 'lenis' || className.startsWith('lenis-')) {
              document.documentElement.classList.remove(className);
            }
          }
        };
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return <div ref={rootRef}>{children}</div>;
}
