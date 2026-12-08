'use client';

import type { LedgerEntry, Policy } from '../types';
import { usd } from '../types';

interface Props {
  spentToday: number;
  policy?: Policy;
  agentTokens: number;
  ledger: LedgerEntry[];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

/** The four numbers an operator checks first, in one scan. */
export function StatusStrip({ spentToday, policy, agentTokens, ledger }: Props) {
  const settled = ledger.filter((entry) => entry.decision === 'settled');
  const refused = ledger.filter((entry) => entry.decision === 'refused');
  const errors = ledger.filter((entry) => entry.decision === 'error');
  const dailyCap = policy?.dailyCap ?? 0;
  const perCallCap = policy?.perCallCap ?? 0;
  const paused = perCallCap > 0 && perCallCap <= 1_000;
  const remaining = Math.max(0, dailyCap - spentToday);
  const callsLeft = perCallCap > 0 ? Math.floor(remaining / perCallCap) : 0;
  const atLimit = dailyCap > 0 && spentToday >= dailyCap;
  const usedPercent = dailyCap > 0 ? Math.min(100, (spentToday / dailyCap) * 100) : atLimit ? 100 : 0;
  const medianSettle = median(
    settled
      .slice(0, 60)
      .map((entry) => entry.settleMs)
      .filter((value): value is number => typeof value === 'number'),
  );

  return (
    <section className="cx-status" aria-label="Agent status">
      <div className="cx-kpi" data-limit={atLimit ? 'true' : undefined}>
        <span className="cx-kpi-label">Spent today</span>
        <span className="cx-kpi-value">
          {usd(spentToday)}
          <small>of {usd(dailyCap)}</small>
        </span>
        <span
          className="cx-kpi-track"
          role="img"
          aria-label={`${Math.round(usedPercent)} percent of the daily budget spent`}
        >
          <span className="cx-kpi-fill" style={{ width: `${usedPercent}%` }} />
        </span>
      </div>

      <div className="cx-kpi">
        <span className="cx-kpi-label">Budget left</span>
        <span className="cx-kpi-value">{usd(remaining)}</span>
        <span className="cx-kpi-sub">
          {paused ? 'Spending paused · $0.001 cap' : `${callsLeft} calls at cap`}
        </span>
      </div>

      <div className="cx-kpi" data-warn={agentTokens < 1_000_000 ? 'true' : undefined}>
        <span className="cx-kpi-label">Wallet balance</span>
        <span className="cx-kpi-value">{usd(agentTokens)}</span>
        <span className="cx-kpi-sub">devnet dUSD</span>
      </div>

      <div className="cx-kpi">
        <span className="cx-kpi-label">Paid calls · settle</span>
        <span className="cx-kpi-value">
          {settled.length}
          <small>· {medianSettle === null ? '—' : `${medianSettle} ms`}</small>
        </span>
        <span className="cx-kpi-sub">
          {errors.length} errors · {refused.length} refused
        </span>
      </div>
    </section>
  );
}
