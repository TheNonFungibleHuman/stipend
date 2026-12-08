import Image from 'next/image';
import Link from 'next/link';
import { BrandMark } from './components/BrandMark';
import { Faq } from './components/Faq';
import { HowItWorks } from './components/HowItWorks';
import { LandingShell } from './components/LandingShell';
import { Proof } from './components/Proof';
import { Scenario } from './components/Scenario';
import { SiteNav } from './components/SiteNav';
import { TaglineReveal } from './components/TaglineReveal';

export const metadata = {
  title: 'Stipend — One prepaid key for every paid agent tool.',
  description:
    'Skip juggling separate accounts, API keys, and expiring credits for search, scraping, and PDF tools. Fund one balance, set per-call and daily caps, and connect Stipend over MCP.',
};

const RAILS = [
  {
    k: 'Separate tool accounts',
    v: '5 keys, 5 bills',
    note: 'Chaining search, scraping, and extraction means separate API keys, separate dashboards, and unused monthly credits expiring.',
    tone: 'refused' as const,
  },
  {
    k: 'One Stipend allowance',
    v: '1 MCP server',
    note: 'Add Stipend once to your agent config. Pay per call from one shared balance across every tool — nothing expires, nothing auto-renews.',
    tone: 'settled' as const,
  },
  {
    k: 'Hard spending caps',
    v: 'Blocked at $0',
    note: 'Set a per-call cap and a daily limit once. If an agent loops overnight or hits an expensive endpoint, it stops cold.',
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
                One prepaid key
                <br />
                for every agent tool.
              </h1>
              <p className="hero-sub">
                Skip juggling separate accounts, API keys, and expiring credits for search,
                scraping, and PDF tools. Fund one balance, set per-call and daily caps, and connect
                Stipend over MCP.
              </p>
              <div className="hero-actions">
                <Link className="btn-pill" href="/start">
                  Create an allowance
                </Link>
                <Link className="link-quiet" href="/app">
                  Open live demo →
                </Link>
              </div>
              <p className="hero-micro">
                Works with Claude Code, Cursor &amp; OpenCode · 2 min setup · free sandbox
              </p>
            </div>
          </div>
        </section>

        <section className="rails-strip" aria-label="Separate tool accounts compared with Stipend">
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

        <section className="proof-band" aria-label="Why pay-per-call works down to a penny">
          <div className="container">
            <Proof />
          </div>
        </section>

        <Faq />

        <section className="closing-cta" aria-labelledby="closing-title">
          <div className="container closing-cta__inner">
            <h2 className="heading-1" id="closing-title">
              One allowance for every tool your agent calls.
            </h2>
            <p className="closing-cta__sub">
              Try it in the free sandbox in two minutes. Connects via MCP or HTTP.
            </p>
            <div className="closing-cta__actions">
              <Link className="btn-pill" href="/start">
                Create an allowance
              </Link>
              <Link className="link-quiet" href="/app">
                Open live demo →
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
              Stipend — One prepaid allowance for paid AI agent tools. Hard caps, live receipts,
              zero API key sprawl.
            </p>
          </div>

          <div className="colophon__col">
            <span className="colophon__heading">Product</span>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/app">Live Demo</Link>
            <Link href="/docs">Docs</Link>
          </div>

          <div className="colophon__col">
            <span className="colophon__heading">Reference</span>
            <Link href="/api/health">API Status</Link>
            <a href="https://explorer.solana.com/?cluster=devnet" target="_blank" rel="noreferrer">
              Receipt Explorer
            </a>
            <Link href="/#faq">FAQ</Link>
          </div>

          <div className="colophon__col">
            <span className="colophon__heading">Start</span>
            <Link href="/start">Create an allowance</Link>
            <Link href="/#how-it-works">Cap enforcement</Link>
          </div>
        </div>
      </footer>
    </LandingShell>
  );
}
