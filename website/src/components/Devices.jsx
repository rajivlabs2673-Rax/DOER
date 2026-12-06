import { to } from '../config';

/**
 * An iPhone 17 drawn in CSS around a real screenshot from the Simulator (1206 × 2622).
 * Proportions follow the device: 402 × 874 pt screen, ~62 pt display corners,
 * Dynamic Island 125 × 37 pt sitting 11 pt from the top. Sizes are in container
 * units so the frame scales cleanly with its width.
 */
export function IPhone({ src, alt, className = '', priority = false }) {
  return (
    <div className={'iphone ' + className}>
      <span className="iphone-btn action" aria-hidden="true" />
      <span className="iphone-btn vol-up" aria-hidden="true" />
      <span className="iphone-btn vol-down" aria-hidden="true" />
      <span className="iphone-btn power" aria-hidden="true" />
      <div className="iphone-body">
        <div className="iphone-screen">
          <img src={to(src)} alt={alt} width="1206" height="2622" loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined} decoding="async" />
          <span className="island" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/** A macOS browser window (Chrome-style toolbar) around a real screenshot of the extension. */
export function BrowserWindow({ url, children, className = '', extensionActive = false }) {
  return (
    <div className={'browser ' + className}>
      <div className="browser-bar">
        <span className="lights" aria-hidden="true"><i /><i /><i /></span>
        <span className="nav-arrows" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M10 3 5 8l5 5" /></svg>
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="m6 3 5 5-5 5" /></svg>
        </span>
        <span className="address">
          <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>
          {url}
        </span>
        <span className={'ext-icon' + (extensionActive ? ' active' : '')} aria-hidden="true">
          <img src={to('img/icon.png')} alt="" width="16" height="16" />
        </span>
      </div>
      <div className="browser-body">{children}</div>
    </div>
  );
}

/** Apple's "Download on the App Store" badge, redrawn so it stays crisp at any size. */
export function AppStoreBadge({ href }) {
  const inner = (
    <>
      <svg className="badge-logo" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
      </svg>
      <span className="badge-text"><small>Download on the</small>App Store</span>
    </>
  );
  return href
    ? <a className="store-badge" href={href}>{inner}</a>
    : <span className="store-badge" aria-label="App Store, coming soon">{inner}</span>;
}

/** "Available in the Chrome Web Store" badge. */
export function ChromeBadge({ href }) {
  const inner = (
    <>
      <svg className="badge-logo" viewBox="0 0 48 48" width="26" height="26" aria-hidden="true">
        <path fill="#EA4335" d="M24 15h17.86A20 20 0 0 0 7.28 13.03l8.93 15.47A9 9 0 0 1 24 15Z" />
        <path fill="#FBBC04" d="m31.79 28.5-8.93 15.47A20 20 0 0 0 41.86 15H24a9 9 0 0 1 7.79 13.5Z" />
        <path fill="#34A853" d="M16.21 28.5 7.28 13.03a20 20 0 0 0 15.58 30.94l8.93-15.47a9 9 0 0 1-15.58 0Z" />
        <circle cx="24" cy="24" r="9" fill="#fff" />
        <circle cx="24" cy="24" r="7.2" fill="#1A73E8" />
      </svg>
      <span className="badge-text"><small>Available in the</small>Chrome Web Store</span>
    </>
  );
  return href
    ? <a className="store-badge" href={href}>{inner}</a>
    : <span className="store-badge" aria-label="Chrome Web Store, coming soon">{inner}</span>;
}
