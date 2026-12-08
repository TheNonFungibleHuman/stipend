'use client';

import type { RunSummary } from '../types';
import { clockOf, usd } from '../types';

const STATUS_CLASS: Record<RunSummary['status'], string> = {
  running: 'cx-badge--pending',
  complete: 'cx-badge--settled',
  error: 'cx-badge--error',
};

/** Run history, derived from the ledger so it survives a server restart. */
export function RunsTable({ runs }: { runs: RunSummary[] }) {
  return (
    <section className="cx-panel" aria-labelledby="cx-runs-title">
      <div className="cx-panel-head">
        <h2 className="cx-panel-title" id="cx-runs-title">
          Runs
        </h2>
        <span className="cx-panel-note">{runs.length} recorded</span>
      </div>

      {runs.length === 0 ? (
        <div className="cx-empty">
          <span>
            <strong>No runs recorded yet.</strong> Run a demo task to start the history.
          </span>
        </div>
      ) : (
        <div className="cx-runs">
          <div
            className="cx-table-wrap"
            style={{ maxHeight: 320 }}
            tabIndex={0}
            role="region"
            aria-label="Recent runs"
          >
            <table className="cx-table">
              <thead>
                <tr>
                  <th scope="col">Started</th>
                  <th scope="col">Services</th>
                  <th scope="col">Paid</th>
                  <th scope="col">Refused</th>
                  <th scope="col">Spend</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {runs.slice(0, 12).map((run) => (
                  <tr key={run.id}>
                    <td className="cx-num">{clockOf(run.startedAt)}</td>
                    <td className="cx-table-sub" style={{ marginTop: 0, fontSize: 13 }} title={run.services.join(', ')}>
                      {run.services.length > 0 ? run.services.join(' → ') : '—'}
                    </td>
                    <td className="cx-num">{run.settled}</td>
                    <td className="cx-num">{run.refused}</td>
                    <td className="cx-num">{usd(run.spend)}</td>
                    <td>
                      <span className={`cx-badge ${STATUS_CLASS[run.status]}`}>
                        {run.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
