'use client';

import { useEffect, useRef, useState } from 'react';
import { AmountInput } from './AmountInput';
import type { Policy } from '../types';
import { usd } from '../types';

interface Props {
  policy?: Policy;
  agentId?: string;
  onApply: (patch: { perCallCap?: number; dailyCap?: number }) => Promise<boolean>;
  readOnly?: boolean;
  /** A run is moving money: only the numeric editor waits, never the kill switch. */
  busy?: boolean;
  /** Lets the console lock its run triggers the moment spending is paused. */
  onPauseChange?: (paused: boolean) => void;
}

/** The pause floor the API accepts. $0.001 is below any real purchase. */
const PAUSE_CAP = 1_000;
/** The manual-edit floor: DESIGN's $0.01 minimum. The pause cap is the only value below it. */
const MIN_EDIT_CAP = 10_000;
const DEFAULT_CAP = 1_000_000;

export function LimitsEditor({
  policy,
  agentId,
  onApply,
  readOnly,
  busy = false,
  onPauseChange,
}: Props) {
  const [perCall, setPerCall] = useState(
    policy && policy.perCallCap > PAUSE_CAP ? policy.perCallCap : DEFAULT_CAP,
  );
  const [daily, setDaily] = useState(policy?.dailyCap ?? 5_000_000);
  const [paused, setPaused] = useState(Boolean(policy && policy.perCallCap <= PAUSE_CAP));
  const [saving, setSaving] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);
  const [perCallValid, setPerCallValid] = useState(true);
  const [dailyValid, setDailyValid] = useState(true);
  const priorCap = useRef<number | null>(null);
  const storageKey = agentId ? `stipend:priorCap:${agentId}` : null;

  /** Paused state survives a reload: remember the cap the user paused from. */
  const readPriorCap = (): number | null => {
    if (!storageKey) return null;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > PAUSE_CAP ? parsed : null;
    } catch {
      return null;
    }
  };

  const writePriorCap = (value: number | null) => {
    if (!storageKey) return;
    try {
      if (value && value > PAUSE_CAP) window.localStorage.setItem(storageKey, String(value));
      else window.localStorage.removeItem(storageKey);
    } catch {
      /* storage can be disabled; the in-memory value still works */
    }
  };

  useEffect(() => {
    if (!policy) return;
    const nowPaused = policy.perCallCap <= PAUSE_CAP;
    setPaused(nowPaused);
    onPauseChange?.(nowPaused);
    setDaily(policy.dailyCap);
    if (nowPaused) {
      const remembered = priorCap.current ?? readPriorCap();
      setPerCall(remembered ?? DEFAULT_CAP);
    } else {
      setPerCall(policy.perCallCap);
    }
    setValidation(null);
  }, [policy?.perCallCap, policy?.dailyCap, storageKey]);

  const dirty =
    !paused && (perCall !== policy?.perCallCap || daily !== policy?.dailyCap);

  const commit = async (next: { perCallCap: number; dailyCap: number }) => {
    if (next.perCallCap < MIN_EDIT_CAP) {
      setValidation('Cap must be >= $0.01');
      return;
    }
    if (next.dailyCap < MIN_EDIT_CAP) {
      setValidation('Daily limit must be >= $0.01');
      return;
    }
    setValidation(null);
    setSaving(true);
    try {
      await onApply(next);
    } finally {
      setSaving(false);
    }
  };

  const togglePause = async () => {
    if (readOnly || saving) return;
    const next = !paused;
    setSaving(true);
    setPaused(next);
    onPauseChange?.(next);
    try {
      if (next) {
        const keep =
          perCall > PAUSE_CAP ? perCall : priorCap.current ?? readPriorCap() ?? DEFAULT_CAP;
        priorCap.current = keep;
        writePriorCap(keep);
        const saved = await onApply({ perCallCap: PAUSE_CAP });
        if (!saved) {
          // The server did not pause: say so instead of showing a false switch.
          setPaused(false);
          onPauseChange?.(false);
        }
      } else {
        const restore =
          priorCap.current ?? readPriorCap() ?? DEFAULT_CAP;
        setPerCall(restore);
        const saved = await onApply({ perCallCap: restore });
        if (saved) {
          priorCap.current = null;
          writePriorCap(null);
        } else {
          setPaused(true);
          onPauseChange?.(true);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cx-limits">
      <div className="cx-pause">
        <div className="cx-pause-copy">
          <span className="cx-pause-title">Pause spending</span>
          <span className="cx-pause-note">
            {paused
              ? 'Run triggers are locked. Resume restores the previous cap.'
              : 'Sets the per-call cap to $0.001 so nothing can pass.'}
          </span>
        </div>
        <button
          type="button"
          className="cx-switch"
          role="switch"
          aria-checked={paused}
          aria-label="Pause spending"
          disabled={readOnly || saving}
          onClick={() => void togglePause()}
        />
      </div>

      <div className="cx-stack">
        <div className="cx-amount-cap" data-paused={paused ? 'true' : undefined}>
          <AmountInput
            id="cx-per-call"
            label={paused ? 'Per-call cap · paused ($0.001)' : 'Per-call cap'}
            value={paused ? PAUSE_CAP : perCall}
            onChange={(next) => {
              setPerCall(next);
              setValidation(null);
            }}
            onValidChange={setPerCallValid}
            quick={[100_000, 250_000, 1_000_000, 5_000_000]}
            disabled={readOnly || saving || paused || busy}
            errorText="Cap must be >= $0.01"
            hint={
              paused
                ? `Paused at $0.001. Resume to restore ${usd(perCall)}.`
                : 'A single purchase above this is refused before signing.'
            }
          />
        </div>

        <AmountInput
          id="cx-daily"
          label="Daily limit"
          value={daily}
          onChange={(next) => {
            setDaily(next);
            setValidation(null);
          }}
          onValidChange={setDailyValid}
          quick={[1_000_000, 5_000_000, 20_000_000, 100_000_000]}
          disabled={readOnly || saving || paused || busy}
          errorText="Daily limit must be >= $0.01"
          hint="Rolling 24 hours. When it is used up, the agent stops buying."
        />

        {validation && (
          <p className="cx-amount-error" role="alert">
            {validation}
          </p>
        )}

        <div className="cx-limits-foot">
          <button
            type="button"
            className="cx-btn cx-btn--primary cx-btn--small"
            disabled={
              !dirty || readOnly || saving || paused || busy || !perCallValid || !dailyValid
            }
            onClick={() => void commit({ perCallCap: perCall, dailyCap: daily })}
          >
            {saving ? 'Saving…' : 'Save limits'}
          </button>
          <span className="cx-limits-summary">
            {paused
              ? `Spending paused · ${usd(daily)} a day`
              : `${usd(perCall)} a call · ${usd(daily)} a day`}
          </span>
        </div>
      </div>
    </div>
  );
}
