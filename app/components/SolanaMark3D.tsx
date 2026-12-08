'use client';

/**
 * Sleek inline 3D-animated Solana emblem sitting cleanly after "Solana".
 * Uses true CSS 3D perspective + metallic gradient + layered depth face,
 * respecting prefers-reduced-motion.
 */
export function SolanaMark3D() {
  return (
    <span className="sol-3d" aria-hidden="true">
      <span className="sol-3d__spinner">
        <svg className="sol-3d__face sol-3d__face--back" viewBox="0 0 24 20" width="14" height="12">
          <path d="M4.2 14.8a.9.9 0 0 1 .64-.26h17.3c.4 0 .6.48.32.76l-2.88 2.88a.9.9 0 0 1-.64.26H1.64c-.4 0-.6-.48-.32-.76l2.88-2.88Z" fill="rgba(153,69,255,0.45)" />
          <path d="M4.2 1.76a.9.9 0 0 1 .64-.26h17.3c.4 0 .6.48.32.76L19.58 5.14a.9.9 0 0 1-.64.26H1.64c-.4 0-.6-.48-.32-.76L4.2 1.76Z" fill="rgba(20,241,149,0.45)" />
          <path d="M19.58 8.24a.9.9 0 0 0-.64-.26H1.64c-.4 0-.6.48-.32.76l2.88 2.88c.17.17.4.26.64.26h17.3c.4 0 .6-.48.32-.76l-2.88-2.88Z" fill="rgba(0,194,255,0.45)" />
        </svg>
        <svg className="sol-3d__face sol-3d__face--front" viewBox="0 0 24 20" width="14" height="12">
          <defs>
            <linearGradient id="sol-3d-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9945FF" />
              <stop offset="52%" stopColor="#00C2FF" />
              <stop offset="100%" stopColor="#14F195" />
            </linearGradient>
          </defs>
          <path d="M4.2 14.8a.9.9 0 0 1 .64-.26h17.3c.4 0 .6.48.32.76l-2.88 2.88a.9.9 0 0 1-.64.26H1.64c-.4 0-.6-.48-.32-.76l2.88-2.88Z" fill="url(#sol-3d-grad)" />
          <path d="M4.2 1.76a.9.9 0 0 1 .64-.26h17.3c.4 0 .6.48.32.76L19.58 5.14a.9.9 0 0 1-.64.26H1.64c-.4 0-.6-.48-.32-.76L4.2 1.76Z" fill="url(#sol-3d-grad)" />
          <path d="M19.58 8.24a.9.9 0 0 0-.64-.26H1.64c-.4 0-.6.48-.32.76l2.88 2.88c.17.17.4.26.64.26h17.3c.4 0 .6-.48.32-.76l-2.88-2.88Z" fill="url(#sol-3d-grad)" />
        </svg>
      </span>
    </span>
  );
}
