import Link from 'next/link';
import { BrandMark } from '../components/BrandMark';
import { Onboard } from '../components/Onboard';
import { ThemeToggle } from '../components/ThemeToggle';

export const metadata = {
  title: 'Create an agent — Stipend',
};

export default function StartPage() {
  return (
    <div className="cx-shell">
      <header className="cx-topbar">
        <div className="cx-topbar-inner">
          <Link className="cx-brand" href="/" aria-label="Stipend home">
            <BrandMark size={22} />
            <span className="cx-brand-name">Stipend</span>
          </Link>
          <div className="cx-topbar-right">
            <span className="cx-network">
              <span className="cx-network-dot" aria-hidden="true" />
              devnet
            </span>
            <ThemeToggle className="theme-toggle--surface" />
            <Link className="cx-top-link" href="/app">
              Open demo console →
            </Link>
          </div>
        </div>
      </header>

      <main className="cx-main">
        <Onboard />
      </main>
    </div>
  );
}
