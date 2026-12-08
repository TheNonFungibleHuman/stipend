import Image from 'next/image';
import Link from 'next/link';
import { BrandMark } from './components/BrandMark';
import { ConsolePreview } from './components/ConsolePreview';
import { Faq } from './components/Faq';
import { HowItWorks } from './components/HowItWorks';
import { LandingShell } from './components/LandingShell';
import { PolicyGate } from './components/PolicyGate';
import { Proof } from './components/Proof';
import { Scenario } from './components/Scenario';
import { SiteNav } from './components/SiteNav';
import { TaglineReveal } from './components/TaglineReveal';

export const metadata = {
  title: 'Stipend — Budget-enforced Solana wallets for AI agents.',
  description:
    'An AI agent with its own wallet and a spending policy enforced before every signature. It buys what it needs one call at a time, and the receipts settle on Solana in about a tenth of a second.',
};

const RAILS = [
  {
    k: 'Card rails',
    v: '$0.30 + 2.9%',
    note: 'Charged on every transaction — a four-cent sale loses twenty-six cents before delivery.',
    tone: 'refused' as const,
  },
  {
    k: 'Solana settlement',
    v: '5,000 lamports',
    note: 'About a tenth of a cent at $190 a SOL — the only reason per-call pricing exists.',
    tone: 'settled' as const,
  },
  {
    k: 'What changes',
    v: 'Per-call buying',
    note: 'An agent pays two cents for one answer from a vendor that normally demands a card and a monthly plan.',
    tone: 'neutral' as const,
  },
];

export default function Landing() {
  return (
    <LandingShell>
      <SiteNav />
      <main>
        <section className="hero-section">
          <div className="hero-backdrop" aria-hidden="true">
            <div className="hero-backdrop-img">
              <Image
                src="/images/hero-treasury-monolith.webp"
                alt=""
                fill
                preload
                sizes="100vw"
                style={{ objectFit: 'cover' }}
              />
            </div>
            <div className="hero-scrim" />
            <svg className="hero-grain" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <filter id="hero-grain-noise">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.82"
                  numOctaves="3"
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
              <rect width="100%" height="100%" filter="url(#hero-grain-noise)" />
            </svg>
          </div>

          <div className="hero-content hero-intro">
            <div className="hero-copy">
              <h1 className="display-hero hero-title">
                Your agent gets a budget.
                <br />
                Not your keys.
              </h1>
              <p className="hero-sub">
                Budget-enforced Solana wallets for AI agents. An agent with your card is an agent
                you cannot audit — give it a spending policy checked before every signature, and
                0.1s settlement.
              </p>
              <div className="hero-actions">
                <Link className="btn-pill" href="/start">
                  Create your agent
                </Link>
                <Link className="link-quiet" href="/app">
                  Open demo console →
                </Link>
              </div>
              <p className="hero-micro">2 min setup · free devnet · no card required</p>
            </div>

            <PolicyGate />
          </div>
        </section>

        <section className="rails-strip" aria-label="Card rails compared with Solana settlement">
          <div className="container rails-strip__grid">
            {RAILS.map((rail) => (
              <div className="rails-cell" key={rail.k}>
                <span className="rails-cell__k">{rail.k}</span>
                <span className={`rails-cell__v rails-cell__v--${rail.tone} tabular`}>{rail.v}</span>
                <p className="rails-cell__note">{rail.note}</p>
              </div>
            ))}
          </div>
        </section>

        <TaglineReveal />

        <Scenario />

        <HowItWorks />

        <section className="proof-band" aria-label="Solana fee comparison and console preview">
          <div className="container">
            <Proof />
            <div className="proof-band__divider" />
            <ConsolePreview />
          </div>
        </section>

        <Faq />

        <section className="closing-cta" aria-labelledby="closing-title">
          <div className="container closing-cta__inner">
            <h2 className="heading-1" id="closing-title">
              Give your agent a budget today.
            </h2>
            <p className="closing-cta__sub">
              Starts on Solana devnet in two minutes. No card on file.
            </p>
            <div className="closing-cta__actions">
              <Link className="btn-pill" href="/start">
                Create your agent
              </Link>
              <Link className="link-quiet" href="/app">
                Open demo console →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="colophon">
        <div className="container colophon__grid">
          <div className="colophon__brand">
            <Link className="colophon__wordmark" href="/">
              <BrandMark size={24} />
              <span>Stipend</span>
            </Link>
            <p className="colophon__descriptor">
              Stipend — Budget-enforced Solana wallets for AI agents. Policy before signature,
              settlement in a tenth of a second.
            </p>
          </div>

          <nav className="colophon__col" aria-labelledby="colophon-product">
            <h2 className="colophon__k" id="colophon-product">
              Product
            </h2>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/app">Demo Console</Link>
            <a href="https://stipend.docs7.io" target="_blank" rel="noreferrer">
              Docs
            </a>
          </nav>

          <nav className="colophon__col" aria-labelledby="colophon-protocol">
            <h2 className="colophon__k" id="colophon-protocol">
              Protocol
            </h2>
            <Link href="/app">Devnet Status</Link>
            <a href="https://explorer.solana.com/?cluster=devnet" target="_blank" rel="noreferrer">
              Explorer
            </a>
            <Link href="/#faq">FAQ</Link>
          </nav>

          <nav className="colophon__col" aria-labelledby="colophon-start">
            <h2 className="colophon__k" id="colophon-start">
              Start
            </h2>
            <Link href="/start">Create your agent</Link>
            <a href="https://stipend.docs7.io/get-started" target="_blank" rel="noreferrer">
              Get started
            </a>
            <Link href="/#how-it-works">Policy mechanics</Link>
          </nav>
        </div>
      </footer>
    </LandingShell>
  );
}
