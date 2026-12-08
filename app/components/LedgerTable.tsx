'use client';

import { useMemo, useState } from 'react';
import { ArrowsDownUp, ArrowUpRight } from '@phosphor-icons/react';
import type { LedgerEntry } from '../types';
import { clockOf, explorerTx, shortAddress, usd } from '../types';

type Decision = 'settled' | 'refused' | 'duplicate' | 'funded' | 'error';

const DECISION_CLASS: Record<Decision, string> = {
  settled: 'cx-badge--settled',
  refused: 'cx-badge--refused',
  duplicate: 'cx-badge--duplicate',
  funded: 'cx-badge--funded',
  error: 'cx-badge--error',
};

const DECISION_LABEL: Record<Decision, string> = {
  settled: 'SETTLED',
  refused: 'REFUSED',
  duplicate: 'DUPLICATE',
  funded: 'FUNDED',
  error: 'ERROR',
};

/** A refusal caused by a cap is a different story from a vendor failure. */
function decisionOf(entry: LedgerEntry): Decision {
  if (entry.decision === 'refused' && /duplicate|replay|idempotent/i.test(entry.reason ?? '')) {
    return 'duplicate';
  }
  return entry.decision;
}

function isAtLimit(entry: LedgerEntry): boolean {
  return entry.decision === 'refused' && /daily|limit|budget/i.test(entry.reason ?? '');
}

interface Props {
  ledger: LedgerEntry[];
  onSendTest402?: () => void;
  onAdjustLimits?: () => void;
  mobileActive?: boolean;
  panelId?: string;
}

export function LedgerTable({
  ledger,
  onSendTest402,
  onAdjustLimits,
  mobileActive,
  panelId = 'cx-panel-ledger',
}: Props) {
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');

  const rows = useMemo(() => {
    const sorted = [...ledger].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    return sort === 'newest' ? sorted.reverse() : sorted;
  }, [ledger, sort]);

  const onChain = ledger.filter((entry) => entry.signature).length;

  return (
    <section
      className="cx-panel cx-panel--ledger"
      id={panelId}
      data-cx-panel="ledger"
      data-active={mobileActive ? 'true' : undefined}
      aria-labelledby="cx-tab-ledger"
      role="tabpanel"
      tabIndex={0}
    >
      <div className="cx-panel-head">
        <h2 className="cx-panel-title" id="cx-ledger-title">
          Ledger
        </h2>
        <div className="cx-actions">
          <span className="cx-panel-note">
            {ledger.length} records · {onChain} on chain
          </span>
          <button
            type="button"
            className="cx-sort"
            onClick={() => setSort((current) => (current === 'newest' ? 'oldest' : 'newest'))}
            aria-label={`Sort by time: ${sort === 'newest' ? 'newest first' : 'oldest first'}`}
          >
            <ArrowsDownUp size={14} weight="regular" aria-hidden="true" />
            {sort === 'newest' ? 'Newest first' : 'Oldest first'}
          </button>
        </div>
      </div>

      {ledger.length === 0 ? (
        <div className="cx-empty">
          <span>
            <strong>No calls recorded yet.</strong> Run a test 402 request to watch policy
            enforcement live.
          </span>
          {onSendTest402 && (
            <button type="button" className="cx-btn cx-btn--primary cx-btn--small" onClick={onSendTest402}>
              Send test 402
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="cx-table-wrap" tabIndex={0} role="region" aria-label="Ledger table">
            <table className="cx-table">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Vendor / Endpoint</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Decision</th>
                  <th scope="col">Settle time</th>
                  <th scope="col">Balance after</th>
                  <th scope="col">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 60).map((entry) => {
                  const decision = decisionOf(entry);
                  const settled = entry.decision === 'settled';
                  const funded = entry.decision === 'funded';
                  return (
                    <tr key={entry.id}>
                      <td className="cx-num">{clockOf(entry.at)}</td>
                      <td>
                        <span>{entry.serviceName}</span>
                        <span className="cx-table-sub cx-mono">{entry.serviceId}</span>
                      </td>
                      <td className="cx-num">
                        {settled ? `−${usd(entry.price)}` : funded ? `+${usd(entry.price)}` : usd(entry.price)}
                      </td>
                      <td>
                        <span className={`cx-badge ${DECISION_CLASS[decision]}`}>
                          {DECISION_LABEL[decision]}
                        </span>
                        {entry.reason && <span className="cx-table-sub">{entry.reason}</span>}
                        {isAtLimit(entry) && onAdjustLimits && (
                          <button
                            type="button"
                            className="cx-btn cx-btn--quiet"
                            onClick={onAdjustLimits}
                          >
                            Adjust limits
                          </button>
                        )}
                      </td>
                      <td className="cx-num">{entry.settleMs === undefined ? '—' : `${entry.settleMs} ms`}</td>
                      <td className="cx-num">
                        {entry.agentBalanceAfter === undefined ? '—' : usd(entry.agentBalanceAfter)}
                      </td>
                      <td>
                        {entry.signature ? (
                          <a
                            className="cx-table-receipt cx-mono"
                            href={explorerTx(entry.signature)}
                            target="_blank"
                            rel="noreferrer"
                            title={entry.signature}
                          >
                            {shortAddress(entry.signature, 4)}
                            <ArrowUpRight size={12} weight="regular" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="cx-table-noreceipt">not signed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="cx-ledger-cards" aria-label="Ledger entries">
            {rows.slice(0, 60).map((entry) => {
              const decision = decisionOf(entry);
              const settled = entry.decision === 'settled';
              const funded = entry.decision === 'funded';
              return (
                <li className="cx-receipt" key={entry.id}>
                  <div className="cx-receipt-top">
                    <span className="cx-receipt-when">{clockOf(entry.at)}</span>
                    <span className={`cx-badge ${DECISION_CLASS[decision]}`}>
                      {DECISION_LABEL[decision]}
                    </span>
                  </div>
                  <div>
                    <p className="cx-receipt-svc">{entry.serviceName}</p>
                    <p className="cx-receipt-endpoint">{entry.serviceId}</p>
                  </div>
                  <p className="cx-receipt-amount">
                    {settled ? `−${usd(entry.price)}` : funded ? `+${usd(entry.price)}` : usd(entry.price)}
                  </p>
                  <div className="cx-receipt-meta">
                    <span>
                      settle {entry.settleMs === undefined ? '—' : `${entry.settleMs} ms`}
                    </span>
                    <span>
                      balance{' '}
                      {entry.agentBalanceAfter === undefined ? '—' : usd(entry.agentBalanceAfter)}
                    </span>
                  </div>
                  {entry.reason && <p className="cx-receipt-reason">{entry.reason}</p>}
                  {isAtLimit(entry) && onAdjustLimits && (
                    <button type="button" className="cx-btn cx-btn--quiet" onClick={onAdjustLimits}>
                      Adjust limits
                    </button>
                  )}
                  {entry.signature && (
                    <a
                      className="cx-table-receipt cx-mono"
                      href={explorerTx(entry.signature)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Receipt {shortAddress(entry.signature, 4)}
                      <ArrowUpRight size={12} weight="regular" aria-hidden="true" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
