'use client';

import { useEffect, useState } from 'react';
import { usd } from '../types';

interface Props {
  id: string;
  label: string;
  /** Value in base units (6 decimals). */
  value: number;
  onChange: (value: number) => void;
  /** Reports whether the current draft can be submitted. */
  onValidChange?: (valid: boolean) => void;
  quick?: number[];
  hint?: string;
  disabled?: boolean;
  /** Base-unit ceiling; the field refuses to go above it. */
  max?: number;
  /** Smallest accepted amount in whole dollars. Defaults to $0.01. */
  minDollars?: number;
  /** Message shown beneath the field when the amount is invalid. */
  errorText?: string;
}

/**
 * A limit an operator types, not a slider we bounded. The old sliders topped out
 * at $1.00 a call and $5.00 a day, which quietly made a product decision that is
 * not ours to make.
 */
export function AmountInput({
  id,
  label,
  value,
  onChange,
  onValidChange,
  quick = [100_000, 500_000, 1_000_000, 5_000_000],
  hint,
  disabled,
  max = 1_000_000_000_000,
  minDollars = 0.01,
  errorText,
}: Props) {
  const [draft, setDraft] = useState((value / 1_000_000).toFixed(2));
  const [bad, setBad] = useState(false);

  const format = (base: number) =>
    (base / 1_000_000).toFixed(base > 0 && base < 10_000 ? 3 : 2);

  /** Parses a draft into base units, or null when it is not submit-ready. */
  const parse = (raw: string): number | null => {
    const dollars = Number(raw);
    if (!Number.isFinite(dollars) || dollars < minDollars) return null;
    const base = Math.round(dollars * 1_000_000);
    if (base > max) return null;
    return base;
  };

  useEffect(() => {
    setDraft(format(value));
    setBad(false);
    // The committed prop is always valid; a value change clears an old error.
    onValidChange?.(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = (raw: string) => {
    const base = parse(raw);
    if (base === null) {
      setBad(true);
      onValidChange?.(false);
      return;
    }
    setBad(false);
    onValidChange?.(true);
    onChange(base);
    // Reformat even when the parsed value is unchanged, so "1" becomes "1.00".
    setDraft(format(base));
  };

  return (
    <div className="cx-amount">
      <div className="cx-amount-row">
        <label className="cx-amount-label" htmlFor={id}>
          {label}
        </label>
        <output className="cx-amount-value">{usd(value)}</output>
      </div>

      <div className="cx-amount-field">
        <span className="cx-amount-currency" aria-hidden="true">
          $
        </span>
        <input
          id={id}
          className="cx-amount-input"
          type="number"
          min={String(minDollars)}
          step="0.01"
          inputMode="decimal"
          value={draft}
          disabled={disabled}
          aria-invalid={bad || undefined}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            onValidChange?.(parse(raw) !== null);
          }}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit((event.target as HTMLInputElement).value);
          }}
        />
        <span className="cx-amount-suffix">USD / {label.includes('call') ? 'call' : 'day'}</span>
      </div>

      <div className="cx-amount-quick">
        {quick.map((preset) => (
          <button
            key={preset}
            type="button"
            className="cx-preset"
            data-active={preset === value ? 'true' : undefined}
            disabled={disabled}
            onClick={() => {
              setBad(false);
              onValidChange?.(true);
              onChange(preset);
            }}
          >
            {usd(preset).replace('.00', '')}
          </button>
        ))}
      </div>

      {bad ? (
        <p className="cx-amount-error" role="alert">
          {errorText ?? `Must be at least $${minDollars.toFixed(2)}.`}
        </p>
      ) : (
        hint && <p className="cx-amount-hint">{hint}</p>
      )}
    </div>
  );
}
