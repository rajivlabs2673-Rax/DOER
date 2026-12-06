import { useEffect, useState } from 'react';
import { site, to } from '../config';
import { AppStoreBadge, ChromeBadge } from './Devices';

function Brand() {
  return (
    <a className="brand" href={to()} aria-label="DOER home">
      <img src={to('img/wordmark.png')} alt="DOER" width="104" height="36" />
    </a>
  );
}

/** The two store badges. Until a store link is set, they show as not yet linked with a quiet note. */
export function StoreBadges({ center = false, note = true }) {
  const soon = !site.chromeUrl || !site.appStoreUrl;
  return (
    <div className={'badges' + (center ? ' center' : '')}>
      <div className="badge-row">
        <AppStoreBadge href={site.appStoreUrl} />
        <ChromeBadge href={site.chromeUrl} />
      </div>
      {note && soon && <p className="badge-note">Coming soon to the App Store and the Chrome Web Store.</p>}
    </div>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={'site-header' + (scrolled ? ' is-scrolled' : '')}>
      <div className="wrap">
        <Brand />
        <nav className="nav" aria-label="Main">
          <a className="hide-sm" href={to('#demo')}>Demo</a>
          <a className="hide-sm" href={to('#who')}>Who it’s for</a>
          <a className="hide-sm" href={to('#features')}>Features</a>
          <a className="hide-sm" href={to('#privacy')}>Privacy</a>
          <a className="hide-sm" href={to('#faq')}>FAQ</a>
          <a className="cta-pill" href={to('#get')}>Get DOER</a>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-brand">
          <Brand />
          <p>Lock in. No way out.</p>
        </div>
        <nav aria-label="Legal" className="foot-col">
          <h3>Legal</h3>
          <a href={to('privacy/')}>Privacy Policy</a>
        </nav>
        <nav aria-label="Help" className="foot-col">
          <h3>Help</h3>
          <a href={to('support/')}>Support</a>
          <a href={to('#faq')}>FAQ</a>
          <a href={site.contactUrl}>Contact</a>
        </nav>
        <p className="disclaimer">
          DOER is free. No ads, no tracking, no selling your data.
          <br />© {new Date().getFullYear()} DOER. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

/** Shared frame for the privacy and support pages. */
export function DocPage({ children }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main" className="doc"><div className="wrap narrow">{children}</div></main>
      <Footer />
    </>
  );
}
