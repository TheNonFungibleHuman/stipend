'use client';

import { useCallback, useRef, useState } from 'react';
import { usd } from '../types';

const PRICES = [
  { cents: 40_000, label: '$0.04', name: 'one search' },
  { cents: 600_000, label: '$0.60', name: 'a report' },
  { cents: 5_000_000, label: '$5.00', name: 'a plan' },
];

interface Outcome {
  ok: boolean;
  reason?: string;
  spentAfter?: number;
  dailyCap?: number;
}

/**
 * The hero is the product, not a picture of it.
 *
 * Turn the dial to pick a price, press pay, and the wallet service's own policy
 * function answers: it reads the demo agent's real per-call cap, real rolling
 * spend and real balance and returns the same decision it would return for a real
 * purchase. Nothing is signed on this page and no money moves, so the panel says
 * that instead of faking a settlement receipt.
 */
export function HeroDial() {
  const [index, setIndex] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number } | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);

  const price = PRICES[index];

  /**
   * The dial snaps one notch per 70px of travel and the price never rotates with
   * it: the readout sits outside the spinning face. Dragging used to accumulate
   * a free-floating angle, so the number appeared to jitter between values.
   */
  const step = useCallback((direction: number) => {
    setIndex((current) => (current + direction + PRICES.length) % PRICES.length);
    setOutcome(null);
  }, []);

  /**
   * Arrow keys turn the dial, but only while it has focus. They used to be bound
   * to the window, so pressing ← or → anywhere on the landing page silently
   * changed the price in the hero. A slider owns its keys only while focused.
   */
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
  };

  const onPointerDown = (event: React.PointerEvent) => {
    // Without this the browser starts a text selection and the drag fights it.
    event.preventDefault();
    drag.current = { x: event.clientX };
    try {
      dialRef.current?.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic pointers cannot be captured; the drag still works */
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return;
    const travel = event.clientX - drag.current.x;
    if (Math.abs(travel) < 48) return;
    step(travel > 0 ? 1 : -1);
    drag.current = { x: event.clientX };
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const pay = async () => {
    setBusy(true);
    setOutcome(null);
    try {
      const response = await fetch(`/api/policy/check?price=${price.cents}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) {
        setOutcome({ ok: false, reason: body.error ?? 'the policy check failed' });
      } else if (body.allowed) {
        setOutcome({
          ok: true,
          spentAfter: body.spentToday + price.cents,
          dailyCap: body.policy.dailyCap,
        });
      } else {
        setOutcome({ ok: false, reason: body.reason });
      }
    } catch {
      setOutcome({ ok: false, reason: 'could not reach the policy service' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="dialcard">
      <div className="dialcard__head">
        <span className="dialcard__label">Try the policy</span>
        <span className="dialcard__cap">cap $1.00 / call</span>
      </div>

      <div className="dialwrap">
        <div
          className={`dial${outcome ? (outcome.ok ? ' dial--paid' : ' dial--refused') : ''}`}
          ref={dialRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          role="slider"
          tabIndex={0}
          onKeyDown={onKeyDown}
          aria-label="Pick a price by turning the dial"
          aria-valuemin={0}
          aria-valuemax={PRICES.length - 1}
          aria-valuenow={index}
          aria-valuetext={price.label}
          style={{ transform: `rotate(${index * 120}deg)` }}
        >
          <span className="dial__face" aria-hidden="true" />
          <span className="dial__notch dial__notch--a" aria-hidden="true" />
          <span className="dial__notch dial__notch--b" aria-hidden="true" />
          <span className="dial__notch dial__notch--c" aria-hidden="true" />
          <span className="dial__pointer" aria-hidden="true" />
        </div>

        <span className="dial__readout" aria-hidden="true">
          <span className="dial__price" key={price.label}>
            {price.label}
          </span>
          <span className="dial__name">{price.name}</span>
        </span>
      </div>

      <p className="dialcard__hint">Drag to turn · focus it and ← → work too</p>

      <button className="key key--go dialcard__pay" onClick={() => void pay()} disabled={busy}>
        {busy ? 'Asking the policy…' : `Check ${price.label}`}
      </button>

      <div className="dialcard__slot" aria-live="polite">
        {busy && <span className="slot__coin" aria-hidden="true" />}
        {!busy && outcome?.ok && (
          <div className="receipt">
            <span className="receipt__stamp">Allowed</span>
            <span className="receipt__line">
              {price.label} fits · {usd(outcome.spentAfter ?? 0)} of {usd(outcome.dailyCap ?? 0)} today
            </span>
            <span className="receipt__line receipt__line--mono">policy checked · nothing signed</span>
          </div>
        )}
        {!busy && outcome && !outcome.ok && (
          <div className="receipt receipt--refused">
            <span className="receipt__stamp receipt__stamp--no">Refused</span>
            <span className="receipt__line">{outcome.reason}</span>
            <span className="receipt__line receipt__line--mono">no signature produced</span>
          </div>
        )}
        {!busy && !outcome && (
          <span className="slot__idle">Nothing is signed here. Press to run the policy.</span>
        )}
      </div>
    </aside>
  );
}
