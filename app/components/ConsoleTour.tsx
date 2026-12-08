'use client';

import { useEffect, useState } from 'react';
import { X } from '@phosphor-icons/react';

export interface TourStep {
  id: string;
  target: string; // CSS selector for anchored element
  title: string;
  body: string;
  onEnter?: () => void;
}

interface Props {
  steps: TourStep[];
  open: boolean;
  onClose: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Ref/selector-anchored guided tour built on Hamur's TourStep architecture:
 * walks through steps one at a time, highlights the target with a crisp
 * spotlight ring, supports Esc / Arrow keys, and adapts to Light & Dark tokens.
 */
export function ConsoleTour({ steps, open, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const step = steps[index];

  useEffect(() => {
    if (!open) {
      setIndex(0);
      return;
    }
    step?.onEnter?.();
  }, [open, index, step]);

  useEffect(() => {
    if (!open || !step) return;

    const measure = () => {
      const el = document.querySelector(step.target);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({
        top: Math.max(8, r.top - 6),
        left: Math.max(8, r.left - 6),
        width: r.width + 12,
        height: r.height + 12,
      });
    };

    const raf = window.requestAnimationFrame(() => {
      const el = document.querySelector(step.target);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      window.setTimeout(measure, 120);
    });

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, index, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (index < steps.length - 1) setIndex((i) => i + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft' && index > 0) setIndex((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, steps.length, onClose]);

  if (!open || !step) return null;

  const isLast = index === steps.length - 1;
  const popWidth = 320;
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;

  let popTop = 100;
  let popLeft = Math.max(16, (vw - popWidth) / 2);

  if (rect) {
    const spaceBelow = vh - (rect.top + rect.height);
    if (spaceBelow >= 210) {
      popTop = rect.top + rect.height + 14;
      popLeft = Math.min(Math.max(16, rect.left), vw - popWidth - 16);
    } else if (rect.top >= 210) {
      popTop = Math.max(16, rect.top - 188);
      popLeft = Math.min(Math.max(16, rect.left), vw - popWidth - 16);
    } else {
      popTop = Math.max(16, Math.min(rect.top, vh - 210));
      popLeft =
        rect.left + rect.width + popWidth + 24 < vw
          ? rect.left + rect.width + 14
          : Math.max(16, rect.left - popWidth - 14);
    }
  }

  return (
    <div className="cx-tour-layer" role="dialog" aria-modal="false" aria-label={step.title}>
      <div className="cx-tour-backdrop" onClick={onClose} aria-hidden="true" />
      {rect && (
        <div
          className="cx-tour-spotlight"
          aria-hidden="true"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
        />
      )}
      <div
        className="cx-tour-card"
        style={{ top: `${popTop}px`, left: `${popLeft}px`, width: `${popWidth}px` }}
      >
        <div className="cx-tour-head">
          <span className="cx-tour-count tabular">
            {index + 1} / {steps.length}
          </span>
          <button
            type="button"
            className="cx-tour-close"
            onClick={onClose}
            aria-label="Close walkthrough"
          >
            <X size={14} weight="regular" aria-hidden="true" />
          </button>
        </div>
        <h3 className="cx-tour-title">{step.title}</h3>
        <p className="cx-tour-body">{step.body}</p>
        <div className="cx-tour-actions">
          <button type="button" className="cx-tour-skip" onClick={onClose}>
            Skip
          </button>
          <div className="cx-tour-nav">
            {index > 0 && (
              <button
                type="button"
                className="cx-btn cx-btn--ghost cx-btn--small"
                onClick={() => setIndex((i) => i - 1)}
              >
                Back
              </button>
            )}
            <button
              type="button"
              className="cx-btn cx-btn--primary cx-btn--small"
              onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
