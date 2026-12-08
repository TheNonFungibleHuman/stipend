import Image from 'next/image';
import Link from 'next/link';
import { BrandMark } from './components/BrandMark';
import { Faq } from './components/Faq';
import { HowItWorks } from './components/HowItWorks';
import { LandingShell } from './components/LandingShell';
import { Proof } from './components/Proof';
import { Scenario } from './components/Scenario';
import { SiteNav } from './components/SiteNav';
import { SolanaMark3D } from './components/SolanaMark3D';
import { TaglineReveal } from './components/TaglineReveal';

export const metadata = {
  title: 'Stipend — One prepaid key for every agent tool.',
  description:
    'Stop juggling five API keys and expiring credits. Put $5 in one balance, set a spending limit, and connect via MCP. Built on Solana.',
};

const RAILS = [
  {
    k: 'Without Stipend',
    v: '5 accounts',
    note: 'Every time your agent needs a new tool, you sign up again, paste another key, and leave unused credits behind.',
    tone: 'refused' as const,
  },
  {
    k: 'With Stipend',
    v: '1 balance',
    note: 'Connect once over MCP. Your agent pays a few cents per call from one shared balance — nothing expires.',
    tone: 'settled' as const,
  },
  {
    k: 'Hard limits',
    v: 'Stops at $0',
    note: 'Set a max per call and a daily cap. If your agent gets stuck in a loop, Stipend blocks it before it spends.',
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
                Stop juggling five API keys and expiring credits. Put $5 in one balance, set a
                spending limit, and connect via MCP.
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
                Works in any AI agent harness (Claude Code, Cursor, Antigravity, OpenCode, DeepSeek Harness) · Built on Solana <SolanaMark3D /> · Live on devnet — Mainnet coming soon
              </p>
            </div>
          </div>
        </section>

        <section className="rails-strip" aria-label="Without Stipend compared with Stipend">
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

        <section className="proof-band" aria-label="Why a 2-cent tool call actually works">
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
              Live on Solana devnet today — mainnet coming soon. Connects via MCP or HTTP in two minutes.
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
              Stipend — One prepaid allowance for AI agent tools. Built on Solana <SolanaMark3D /> · Mainnet coming soon.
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
