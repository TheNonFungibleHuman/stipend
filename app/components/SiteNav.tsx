'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { List, X } from '@phosphor-icons/react';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

const DESKTOP_LINKS = [
  { label: 'How it works', href: '/#how-it-works', external: false },
  { label: 'Docs', href: 'https://stipend.docs7.io', external: true },
  { label: 'FAQ', href: '/#faq', external: false },
] as const;

const MOBILE_LINKS = [
  { label: 'How it works', href: '/#how-it-works', external: false },
  { label: 'Docs', href: 'https://stipend.docs7.io', external: true },
  { label: 'FAQ', href: '/#faq', external: false },
  { label: 'Create your agent', href: '/start', external: false },
] as const;

const FOCUSABLE = 'a[href], button:not([disabled])';

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    // Two independent signals: `scrolled` picks up the glass fill, `pastHero`
    // lets the light theme drop the obsidian treatment once the dark hero is
    // off-screen. The nav stays dark glass for as long as it floats on the hero.
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);

      const hero = document.querySelector('.hero-section');
      setPastHero(Boolean(hero && hero.getBoundingClientRect().bottom <= 64));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  // Trap Tab inside the drawer while it is open.
  useEffect(() => {
    if (!open) return;

    const drawer = drawerRef.current;

    const focusables = () =>
      Array.from(drawer?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);

    focusables()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !drawer?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (active === last || !drawer?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Return focus to the trigger only when the drawer actually closes.
  useEffect(() => {
    if (wasOpenRef.current && !open) toggleRef.current?.focus();
    wasOpenRef.current = open;
  }, [open]);

  const headerClass = [
    'site-nav',
    scrolled ? 'site-nav--scrolled' : '',
    pastHero ? 'site-nav--past-hero' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <header className={headerClass}>
        <div className="site-nav__inner">
          <Link className="site-nav__brand" href="/" aria-label="Stipend home">
            <BrandMark size={24} />
            <span>Stipend</span>
          </Link>

          <div className="site-nav__end">
            <nav className="site-nav__links" aria-label="Primary">
              {DESKTOP_LINKS.map((link) =>
                link.external ? (
                  <a
                    key={link.label}
                    className="site-nav__link"
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link key={link.label} className="site-nav__link" href={link.href}>
                    {link.label}
                  </Link>
                ),
              )}
            </nav>
            <ThemeToggle />
            <Link className="site-nav__cta" href="/app">
              Open Console
            </Link>
          </div>

          <div className="site-nav__compact">
            <ThemeToggle />
            <Link className="site-nav__console" href="/app">
              Console
            </Link>
            <button
              ref={toggleRef}
              type="button"
              className="site-nav__menu"
              aria-expanded={open}
              aria-controls="mobile-nav-drawer"
              aria-label={open ? 'Close navigation' : 'Open navigation'}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={20} weight="regular" aria-hidden="true" /> : <List size={20} weight="regular" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <>
          <div
            className="mobile-drawer-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            ref={drawerRef}
            id="mobile-nav-drawer"
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
          >
            <div className="mobile-drawer__head">
              <span className="site-nav__brand">
                <BrandMark size={24} />
                <span>Stipend</span>
              </span>
              <button
                type="button"
                className="site-nav__menu"
                aria-label="Close navigation"
                onClick={() => setOpen(false)}
              >
                <X size={20} weight="regular" aria-hidden="true" />
              </button>
            </div>

            <nav className="mobile-drawer__nav" aria-label="Mobile">
              {MOBILE_LINKS.map((link) =>
                link.external ? (
                  <a
                    key={link.label}
                    className="mobile-drawer__row"
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.label}
                    className={
                      link.href === '/start'
                        ? 'mobile-drawer__row mobile-drawer__row--accent'
                        : 'mobile-drawer__row'
                    }
                    href={link.href}
                    onClick={() => setOpen(false)}
                  >
                    {link.label}
                  </Link>
                ),
              )}
            </nav>
          </div>
        </>
      ) : null}
    </>
  );
}
